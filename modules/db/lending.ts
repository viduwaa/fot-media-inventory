import type { PoolClient } from "pg";
import { departmentSlug } from "../identity/accounts.ts";
import { can, mayCorrectAttendance } from "../identity/permissions.ts";
import { applyCondition, issueNoteForReturn, markIssued, markReturned } from "../inventory/rules.ts";
import {
  addAttendanceName,
  canConfirmIssue,
  canIssueSelection,
  canReceive,
  eventClock,
} from "../lending/rules.ts";
import { query, withTransaction } from "./client.ts";
import { deskYear } from "./identity.ts";
import {
  isUuid,
  type DeskEvent,
  type IssueDraft,
  type IssueSelection,
  type Person,
  type ReturnMark,
  type Slip,
  type SlipLine,
} from "./types.ts";

export function canCheckSlip(person: Pick<Person, "id" | "office">, slip: Pick<Slip, "issuerId">): boolean {
  if (!person.office) return false;
  return canReceive(slip.issuerId, person.id, person.office).ok;
}

type EventRow = {
  id: string;
  slug: string | null;
  name: string;
  starts_at: Date | string | null;
};

function toIso(value: Date | string | null): string {
  if (!value) return "";
  if (value instanceof Date) return value.toISOString();
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? "" : parsed.toISOString();
}

function escapeLikeTerm(term: string): string {
  return term.replace(/[\\%_]/g, "\\$&");
}

function mapEvent(row: EventRow): DeskEvent {
  return {
    id: row.slug ?? row.id,
    uuid: row.id,
    name: row.name,
    startsAt: toIso(row.starts_at),
  };
}

export async function listEvents(): Promise<DeskEvent[]> {
  const res = await query<EventRow>(`
    select id, slug, name, starts_at
    from fot_inventory.events
    order by starts_at desc nulls last, name asc
  `);
  return res.rows.map(mapEvent);
}

/** Fetches the board's units-out count, current-month event count, and top 3 recent events in one query. */
export async function getBoardSummary(): Promise<{
  unitsOut: number;
  monthEventCount: number;
  recentEvents: DeskEvent[];
}> {
  const res = await query<{
    units_out: number;
    month_event_count: number;
    recent_events: EventRow[] | null;
  }>(`
    select
      (select count(*)::int from fot_inventory.units where availability = 'out') as units_out,
      (
        select count(*)::int
        from fot_inventory.events
        where starts_at is not null
          and to_char(starts_at at time zone 'Asia/Colombo', 'YYYY-MM')
              = to_char(now() at time zone 'Asia/Colombo', 'YYYY-MM')
      ) as month_event_count,
      coalesce(
        (
          select json_agg(row_to_json(ev))
          from (
            select id, slug, name, starts_at
            from fot_inventory.events
            where starts_at is not null
            order by starts_at desc, name asc
            limit 3
          ) ev
        ),
        '[]'::json
      ) as recent_events
  `);
  const row = res.rows[0];
  return {
    unitsOut: Number(row?.units_out ?? 0),
    monthEventCount: Number(row?.month_event_count ?? 0),
    recentEvents: (row?.recent_events ?? []).map(mapEvent),
  };
}

