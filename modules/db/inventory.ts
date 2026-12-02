import {
  applyCondition,
  assertConditionDoesNotChangeAvailability,
  canChangeCondition,
  issueNoteForReturn,
  nextSticker,
  release,
  startingAvailability,
  withhold,
} from "../inventory/rules.ts";
import { can } from "../identity/permissions.ts";
import { query, withTransaction } from "./client.ts";
import type { Unit, UnitNote } from "./types.ts";

type UnitRow = {
  id: string;
  sticker: string;
  short_name: string;
  description: string;
  category_name: string | null;
  availability: "in_room" | "out" | "withheld";
  condition: "good" | "has_issues";
  manufacturer_serial: string | null;
};

const equipmentCategories = `
  select id, name from fot_inventory.categories
  where name = 'Computers' or (
    legacy_id is null and name not in (
      'Photography', 'Videography', 'Announcing', 'Live Streaming',
      'Graphic Designing', 'Storages', 'Drones & Accessories'
    )
  )
`;

function escapeLikeTerm(term: string): string {
  return term.replace(/[\\%_]/g, "\\$&");
}

function mapUnit(row: UnitRow): Unit {
  return {
    id: row.id,
    sticker: row.sticker,
    name: row.short_name,
    description: row.description ?? "",
    category: row.category_name ?? "Uncategorized",
    availability: row.availability,
    condition: row.condition,
    manufacturerSerial: row.manufacturer_serial,
  };
}

/** Fetches categories and one filtered, paginated page of inventory units in a single SQL query. */
export async function listInventoryPage(input: {
  q: string;
  category: string;
  condition: string;
  availability: string;
  page: number;
  pageSize?: number;
}): Promise<{
  rows: Unit[];
  total: number;
  page: number;
  pageCount: number;
  categories: string[];
}> {
  const pageSize = input.pageSize ?? 25;
  const conditions: string[] = [];
  const params: unknown[] = [];

  if (input.category) {
    params.push(input.category);
    conditions.push(`coalesce(c.name, 'Uncategorized') = $${params.length}`);
  }
  if (input.condition) {
    params.push(input.condition);
    conditions.push(`u.condition = $${params.length}`);
  }
  if (input.availability) {
    params.push(input.availability);
    conditions.push(`u.availability = $${params.length}`);
  }
  for (const term of input.q.trim().split(/\s+/).filter(Boolean)) {
    params.push(`%${escapeLikeTerm(term)}%`);
    conditions.push(
      `(u.sticker || ' ' || u.short_name || ' ' || coalesce(c.name, 'Uncategorized') || ' ' || coalesce(u.manufacturer_serial, '')) ilike $${params.length} escape '\\'`,
    );
  }

  const whereSql = conditions.length > 0 ? `where ${conditions.join(" and ")}` : "";
  const requestedPage = Math.max(1, Math.trunc(input.page) || 1);
  const offset = (requestedPage - 1) * pageSize;
  const limitIndex = params.length + 1;
  const offsetIndex = params.length + 2;

  const res = await query<{
    categories: string[] | null;
    total: number;
    rows: UnitRow[] | null;
  }>(
    `
      with filtered as (
        select
          u.id,
          u.sticker,
          u.short_name,
          ''::text as description,
          c.name as category_name,
          u.availability,
          u.condition,
          u.manufacturer_serial
        from fot_inventory.units u
        left join fot_inventory.categories c on c.id = u.category_id
        ${whereSql}
      )
      select
        coalesce((select array_agg(name order by name asc) from (${equipmentCategories}) categories), '{}') as categories,
        (select count(*)::int from filtered) as total,
        coalesce(
          (
            select json_agg(row_to_json(p))
            from (
              select *
              from filtered
              order by length(sticker) asc, sticker asc
              limit $${limitIndex} offset $${offsetIndex}
            ) p
          ),
          '[]'::json
        ) as rows
    `,
    [...params, pageSize, offset],
  );

  const meta = res.rows[0];
  const categories = meta?.categories ?? [];
  const total = Number(meta?.total ?? 0);
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const clampedPage = Math.min(requestedPage, pageCount);

  if (total > 0 && requestedPage > pageCount) {
    const clampedOffset = (clampedPage - 1) * pageSize;
    const retry = await query<UnitRow>(
      `
        select
          u.id,
          u.sticker,
          u.short_name,
          ''::text as description,
          c.name as category_name,
          u.availability,
          u.condition,
          u.manufacturer_serial
        from fot_inventory.units u
        left join fot_inventory.categories c on c.id = u.category_id
        ${whereSql}
        order by length(u.sticker) asc, u.sticker asc
        limit $${limitIndex} offset $${offsetIndex}
      `,
      [...params, pageSize, clampedOffset],
    );
    return {
      rows: retry.rows.map(mapUnit),
      total,
      page: clampedPage,
      pageCount,
      categories,
    };
  }

  return {
    rows: (meta?.rows ?? []).map(mapUnit),
    total,
    page: clampedPage,
    pageCount,
    categories,
  };
}

