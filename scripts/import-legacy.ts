import fs from "node:fs";
import path from "node:path";
import { createPool, withTransaction } from "../modules/db/client.ts";
import { registrationKey } from "../modules/identity/accounts.ts";
import { parseLegacyDump } from "../modules/import/legacy.ts";
import { loadProjectEnv } from "./env.ts";

loadProjectEnv();

type ExistingPersonRow = {
  id: string;
  legacy_officer_id: number | null;
  legacy_member_ids: number[];
  registration_number: string | null;
  email: string | null;
};

async function main() {
  const dumpPath = path.join(process.cwd(), "docs", "if0_38952671_inventory.sql");
  const sql = fs.readFileSync(dumpPath, "utf8");
  const parsed = parseLegacyDump(sql);

  const connectionString = process.env.DATABASE_DIRECT_URL ?? process.env.DATABASE_URL;
  const pool = createPool(connectionString);

  try {
    const summary = await withTransaction(async (client) => {
      // 1. Departments (5 mapped legacy + 2 new active crews)
      const deptIdByLegacyId = new Map<number, string>();
      for (const dept of parsed.departments) {
        const res = await client.query<{ id: string }>(
          `
            insert into fot_inventory.departments (name, slug, is_active, legacy_id)
            values ($1, $2, $3, $4)
            on conflict (slug) do update set
              name = excluded.name,
              is_active = excluded.is_active,
              legacy_id = coalesce(fot_inventory.departments.legacy_id, excluded.legacy_id)
            returning id
          `,
          [dept.name, dept.slug, dept.isActive, dept.legacyId],
        );
        if (dept.legacyId !== null) {
          deptIdByLegacyId.set(dept.legacyId, res.rows[0].id);
        }
      }

      // 2. People (deduplicated across officers & department_members)
      const existingPeopleRes = await client.query<ExistingPersonRow>(
        `select id, legacy_officer_id, legacy_member_ids, registration_number, email from fot_inventory.people`,
      );
      const byOfficerId = new Map<number, ExistingPersonRow>();
      const byRegKey = new Map<string, ExistingPersonRow>();
      const byEmail = new Map<string, ExistingPersonRow>();
      for (const row of existingPeopleRes.rows) {
        if (row.legacy_officer_id !== null) byOfficerId.set(row.legacy_officer_id, row);
        if (row.registration_number) {
          const key = registrationKey(row.registration_number);
          if (key) byRegKey.set(key, row);
        }
        if (row.email) byEmail.set(row.email.toLowerCase(), row);
      }

      const personIdByKey = new Map<string, string>();
      for (const person of parsed.people) {
        const regKey = person.registrationNumber ? registrationKey(person.registrationNumber) : "";
        const existing =
          (person.legacyOfficerId !== null ? byOfficerId.get(person.legacyOfficerId) : undefined) ??
          (regKey ? byRegKey.get(regKey) : undefined) ??
          (person.email ? byEmail.get(person.email.toLowerCase()) : undefined);

        if (existing) {
          const mergedMembers = [...new Set([...existing.legacy_member_ids, ...person.legacyMemberIds])];
          await client.query(
            `
              update fot_inventory.people
              set
                display_name = $2,
                registration_number = coalesce(registration_number, $3),
                email = coalesce(email, $4),
                legacy_officer_id = coalesce(legacy_officer_id, $5),
                legacy_member_ids = $6
              where id = $1
            `,
            [
              existing.id,
              person.displayName,
              person.registrationNumber,
              person.email,
              person.legacyOfficerId,
              mergedMembers,
            ],
          );
          personIdByKey.set(person.key, existing.id);
        } else {
          const res = await client.query<{ id: string }>(
            `
              insert into fot_inventory.people (
                display_name, registration_number, email, legacy_officer_id, legacy_member_ids
              )
              values ($1, $2, $3, $4, $5)
              returning id
            `,
            [
              person.displayName,
              person.registrationNumber,
              person.email,
              person.legacyOfficerId,
              person.legacyMemberIds,
            ],
          );
          personIdByKey.set(person.key, res.rows[0].id);
        }
      }

      // 2b. Merge any orphaned duplicate rows holding legacy_member_ids now belonging to a canonical person
      for (const person of parsed.people) {
        if (person.legacyMemberIds.length === 0) continue;
        const canonicalId = personIdByKey.get(person.key);
        if (!canonicalId) continue;

        const duplicates = await client.query<{ id: string }>(
          `
            select id
            from fot_inventory.people
            where id <> $1 and legacy_member_ids && $2::int[]
          `,
          [canonicalId, person.legacyMemberIds],
        );

        for (const dup of duplicates.rows) {
          await client.query(
            "update fot_inventory.issuances set accountable_person_id = $1 where accountable_person_id = $2",
            [canonicalId, dup.id],
          );
          await client.query(
            "update fot_inventory.issuances set issuer_person_id = $1 where issuer_person_id = $2",
            [canonicalId, dup.id],
          );
          await client.query(
            "update fot_inventory.loan_lines set issued_by_person_id = $1 where issued_by_person_id = $2",
            [canonicalId, dup.id],
          );
          await client.query(
            "update fot_inventory.loan_lines set received_by_person_id = $1 where received_by_person_id = $2",
            [canonicalId, dup.id],
          );
          await client.query(
            "update fot_inventory.unit_history set actor_person_id = $1 where actor_person_id = $2",
            [canonicalId, dup.id],
          );
          await client.query(
            "update fot_inventory.audit_entries set actor_person_id = $1 where actor_person_id = $2",
            [canonicalId, dup.id],
          );
          await client.query(
            `
              delete from fot_inventory.attendance a
              where a.person_id = $2
                and exists (
                  select 1 from fot_inventory.attendance b
                  where b.issuance_id = a.issuance_id and b.person_id = $1
                )
            `,
            [canonicalId, dup.id],
          );
          await client.query(
            "update fot_inventory.attendance set person_id = $1 where person_id = $2",
            [canonicalId, dup.id],
          );
          await client.query(
            `
              delete from fot_inventory.memberships m
              where m.person_id = $2
                and (
                  exists (
                    select 1 from fot_inventory.memberships k
                    where k.person_id = $1 and k.department_id = m.department_id and k.ended_on is null
                  )
                  or (m.role = 'head' and m.year is not null and exists (
                    select 1 from fot_inventory.memberships k
                    where k.role = 'head' and k.year = m.year
                      and (k.department_id = m.department_id or k.person_id = $1)
                  ))
                )
            `,
            [canonicalId, dup.id],
          );
          await client.query(
            "update fot_inventory.memberships set person_id = $1 where person_id = $2",
            [canonicalId, dup.id],
          );
          await client.query("delete from fot_inventory.sessions where person_id = $1", [dup.id]);
          await client.query(
            "delete from fot_inventory.accounts where person_id = $1 and password_hash is null",
            [dup.id],
          );
          await client.query("delete from fot_inventory.people where id = $1", [dup.id]);
        }
      }

      // 3. Accounts (legacy password hashes are never copied per ADR 0002)
      for (const account of parsed.accounts) {
        const personId = personIdByKey.get(account.personKey);
        if (!personId) throw new Error(`Missing person for account ${account.personKey}`);
        await client.query(
          `
            insert into fot_inventory.accounts (person_id, password_hash, office)
            values ($1, null, $2)
            on conflict (person_id) do nothing
          `,
          [personId, account.office],
        );
      }

      // 4. Memberships (close historical 2025 head terms, carry heads into 2026 without overwriting manual appointments)
      await client.query(`
        update fot_inventory.memberships
        set ended_on = greatest(started_on, make_date(year, 12, 31))
        where role = 'head' and year = 2025 and ended_on is null
      `);

      for (const membership of parsed.memberships) {
        const personId = personIdByKey.get(membership.personKey);
        const deptId = deptIdByLegacyId.get(membership.departmentLegacyId);
        if (!personId || !deptId) {
          throw new Error(`Missing membership FK for ${membership.personKey}`);
        }
        await client.query(
          `
            insert into fot_inventory.memberships (person_id, department_id, role, started_on, ended_on, year)
            values ($1, $2, $3, $4::date, $5::date, $6)
            on conflict do nothing
          `,
          [
            personId,
            deptId,
            membership.role,
            membership.startedOn,
            membership.endedOn,
            membership.year,
          ],
        );
      }

      // 5. Categories
      const categoryIdByLegacyId = new Map<number, string>();
      for (const category of parsed.categories) {
        const res = await client.query<{ id: string }>(
          `
            insert into fot_inventory.categories (name, description, legacy_id)
            values ($1, $2, $3)
            on conflict (name) do update set
              description = case
                when fot_inventory.categories.description = '' then excluded.description
                else fot_inventory.categories.description
              end,
              legacy_id = coalesce(fot_inventory.categories.legacy_id, excluded.legacy_id)
            returning id
          `,
          [category.name, category.description, category.legacyId],
        );
        categoryIdByLegacyId.set(category.legacyId, res.rows[0].id);
      }

      // 6. Units
      const unitIdByLegacyId = new Map<number, string>();
      for (const unit of parsed.units) {
        const categoryId =
          unit.categoryLegacyId !== null
            ? (categoryIdByLegacyId.get(unit.categoryLegacyId) ?? null)
            : null;
        const res = await client.query<{ id: string }>(
          `
            insert into fot_inventory.units (
              sticker, manufacturer_serial, short_name, description,
              category_id, availability, condition, legacy_id
            )
            values ($1, null, $2, $3, $4, $5, $6, $7)
            on conflict (sticker) do update set
              description = case
                when fot_inventory.units.description = '' then excluded.description
                else fot_inventory.units.description
              end,
              legacy_id = coalesce(fot_inventory.units.legacy_id, excluded.legacy_id)
            returning id
          `,
          [
            unit.sticker,
            unit.shortName,
            unit.description,
            categoryId,
            unit.availability,
            unit.condition,
            unit.legacyId,
          ],
        );
        unitIdByLegacyId.set(unit.legacyId, res.rows[0].id);
      }

      // 6b. Events extracted & grouped from legacy issuance reasons (batched via UNNEST)
      const eventSlugs = parsed.events.map((event) => event.slug);
      const eventNames = parsed.events.map((event) => event.name);
      const eventStarts = parsed.events.map((event) => event.startsAt);
      const eventEnds = parsed.events.map((event) => event.endsAt);

      const insertedEvents = await client.query<{ id: string; slug: string }>(
        `
          insert into fot_inventory.events (slug, name, starts_at, ends_at)
          select t.slug, t.name, t.starts_at, t.ends_at
          from unnest($1::text[], $2::text[], $3::timestamptz[], $4::timestamptz[])
            as t(slug, name, starts_at, ends_at)
          on conflict (slug) do update set
            name = excluded.name,
            starts_at = excluded.starts_at,
            ends_at = excluded.ends_at
          returning id, slug
        `,
        [eventSlugs, eventNames, eventStarts, eventEnds],
      );
      const eventIdBySlug = new Map(insertedEvents.rows.map((row) => [row.slug, row.id]));

      // 7. Issuances (batched via UNNEST)
      const slipNumbers: number[] = [];
      const slipLegacyIds: number[] = [];
      const slipDeptIds: string[] = [];
      const slipAccountableIds: string[] = [];
      const slipIssuerIds: string[] = [];
      const slipEventIds: string[] = [];
      const slipIssuedAts: string[] = [];
      const slipNotes: string[] = [];
      const slipAccKinds: string[] = [];

      for (const slip of parsed.issuances) {
        const deptId = deptIdByLegacyId.get(slip.departmentLegacyId);
        const accountableId = personIdByKey.get(slip.accountablePersonKey);
        const issuerId = personIdByKey.get(slip.issuerPersonKey);
        const eventId = eventIdBySlug.get(slip.eventSlug);
        if (!deptId || !accountableId || !issuerId || !eventId) {
          throw new Error(`Missing FK for legacy issuance ${slip.legacyId}`);
        }
        slipNumbers.push(slip.slipNumber);
        slipLegacyIds.push(slip.legacyId);
        slipDeptIds.push(deptId);
        slipAccountableIds.push(accountableId);
        slipIssuerIds.push(issuerId);
        slipEventIds.push(eventId);
        slipIssuedAts.push(slip.issuedAt);
        slipNotes.push(slip.note);
        slipAccKinds.push(slip.accountabilityKind);
      }

      const insertedSlips = await client.query<{ id: string; legacy_id: number }>(
        `
          insert into fot_inventory.issuances (
            slip_number, legacy_id, department_id, accountable_person_id,
            issuer_person_id, event_id, issued_at, note, accountability_kind
          )
          select
            t.slip_number, t.legacy_id, t.department_id, t.accountable_person_id,
            t.issuer_person_id, t.event_id, t.issued_at, t.note, t.accountability_kind
          from unnest(
            $1::int[], $2::int[], $3::uuid[], $4::uuid[],
            $5::uuid[], $6::uuid[], $7::timestamptz[], $8::text[], $9::text[]
          ) as t(
            slip_number, legacy_id, department_id, accountable_person_id,
            issuer_person_id, event_id, issued_at, note, accountability_kind
          )
          on conflict (legacy_id) do update set
            event_id = excluded.event_id,
            accountable_person_id = excluded.accountable_person_id,
            note = excluded.note
          returning id, legacy_id
        `,
        [
          slipNumbers,
          slipLegacyIds,
          slipDeptIds,
          slipAccountableIds,
          slipIssuerIds,
          slipEventIds,
          slipIssuedAts,
          slipNotes,
          slipAccKinds,
        ],
      );
      const issuanceIdByLegacyId = new Map(
        insertedSlips.rows.map((row) => [row.legacy_id, row.id]),
      );

      // 8. Loan lines (batched via UNNEST)
      const lineLegacyIds: number[] = [];
      const lineIsLegacy: boolean[] = [];
      const lineIssuanceIds: string[] = [];
      const lineUnitIds: string[] = [];
      const lineIssuerIds: string[] = [];
      const lineReturnConditions: (string | null)[] = [];
      const lineReturnedAts: (string | null)[] = [];
      const lineNotes: string[] = [];

      for (const line of parsed.loanLines) {
        const issuanceId = issuanceIdByLegacyId.get(line.issuanceLegacyId);
        const unitId = unitIdByLegacyId.get(line.unitLegacyId);
        const issuerId = personIdByKey.get(line.issuedByPersonKey);
        if (!issuanceId || !unitId || !issuerId) {
          throw new Error(`Missing FK for legacy line ${line.legacyId}`);
        }
        lineLegacyIds.push(line.legacyId);
        lineIsLegacy.push(true);
        lineIssuanceIds.push(issuanceId);
        lineUnitIds.push(unitId);
        lineIssuerIds.push(issuerId);
        lineReturnConditions.push(line.conditionAtReturn);
        lineReturnedAts.push(line.returnedAt);
        lineNotes.push(line.note);
      }

      await client.query(
        `
          insert into fot_inventory.loan_lines (
            legacy_id, is_legacy, issuance_id, unit_id, issued_by_person_id,
            condition_at_issue, condition_at_return, returned_at,
            received_by_person_id, note
          )
          select
            t.legacy_id, t.is_legacy, t.issuance_id, t.unit_id, t.issued_by_person_id,
            null, t.condition_at_return, t.returned_at,
            null, t.note
          from unnest(
            $1::int[], $2::boolean[], $3::uuid[], $4::uuid[], $5::uuid[],
            $6::text[], $7::timestamptz[], $8::text[]
          ) as t(
            legacy_id, is_legacy, issuance_id, unit_id, issued_by_person_id,
            condition_at_return, returned_at, note
          )
          on conflict (legacy_id) do nothing
        `,
        [
          lineLegacyIds,
          lineIsLegacy,
          lineIssuanceIds,
          lineUnitIds,
          lineIssuerIds,
          lineReturnConditions,
          lineReturnedAts,
          lineNotes,
        ],
      );

      // 8b. Unit history backfill (damaged legacy return records such as FOT054 on slip 460)
      for (const entry of parsed.unitHistory) {
        const unitId = unitIdByLegacyId.get(entry.unitLegacyId);
        const issuanceId = issuanceIdByLegacyId.get(entry.issuanceLegacyId);
        if (!unitId || !issuanceId) {
          throw new Error(`Missing FK for unit history on unit ${entry.unitLegacyId}`);
        }
        await client.query(
          `
            insert into fot_inventory.unit_history (
              unit_id, actor_person_id, issuance_id, kind, body, recorded_at
            )
            select $1, null, $2, $3, $4, $5::timestamptz
            where not exists (
              select 1 from fot_inventory.unit_history h
              where h.unit_id = $1 and h.issuance_id = $2 and h.kind = $3
            )
          `,
          [unitId, issuanceId, entry.kind, entry.body, entry.recordedAt],
        );
      }

      // 9. Advance slip_number identity sequence past max imported slip_number
      await client.query(`
        select setval(
          pg_get_serial_sequence('fot_inventory.issuances', 'slip_number'),
          coalesce((select max(slip_number) from fot_inventory.issuances), 1),
          true
        )
      `);

      // 10. Post-import verification inside transaction
      const openStats = await client.query<{
        open_lines: string;
        open_slips: number[];
      }>(`
        select
          count(*)::text as open_lines,
          coalesce(array_agg(distinct i.slip_number order by i.slip_number), '{}') as open_slips
        from fot_inventory.loan_lines l
        join fot_inventory.issuances i on i.id = l.issuance_id
        where l.returned_at is null
      `);

      const counts = await client.query<{
        departments: string;
        people: string;
        accounts: string;
        units: string;
        events: string;
        issuances: string;
        loan_lines: string;
        unit_history: string;
      }>(`
        select
          (select count(*)::text from fot_inventory.departments) as departments,
          (select count(*)::text from fot_inventory.people) as people,
          (select count(*)::text from fot_inventory.accounts) as accounts,
          (select count(*)::text from fot_inventory.units) as units,
          (select count(*)::text from fot_inventory.events) as events,
          (select count(*)::text from fot_inventory.issuances) as issuances,
          (select count(*)::text from fot_inventory.loan_lines) as loan_lines,
          (select count(*)::text from fot_inventory.unit_history) as unit_history
      `);

      return {
        counts: counts.rows[0],
        openLines: Number(openStats.rows[0].open_lines),
        openSlips: openStats.rows[0].open_slips,
      };
    }, pool);

    console.log("Legacy import completed:");
    console.log("  Counts:", summary.counts);
    console.log("  Open lines:", summary.openLines);
    console.log("  Open slips:", summary.openSlips);
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error("Legacy import failed:", error instanceof Error ? error.message : error);
  process.exit(1);
});