/** Fetches a single filtered, paginated page of events directly in SQL. */
export async function listEventsPage(input: {
  q: string;
  from: string;
  to: string;
  page: number;
  pageSize?: number;
}): Promise<{
  rows: DeskEvent[];
  total: number;
  hasAnyEvents: boolean;
  page: number;
  pageCount: number;
}> {
  const pageSize = input.pageSize ?? 20;
  const conditions: string[] = [];
  const params: unknown[] = [];

  for (const term of input.q.trim().split(/\s+/).filter(Boolean)) {
    params.push(`%${escapeLikeTerm(term)}%`);
    conditions.push(`name ilike $${params.length} escape '\\'`);
  }
  if (input.from) {
    params.push(input.from);
    conditions.push(
      `starts_at is not null and (starts_at at time zone 'Asia/Colombo')::date >= $${params.length}::date`,
    );
  }
  if (input.to) {
    params.push(input.to);
    conditions.push(
      `starts_at is not null and (starts_at at time zone 'Asia/Colombo')::date <= $${params.length}::date`,
    );
  }

  const whereSql = conditions.length > 0 ? `where ${conditions.join(" and ")}` : "";
  const requestedPage = Math.max(1, Math.trunc(input.page) || 1);
  const offset = (requestedPage - 1) * pageSize;
  const limitIndex = params.length + 1;
  const offsetIndex = params.length + 2;

  const res = await query<{
    has_any_events: boolean;
    total: number;
    rows: EventRow[] | null;
  }>(
    `
      with filtered as (
        select id, slug, name, starts_at
        from fot_inventory.events
        ${whereSql}
      )
      select
        exists (select 1 from fot_inventory.events) as has_any_events,
        (select count(*)::int from filtered) as total,
        coalesce(
          (
            select json_agg(row_to_json(p))
            from (
              select id, slug, name, starts_at
              from filtered
              order by starts_at desc nulls last, name asc, coalesce(slug, id::text) asc
              limit $${limitIndex} offset $${offsetIndex}
            ) p
          ),
          '[]'::json
        ) as rows
    `,
    [...params, pageSize, offset],
  );

  const meta = res.rows[0];
  const total = Number(meta?.total ?? 0);
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const clampedPage = Math.min(requestedPage, pageCount);

  if (total > 0 && requestedPage > pageCount) {
    const clampedOffset = (clampedPage - 1) * pageSize;
    const retry = await query<EventRow>(
      `
        select id, slug, name, starts_at
        from fot_inventory.events
        ${whereSql}
        order by starts_at desc nulls last, name asc, coalesce(slug, id::text) asc
        limit $${limitIndex} offset $${offsetIndex}
      `,
      [...params, pageSize, clampedOffset],
    );
    return {
      rows: retry.rows.map(mapEvent),
      total,
      hasAnyEvents: Boolean(meta?.has_any_events),
      page: clampedPage,
      pageCount,
    };
  }

  return {
    rows: (meta?.rows ?? []).map(mapEvent),
    total,
    hasAnyEvents: Boolean(meta?.has_any_events),
    page: clampedPage,
    pageCount,
  };
}

export async function eventById(idOrSlug: string): Promise<DeskEvent | undefined> {
  if (!idOrSlug) return undefined;
  const res = await query<EventRow>(
    `
      select id, slug, name, starts_at
      from fot_inventory.events
      where ($1::uuid is not null and id = $1::uuid) or slug = $2
      limit 1
    `,
    [isUuid(idOrSlug) ? idOrSlug : null, idOrSlug],
  );
  return res.rows[0] ? mapEvent(res.rows[0]) : undefined;
}

type SlipQueryRow = {
  uuid: string;
  slip_number: number;
  department_id: string;
  department_name: string;
  accountable_id: string;
  accountable_name: string;
  issuer_id: string;
  issuer_name: string;
  event_route_id: string | null;
  event_name: string | null;
  note: string;
  issued_at: Date;
  attendance: string[] | null;
  lines: SlipLine[] | null;
};