export async function listUnits(): Promise<Unit[]> {
  const res = await query<UnitRow>(`
    select
      u.id,
      u.sticker,
      u.short_name,
      u.description,
      c.name as category_name,
      u.availability,
      u.condition,
      u.manufacturer_serial
    from fot_inventory.units u
    left join fot_inventory.categories c on c.id = u.category_id
    order by u.sticker asc
  `);
  return res.rows.map(mapUnit);
}

export async function unitBySticker(sticker: string): Promise<Unit | undefined> {
  const res = await query<UnitRow>(
    `
      select
        u.id,
        u.sticker,
        u.short_name,
        u.description,
        c.name as category_name,
        u.availability,
        u.condition,
        u.manufacturer_serial
      from fot_inventory.units u
      left join fot_inventory.categories c on c.id = u.category_id
      where u.sticker = $1
      limit 1
    `,
    [sticker],
  );
  return res.rows[0] ? mapUnit(res.rows[0]) : undefined;
}

export async function listCategories(): Promise<string[]> {
  const res = await query<{ name: string }>(
    `${equipmentCategories} order by name asc`,
  );
  return res.rows.map((row) => row.name);
}

export async function listUnitNotes(sticker: string): Promise<UnitNote[]> {
  const res = await query<{
    body: string;
    slip_number: number | null;
    kind: string;
    recorded_at: Date;
  }>(
    `
      select
        h.body,
        i.slip_number,
        h.kind,
        h.recorded_at
      from fot_inventory.unit_history h
      join fot_inventory.units u on u.id = h.unit_id
      left join fot_inventory.issuances i on i.id = h.issuance_id
      where u.sticker = $1
        and btrim(h.body) <> ''
      order by h.recorded_at desc
    `,
    [sticker],
  );
  return res.rows.map((row) => ({
    sticker,
    body: row.body,
    slipId: row.slip_number !== null ? String(row.slip_number) : null,
    kind:
      row.kind === "repair"
        ? "repair"
        : row.kind === "returned" || row.slip_number !== null
          ? "issue"
          : "note",
    recordedAt: row.recorded_at.toISOString(),
  }));
}

async function assertCanEditInventory(
  client: Parameters<Parameters<typeof withTransaction>[0]>[0],
  actorId: string,
): Promise<boolean> {
  const res = await client.query<{ office: string }>(
    "select office from fot_inventory.accounts where person_id = $1",
    [actorId],
  );
  const office = res.rows[0]?.office;
  return Boolean(office && can(office, "edit_inventory"));
}