const SLIP_SELECT = `
  select
    i.id as uuid,
    i.slip_number,
    d.id as department_id,
    d.name as department_name,
    acc.id as accountable_id,
    acc.display_name as accountable_name,
    iss.id as issuer_id,
    iss.display_name as issuer_name,
    coalesce(e.slug, e.id::text) as event_route_id,
    e.name as event_name,
    i.note,
    i.issued_at,
    coalesce(att.names, '{}') as attendance,
    coalesce(ln.lines, '[]'::json) as lines
  from fot_inventory.issuances i
  join fot_inventory.departments d on d.id = i.department_id
  join fot_inventory.people acc on acc.id = i.accountable_person_id
  join fot_inventory.people iss on iss.id = i.issuer_person_id
  left join fot_inventory.events e on e.id = i.event_id
  left join lateral (
    select array_agg(ap.display_name order by ap.display_name asc) as names
    from fot_inventory.attendance a
    join fot_inventory.people ap on ap.id = a.person_id
    where a.issuance_id = i.id
  ) att on true
  left join lateral (
    select json_agg(
      json_build_object(
        'sticker', u.sticker,
        'unitName', u.short_name,
        'returned', (l.returned_at is not null),
        'conditionAtIssue', l.condition_at_issue,
        'issuedAt', nullif(l.issued_at, i.issued_at),
        'issuedByName', line_issuer.display_name,
        'conditionAtReturn', l.condition_at_return,
        'returnNote', nullif(l.note, ''),
        'receivedById', l.received_by_person_id,
        'receivedByName', rec.display_name,
        'returnedAt', l.returned_at
      )
      order by u.sticker asc
    ) as lines
    from fot_inventory.loan_lines l
    join fot_inventory.units u on u.id = l.unit_id
    join fot_inventory.people line_issuer on line_issuer.id = l.issued_by_person_id
    left join fot_inventory.people rec on rec.id = l.received_by_person_id
    where l.issuance_id = i.id
  ) ln on true
`;

function mapSlip(row: SlipQueryRow): Slip {
  return {
    id: String(row.slip_number),
    uuid: row.uuid,
    departmentId: row.department_id,
    department: row.department_name,
    accountableId: row.accountable_id,
    accountable: row.accountable_name,
    issuerId: row.issuer_id,
    issuerName: row.issuer_name,
    eventId: row.event_route_id,
    event: row.event_name,
    note: row.note,
    attendance: row.attendance ?? [],
    issuedAt: row.issued_at.toISOString(),
    lines: (row.lines ?? []).map((line) => ({
      ...line,
      returnedAt: line.returnedAt ? new Date(line.returnedAt).toISOString() : null,
    })),
  };
}

export async function listOpenSlips(): Promise<Slip[]> {
  const res = await query<SlipQueryRow>(`
    ${SLIP_SELECT}
    where exists (
      select 1 from fot_inventory.loan_lines ol
      where ol.issuance_id = i.id and ol.returned_at is null
    )
    order by i.issued_at desc, i.slip_number desc
  `);
  return res.rows.map(mapSlip);
}

export async function slipById(slipId: string): Promise<Slip | undefined> {
  if (!/^\d+$/.test(slipId)) return undefined;
  const slipNumber = Number(slipId);
  if (!Number.isSafeInteger(slipNumber) || slipNumber <= 0) return undefined;
  const res = await query<SlipQueryRow>(
    `
      ${SLIP_SELECT}
      where i.slip_number = $1
      limit 1
    `,
    [slipNumber],
  );
  return res.rows[0] ? mapSlip(res.rows[0]) : undefined;
}

export async function slipsForEvent(eventUuid: string): Promise<Slip[]> {
  if (!isUuid(eventUuid)) return [];
  const res = await query<SlipQueryRow>(
    `
      ${SLIP_SELECT}
      where i.event_id = $1
      order by i.issued_at desc, i.slip_number desc
    `,
    [eventUuid],
  );
  return res.rows.map(mapSlip);
}

export async function listSlipsForPerson(
  personId: string,
): Promise<{ attended: Slip[]; accountable: Slip[] }> {
  if (!isUuid(personId)) return { attended: [], accountable: [] };
  const res = await query<
    SlipQueryRow & { is_attended: boolean; is_accountable: boolean }
  >(
    `
      with matched as (
        select
          i.id,
          (i.accountable_person_id = $1) as is_accountable,
          exists (
            select 1 from fot_inventory.attendance a
            where a.issuance_id = i.id and a.person_id = $1
          ) as is_attended
        from fot_inventory.issuances i
        where i.accountable_person_id = $1
           or exists (
             select 1 from fot_inventory.attendance a
             where a.issuance_id = i.id and a.person_id = $1
           )
      )
      select
        base.*,
        m.is_attended,
        m.is_accountable
      from matched m
      join (
        ${SLIP_SELECT}
      ) base on base.uuid = m.id
      order by base.issued_at desc, base.slip_number desc
    `,
    [personId],
  );

  const attended: Slip[] = [];
  const accountable: Slip[] = [];
  for (const row of res.rows) {
    const slip = mapSlip(row);
    if (row.is_attended) attended.push(slip);
    if (row.is_accountable) accountable.push(slip);
  }
  return { attended, accountable };
}