export async function addUnit(
  actorId: string,
  input: {
    name: string;
    category: string;
    availability: string;
    condition: string;
    issueNote?: string;
    manufacturerSerial?: string;
  },
): Promise<{ ok: true; sticker: string } | { ok: false; reason: string }> {
  const name = input.name.trim();
  const category = input.category.trim();
  if (!name || !category) return { ok: false, reason: "name is required" };

  let availability: "in_room" | "withheld";
  try {
    availability = startingAvailability(input.availability);
  } catch {
    return { ok: false, reason: "a new unit cannot start out" };
  }

  const nextCondition = applyCondition(
    "good",
    input.condition === "has_issues" ? "has_issues" : "good",
  );
  const manufacturerSerial = input.manufacturerSerial?.trim() || null;
  let note: string | null;
  try {
    note = issueNoteForReturn(nextCondition, input.issueNote ?? "");
  } catch {
    return { ok: false, reason: "issue note is required" };
  }

  return withTransaction(async (client) => {
    if (!(await assertCanEditInventory(client, actorId))) {
      return { ok: false, reason: "accounts are closed" };
    }

    await client.query("lock table fot_inventory.units in share row exclusive mode");
    if (manufacturerSerial) {
      const dupSerial = await client.query(
        "select 1 from fot_inventory.units where manufacturer_serial = $1 limit 1",
        [manufacturerSerial],
      );
      if (dupSerial.rows.length > 0) {
        return { ok: false, reason: "manufacturer serial is already in the room" };
      }
    }

    const catRes = await client.query<{ id: string }>(
      `
        select id from (${equipmentCategories}) categories where name = $1
      `,
      [category],
    );
    const categoryId = catRes.rows[0]?.id;
    if (!categoryId) return { ok: false, reason: "equipment category is required" };

    const stickersRes = await client.query<{ sticker: string }>(
      "select sticker from fot_inventory.units",
    );
    const sticker = nextSticker(stickersRes.rows.map((row) => row.sticker));

    const unitRes = await client.query<{ id: string }>(
      `
        insert into fot_inventory.units (
          sticker, manufacturer_serial, short_name, category_id, availability, condition
        )
        values ($1, $2, $3, $4, $5, $6)
        returning id
      `,
      [sticker, manufacturerSerial, name, categoryId, availability, nextCondition],
    );
    const unitId = unitRes.rows[0].id;

    await client.query(
      `
        insert into fot_inventory.unit_history (unit_id, actor_person_id, kind, body)
        values ($1, $2, 'added', $3)
      `,
      [unitId, actorId, note ?? ""],
    );
    await client.query(
      `
        insert into fot_inventory.audit_entries (actor_person_id, entity, entity_id, action, new_value)
        values ($1, 'unit', $2, 'add_unit', $3::jsonb)
      `,
      [actorId, unitId, JSON.stringify({ sticker, name, category, availability, condition: nextCondition })],
    );

    return { ok: true, sticker };
  });
}

export async function setUnitCategory(actorId: string, sticker: string, category: string) {
  return withTransaction(async (client) => {
    if (!(await assertCanEditInventory(client, actorId))) {
      return { ok: false, reason: "accounts are closed" } as const;
    }
    const result = await client.query(`
      with changed as (
        update fot_inventory.units u
        set category_id = category.id
        from (${equipmentCategories}) category
        where u.sticker = $1 and category.name = $2
        returning u.id
      )
      insert into fot_inventory.audit_entries (actor_person_id, entity, entity_id, action, new_value)
      select $3, 'unit', id, 'set_category', jsonb_build_object('category', $2::text)
      from changed
    `, [sticker, category, actorId]);
    return result.rowCount
      ? { ok: true } as const
      : { ok: false, reason: "equipment category is required" } as const;
  });
}

export async function setUnitCondition(
  actorId: string,
  sticker: string,
  condition: string,
  issueNote?: string,
): Promise<{ ok: true } | { ok: false; reason: string }> {
  const next = condition === "has_issues" ? "has_issues" : "good";
  let note: string | null;
  try {
    note = issueNoteForReturn(next, issueNote ?? "");
  } catch {
    return { ok: false, reason: "issue note is required" };
  }

  return withTransaction(async (client) => {
    if (!(await assertCanEditInventory(client, actorId))) {
      return { ok: false, reason: "accounts are closed" };
    }
    const unitRes = await client.query<{
      id: string;
      availability: "in_room" | "out" | "withheld";
      condition: "good" | "has_issues";
    }>(
      "select id, availability, condition from fot_inventory.units where sticker = $1 for update",
      [sticker],
    );
    const unit = unitRes.rows[0];
    if (!unit) return { ok: false, reason: "unit not found" };
    if (!canChangeCondition(unit.availability)) {
      return { ok: false, reason: "condition cannot change while out" };
    }

    const updated = applyCondition(unit.condition, next);
    assertConditionDoesNotChangeAvailability(unit.availability);

    await client.query(
      "update fot_inventory.units set condition = $2 where id = $1",
      [unit.id, updated],
    );
    await client.query(
      `
        insert into fot_inventory.unit_history (unit_id, actor_person_id, kind, body)
        values ($1, $2, 'condition', $3)
      `,
      [unit.id, actorId, note ?? ""],
    );
    await client.query(
      `
        insert into fot_inventory.audit_entries (actor_person_id, entity, entity_id, action, old_value, new_value)
        values ($1, 'unit', $2, 'set_condition', $3::jsonb, $4::jsonb)
      `,
      [actorId, unit.id, JSON.stringify({ condition: unit.condition }), JSON.stringify({ condition: updated })],
    );
    return { ok: true };
  });
}