export type OutstandingLineRow = {
  slipId: string;
  sticker: string;
  unitName: string;
  department: string;
  accountable: string;
  issuedAt: string;
  eventId: string | null;
  eventName: string | null;
};

export async function listOutstandingLines(): Promise<OutstandingLineRow[]> {
  const res = await query<{
    slip_number: number;
    sticker: string;
    unit_name: string;
    department_name: string;
    accountable_name: string;
    issued_at: Date;
    event_route_id: string | null;
    event_name: string | null;
  }>(`
    select
      i.slip_number,
      u.sticker,
      u.short_name as unit_name,
      d.name as department_name,
      acc.display_name as accountable_name,
      coalesce(l.issued_at, i.issued_at) as issued_at,
      coalesce(e.slug, e.id::text) as event_route_id,
      e.name as event_name
    from fot_inventory.loan_lines l
    join fot_inventory.issuances i on i.id = l.issuance_id
    join fot_inventory.units u on u.id = l.unit_id
    join fot_inventory.departments d on d.id = i.department_id
    join fot_inventory.people acc on acc.id = i.accountable_person_id
    left join fot_inventory.events e on e.id = i.event_id
    where l.returned_at is null
    order by issued_at asc, i.slip_number asc, u.sticker asc
  `);

  return res.rows.map((row) => ({
    slipId: String(row.slip_number),
    sticker: row.sticker,
    unitName: row.unit_name,
    department: row.department_name,
    accountable: row.accountable_name,
    issuedAt: row.issued_at.toISOString(),
    eventId: row.event_route_id,
    eventName: row.event_name,
  }));
}

export async function findOpenSlipIdForUnit(sticker: string): Promise<string | null> {
  const res = await query<{ slip_number: number }>(
    `
      select i.slip_number
      from fot_inventory.loan_lines l
      join fot_inventory.units u on u.id = l.unit_id
      join fot_inventory.issuances i on i.id = l.issuance_id
      where u.sticker = $1 and l.returned_at is null
      limit 1
    `,
    [sticker],
  );
  return res.rows[0] ? String(res.rows[0].slip_number) : null;
}

function uniqueSelections(units: IssueSelection[]) {
  const seen = new Set<string>();
  return units.filter(({ sticker }) => {
    if (seen.has(sticker)) return false;
    seen.add(sticker);
    return true;
  });
}

type IssueUnitRow = {
  id: string;
  sticker: string;
  availability: "in_room" | "out" | "withheld";
  condition: "good" | "has_issues";
};

async function lockIssueUnits(client: PoolClient, stickers: string[]) {
  const { rows } = await client.query<IssueUnitRow>(`
    select id, sticker, availability, condition
    from fot_inventory.units
    where sticker = any($1::text[])
    order by id
    for update
  `, [stickers]);
  return new Map(rows.map((row) => [row.sticker, row]));
}

async function writeIssueLines(
  client: PoolClient,
  issuanceId: string,
  issuerId: string,
  lines: IssueSelection[],
  units: Map<string, IssueUnitRow>,
) {
  for (const line of lines) {
    const unit = units.get(line.sticker);
    if (!unit) throw new Error("Selected unit was not locked");
    const condition = applyCondition(unit.condition, line.condition);
    const availability = markIssued(unit.availability);

    await client.query(
      "update fot_inventory.units set condition = $2, availability = $3 where id = $1",
      [unit.id, condition, availability],
    );
    await client.query(`
      insert into fot_inventory.loan_lines (
        issuance_id, unit_id, issued_by_person_id, condition_at_issue, issued_at
      ) values ($1, $2, $3, $4, now())
    `, [issuanceId, unit.id, issuerId, condition]);
    await client.query(`
      insert into fot_inventory.unit_history (unit_id, actor_person_id, issuance_id, kind, body)
      values ($1, $2, $3, 'issued', '')
    `, [unit.id, issuerId, issuanceId]);
  }
}

async function canEditEvent(client: PoolClient, actorId: string) {
  const { rows } = await client.query<{ office: string }>(
    "select office from fot_inventory.accounts where person_id = $1",
    [actorId],
  );
  return can(rows[0]?.office ?? "", "edit_event");
}

export async function updateEvent(actorId: string, eventId: string, name: string, start: string) {
  const title = name.trim();
  if (!title) return { ok: false, reason: "event name is required" } as const;
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?$/.test(start)) {
    return { ok: false, reason: "event time is required" } as const;
  }
  let startsAt: string;
  try {
    startsAt = eventClock(`${start}+05:30`);
  } catch {
    return { ok: false, reason: "event time is required" } as const;
  }

  return withTransaction(async (client) => {
    if (!(await canEditEvent(client, actorId))) {
      return { ok: false, reason: "event editing is closed" } as const;
    }
    const { rows } = await client.query<{ name: string; starts_at: Date | null; ends_at: Date | null }>(
      "select name, starts_at, ends_at from fot_inventory.events where id = $1 for update",
      [eventId],
    );
    const event = rows[0];
    if (!event) return { ok: false, reason: "event is unavailable" } as const;
    if (event.ends_at && event.ends_at.getTime() < Date.parse(startsAt)) {
      return { ok: false, reason: "event start follows its end" } as const;
    }

    await client.query(
      "update fot_inventory.events set name = $2, starts_at = $3 where id = $1",
      [eventId, title, startsAt],
    );
    await client.query(`
      insert into fot_inventory.audit_entries (actor_person_id, entity, entity_id, action, old_value, new_value)
      values ($1, 'event', $2, 'update_event', $3::jsonb, $4::jsonb)
    `, [
      actorId, eventId,
      JSON.stringify({ name: event.name, startsAt: event.starts_at }),
      JSON.stringify({ name: title, startsAt }),
    ]);
    return { ok: true } as const;
  });
}

export async function addIssueUnits(
  actorId: string,
  eventId: string,
  slipId: string,
  selections: IssueSelection[],
) {
  if (!/^\d+$/.test(slipId)) return { ok: false, reason: "issuance is unavailable" } as const;
  const picked = uniqueSelections(selections);
  const stickers = picked.map((line) => line.sticker);

  return withTransaction(async (client) => {
    if (!(await canEditEvent(client, actorId))) {
      return { ok: false, reason: "event editing is closed" } as const;
    }
    const { rows } = await client.query<{ id: string }>(`
      select id from fot_inventory.issuances
      where slip_number = $1 and event_id = $2
      for update
    `, [slipId, eventId]);
    const issuance = rows[0];
    if (!issuance) return { ok: false, reason: "issuance is unavailable" } as const;

    const units = await lockIssueUnits(client, stickers);
    const decision = canIssueSelection(picked.map(({ sticker }) => ({
      availability: units.get(sticker)?.availability ?? "out",
    })));
    if (!decision.ok) return decision;
    const existing = await client.query(`
      select 1 from fot_inventory.loan_lines l
      join fot_inventory.units u on u.id = l.unit_id
      where l.issuance_id = $1 and u.sticker = any($2::text[])
      limit 1
    `, [issuance.id, stickers]);
    if (existing.rows.length) return { ok: false, reason: "unit already on issuance" } as const;

    await writeIssueLines(client, issuance.id, actorId, picked, units);
    await client.query(`
      insert into fot_inventory.audit_entries (actor_person_id, entity, entity_id, action, new_value)
      values ($1, 'issuance', $2, 'add_issue_units', $3::jsonb)
    `, [actorId, issuance.id, JSON.stringify({ stickers })]);
    return { ok: true } as const;
  });
}