export async function withholdUnit(
  actorId: string,
  sticker: string,
): Promise<{ ok: true } | { ok: false; reason: string }> {
  return withTransaction(async (client) => {
    if (!(await assertCanEditInventory(client, actorId))) {
      return { ok: false, reason: "accounts are closed" };
    }
    const unitRes = await client.query<{
      id: string;
      availability: "in_room" | "out" | "withheld";
    }>("select id, availability from fot_inventory.units where sticker = $1 for update", [sticker]);
    const unit = unitRes.rows[0];
    if (!unit) return { ok: false, reason: "unit cannot be withheld" };

    let next: "in_room" | "out" | "withheld";
    try {
      next = withhold(unit.availability);
    } catch {
      return { ok: false, reason: "unit cannot be withheld" };
    }

    await client.query("update fot_inventory.units set availability = $2 where id = $1", [unit.id, next]);
    await client.query(
      "insert into fot_inventory.unit_history (unit_id, actor_person_id, kind, body) values ($1, $2, 'withhold', '')",
      [unit.id, actorId],
    );
    await client.query(
      `
        insert into fot_inventory.audit_entries (actor_person_id, entity, entity_id, action, old_value, new_value)
        values ($1, 'unit', $2, 'withhold', $3::jsonb, $4::jsonb)
      `,
      [actorId, unit.id, JSON.stringify({ availability: unit.availability }), JSON.stringify({ availability: next })],
    );
    return { ok: true };
  });
}

export async function releaseUnit(
  actorId: string,
  sticker: string,
): Promise<{ ok: true } | { ok: false; reason: string }> {
  return withTransaction(async (client) => {
    if (!(await assertCanEditInventory(client, actorId))) {
      return { ok: false, reason: "accounts are closed" };
    }
    const unitRes = await client.query<{
      id: string;
      availability: "in_room" | "out" | "withheld";
    }>("select id, availability from fot_inventory.units where sticker = $1 for update", [sticker]);
    const unit = unitRes.rows[0];
    if (!unit) return { ok: false, reason: "unit is not withheld" };

    let next: "in_room" | "out" | "withheld";
    try {
      next = release(unit.availability);
    } catch {
      return { ok: false, reason: "unit is not withheld" };
    }

    await client.query("update fot_inventory.units set availability = $2 where id = $1", [unit.id, next]);
    await client.query(
      "insert into fot_inventory.unit_history (unit_id, actor_person_id, kind, body) values ($1, $2, 'release', '')",
      [unit.id, actorId],
    );
    await client.query(
      `
        insert into fot_inventory.audit_entries (actor_person_id, entity, entity_id, action, old_value, new_value)
        values ($1, 'unit', $2, 'release', $3::jsonb, $4::jsonb)
      `,
      [actorId, unit.id, JSON.stringify({ availability: unit.availability }), JSON.stringify({ availability: next })],
    );
    return { ok: true };
  });
}

export async function addRecordNote(
  actorId: string,
  sticker: string,
  kind: string,
  body: string,
): Promise<{ ok: true } | { ok: false; reason: string }> {
  const trimmed = body.trim();
  if (!trimmed) return { ok: false, reason: "note is required" };
  const entryKind = kind === "repair" ? "repair" : "note";

  return withTransaction(async (client) => {
    if (!(await assertCanEditInventory(client, actorId))) {
      return { ok: false, reason: "accounts are closed" };
    }
    const unitRes = await client.query<{ id: string }>(
      "select id from fot_inventory.units where sticker = $1",
      [sticker],
    );
    const unit = unitRes.rows[0];
    if (!unit) return { ok: false, reason: "unit not found" };

    await client.query(
      `
        insert into fot_inventory.unit_history (unit_id, actor_person_id, kind, body)
        values ($1, $2, $3, $4)
      `,
      [unit.id, actorId, entryKind, trimmed],
    );
    return { ok: true };
  });
}