export async function commitIssue(
  issuerId: string,
  draft: IssueDraft,
): Promise<{ ok: true; slipId: string } | { ok: false; reason: string }> {
  const picked = uniqueSelections(draft.units);

  const year = deskYear();
  return withTransaction(async (client) => {
    const issuerRes = await client.query<{ office: string }>(
      "select office from fot_inventory.accounts where person_id = $1",
      [issuerId],
    );
    const issuerOffice = issuerRes.rows[0]?.office ?? "";

    const deptId = isUuid(draft.departmentId) ? draft.departmentId : null;
    const headRes = deptId
      ? await client.query<{ person_id: string }>(
          `
            select person_id
            from fot_inventory.memberships
            where department_id = $1 and role = 'head' and year = $2
            limit 1
          `,
          [deptId, year],
        )
      : { rows: [] };
    const headId = headRes.rows[0]?.person_id ?? null;

    const stickers = picked.map((item) => item.sticker);
    const unitBySticker = await lockIssueUnits(client, stickers);

    const decision = canConfirmIssue({
      office: issuerOffice,
      hasCurrentHead: Boolean(deptId && headId),
      units: picked.map((line) => ({
        availability: unitBySticker.get(line.sticker)?.availability ?? "out",
      })),
    });
    if (!decision.ok) return decision;
    if (!deptId || !headId) return { ok: false, reason: "hasCurrentHead must be true" };

    let eventUuid: string | null = null;
    if (draft.eventMode === "none") {
      eventUuid = null;
    } else if (draft.eventMode === "existing") {
      const evRes = await client.query<{ id: string }>(
        `
          select id from fot_inventory.events
          where ($1::uuid is not null and id = $1::uuid) or slug = $2
          limit 1
        `,
        [isUuid(draft.eventId) ? draft.eventId : null, draft.eventId],
      );
      eventUuid = evRes.rows[0]?.id ?? null;
      if (!eventUuid) return { ok: false, reason: "event choice is required" };
    } else if (draft.eventMode === "new") {
      const name = draft.newEventName.trim();
      if (!name) return { ok: false, reason: "event choice is required" };
      let startsAt: string;
      try {
        startsAt = eventClock(draft.newEventStarts);
      } catch (error) {
        return {
          ok: false,
          reason: error instanceof Error ? error.message : "event time is required",
        };
      }
      const baseSlug = departmentSlug(name) || "event";
      let slug = baseSlug;
      const existingSlugsRes = await client.query<{ slug: string }>(
        "select slug from fot_inventory.events where slug like $1",
        [`${baseSlug}%`],
      );
      const existingSlugs = new Set(existingSlugsRes.rows.map((row) => row.slug));
      let suffix = 2;
      while (existingSlugs.has(slug)) {
        slug = `${baseSlug}-${suffix}`;
        suffix += 1;
      }
      const evIns = await client.query<{ id: string }>(
        `
          insert into fot_inventory.events (name, slug, starts_at)
          values ($1, $2, $3::timestamptz)
          returning id
        `,
        [name, slug, startsAt],
      );
      eventUuid = evIns.rows[0].id;
    } else {
      return { ok: false, reason: "event choice is required" };
    }

    const slipRes = await client.query<{ id: string; slip_number: number }>(
      `
        insert into fot_inventory.issuances (
          department_id, accountable_person_id, issuer_person_id,
          event_id, issued_at, note, accountability_kind
        )
        values ($1, $2, $3, $4, now(), $5, 'head')
        returning id, slip_number
      `,
      [deptId, headId, issuerId, eventUuid, draft.note.trim()],
    );
    const issuanceUuid = slipRes.rows[0].id;
    const slipNumber = slipRes.rows[0].slip_number;

    const validAttendanceIds = draft.attendanceIds.filter(isUuid);
    if (validAttendanceIds.length > 0) {
      const rosterRes = await client.query<{ person_id: string }>(
        `
          select person_id
          from fot_inventory.memberships
          where department_id = $1
            and role = 'member'
            and ended_on is null
            and person_id = any($2::uuid[])
        `,
        [deptId, validAttendanceIds],
      );
      const rosterIds = rosterRes.rows.map((row) => row.person_id);
      if (rosterIds.length > 0) {
        await client.query(
          `
            insert into fot_inventory.attendance (issuance_id, person_id)
            select $1, unnest($2::uuid[])
            on conflict do nothing
          `,
          [issuanceUuid, rosterIds],
        );
      }
    }

    await writeIssueLines(client, issuanceUuid, issuerId, picked, unitBySticker);

    await client.query(
      `
        insert into fot_inventory.audit_entries (actor_person_id, entity, entity_id, action, new_value)
        values ($1, 'issuance', $2, 'commit_issue', $3::jsonb)
      `,
      [issuerId, issuanceUuid, JSON.stringify({ slipNumber, stickers })],
    );

    return { ok: true, slipId: String(slipNumber) };
  });
}

export async function commitReturn(
  receiverId: string,
  slipId: string,
  marks: ReturnMark[],
): Promise<{ ok: true; slipId: string } | { ok: false; reason: string }> {
  if (!/^\d+$/.test(slipId)) return { ok: false, reason: "line is not open" };
  const slipNumber = Number(slipId);

  return withTransaction(async (client) => {
    const receiverRes = await client.query<{ office: string }>(
      "select office from fot_inventory.accounts where person_id = $1",
      [receiverId],
    );
    const receiverOffice = receiverRes.rows[0]?.office ?? "";

    const slipRes = await client.query<{ id: string; issuer_person_id: string }>(
      "select id, issuer_person_id from fot_inventory.issuances where slip_number = $1 for update",
      [slipNumber],
    );
    const slip = slipRes.rows[0];
    if (!slip) return { ok: false, reason: "line is not open" };

    const decision = canReceive(slip.issuer_person_id, receiverId, receiverOffice);
    if (!decision.ok) return decision;
    if (marks.length === 0) return { ok: false, reason: "nothing marked" };

    const linesRes = await client.query<{
      line_id: string;
      unit_id: string;
      sticker: string;
      availability: "in_room" | "out" | "withheld";
    }>(
      `
        select
          l.id as line_id,
          u.id as unit_id,
          u.sticker,
          u.availability
        from fot_inventory.loan_lines l
        join fot_inventory.units u on u.id = l.unit_id
        where l.issuance_id = $1 and l.returned_at is null
        order by u.id
        for update of l, u
      `,
      [slip.id],
    );
    const openBySticker = new Map(linesRes.rows.map((row) => [row.sticker, row]));

    const prepared: {
      lineId: string;
      unitId: string;
      sticker: string;
      condition: "good" | "has_issues";
      returnNote: string | null;
    }[] = [];

    for (const mark of marks) {
      const open = openBySticker.get(mark.sticker);
      if (!open || open.availability !== "out") {
        return { ok: false, reason: "line is not open" };
      }
      let returnNote: string | null;
      try {
        returnNote = issueNoteForReturn(mark.condition, mark.note);
      } catch {
        return { ok: false, reason: "issue note is required" };
      }
      prepared.push({
        lineId: open.line_id,
        unitId: open.unit_id,
        sticker: open.sticker,
        condition: mark.condition,
        returnNote,
      });
    }

    for (const item of prepared) {
      const next = markReturned(item.condition);
      await client.query(
        "update fot_inventory.units set availability = $2, condition = $3 where id = $1",
        [item.unitId, next.availability, next.condition],
      );
      await client.query(
        `
          update fot_inventory.loan_lines
          set
            condition_at_return = $2,
            returned_at = now(),
            received_by_person_id = $3,
            note = $4
          where id = $1
        `,
        [item.lineId, next.condition, receiverId, item.returnNote ?? ""],
      );
      await client.query(
        `
          insert into fot_inventory.unit_history (unit_id, actor_person_id, issuance_id, kind, body)
          values ($1, $2, $3, 'returned', $4)
        `,
        [item.unitId, receiverId, slip.id, item.returnNote ?? ""],
      );
    }

    await client.query(
      `
        insert into fot_inventory.audit_entries (actor_person_id, entity, entity_id, action, new_value)
        values ($1, 'issuance', $2, 'commit_return', $3::jsonb)
      `,
      [
        receiverId,
        slip.id,
        JSON.stringify({
          slipNumber,
          stickers: prepared.map((item) => ({
            sticker: item.sticker,
            condition: item.condition,
          })),
        }),
      ],
    );

    return { ok: true, slipId: String(slipNumber) };
  });
}

export async function addAttendance(
  personId: string,
  slipId: string,
  memberIds: string[],
): Promise<{ ok: true } | { ok: false; reason: string }> {
  if (!/^\d+$/.test(slipId)) return { ok: false, reason: "attendance is closed" };
  const slipNumber = Number(slipId);
  const year = deskYear();

  return withTransaction(async (client) => {
    const actorRes = await client.query<{ office: string }>(
      "select office from fot_inventory.accounts where person_id = $1",
      [personId],
    );
    const slipRes = await client.query<{ id: string; department_id: string }>(
      "select id, department_id from fot_inventory.issuances where slip_number = $1",
      [slipNumber],
    );
    const slip = slipRes.rows[0];
    if (!slip) return { ok: false, reason: "attendance is closed" };

    const headRes = await client.query<{ person_id: string }>(
      `
        select person_id
        from fot_inventory.memberships
        where department_id = $1 and role = 'head' and year = $2
        limit 1
      `,
      [slip.department_id, year],
    );
    const headId = headRes.rows[0]?.person_id ?? null;
    if (!mayCorrectAttendance(actorRes.rows[0]?.office ?? null, personId, headId)) {
      return { ok: false, reason: "attendance is closed" };
    }
    if (memberIds.length === 0) {
      return { ok: false, reason: "attendance name is required" };
    }

    const existingRes = await client.query<{ display_name: string }>(
      `
        select p.display_name
        from fot_inventory.attendance a
        join fot_inventory.people p on p.id = a.person_id
        where a.issuance_id = $1
      `,
      [slip.id],
    );
    const rosterRes = await client.query<{ person_id: string; display_name: string }>(
      `
        select m.person_id, p.display_name
        from fot_inventory.memberships m
        join fot_inventory.people p on p.id = m.person_id
        where m.department_id = $1 and m.role = 'member' and m.ended_on is null
      `,
      [slip.department_id],
    );
    const rosterById = new Map(rosterRes.rows.map((row) => [row.person_id, row.display_name]));

    let nextNames = existingRes.rows.map((row) => row.display_name);
    const toInsert: string[] = [];
    for (const memberId of memberIds) {
      const memberName = rosterById.get(memberId);
      if (!memberName) return { ok: false, reason: "not on the roster" };
      const added = addAttendanceName(nextNames, memberName);
      if (!added.ok) return added;
      nextNames = added.attendance;
      toInsert.push(memberId);
    }

    await client.query(
      `
        insert into fot_inventory.attendance (issuance_id, person_id)
        select $1, unnest($2::uuid[])
        on conflict do nothing
      `,
      [slip.id, toInsert],
    );
    await client.query(
      `
        insert into fot_inventory.audit_entries (actor_person_id, entity, entity_id, action, new_value)
        values ($1, 'issuance', $2, 'add_attendance', $3::jsonb)
      `,
      [personId, slip.id, JSON.stringify({ memberIds: toInsert })],
    );

    return { ok: true };
  });
}
