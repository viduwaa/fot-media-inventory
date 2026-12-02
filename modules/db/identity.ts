import {
  addDepartmentChange,
  addMemberChange,
  appointHeadChange,
  inviteAccountChange,
  registrationKey,
} from "../identity/accounts.ts";
import {
  calendarYear,
  hashPassword,
  passwordMatches,
  passwordsAgree,
} from "../identity/passwords.ts";
import {
  can,
  mayAddDepartment,
  mayAddMember,
  mayAppointHead,
  mayInvite,
} from "../identity/permissions.ts";
import { query, withTransaction } from "./client.ts";
import {
  asOffice,
  isUuid,
  type Department,
  type HeadTerm,
  type Office,
  type Person,
} from "./types.ts";

export function deskYear(now = new Date()): number {
  return calendarYear(now);
}

export function deskActions(office: Office | null) {
  return {
    issue: office !== null && can(office, "issue"),
    editInventory: office !== null && can(office, "edit_inventory"),
    report: office !== null && can(office, "report"),
    manageAccounts: office !== null && can(office, "manage_accounts"),
    addDepartment: office !== null && can(office, "add_department"),
  };
}

type PersonRow = {
  id: string;
  display_name: string;
  registration_number: string | null;
  email: string | null;
  office: string | null;
  password_hash: string | null;
};

function mapPerson(row: PersonRow): Person {
  return {
    id: row.id,
    name: row.display_name,
    office: asOffice(row.office),
    registrationNumber: row.registration_number ?? "",
    email: row.email,
    passwordHash: row.password_hash,
  };
}

export async function listPeople(): Promise<Person[]> {
  const res = await query<PersonRow>(`
    select
      p.id,
      p.display_name,
      p.registration_number,
      p.email,
      a.office,
      a.password_hash
    from fot_inventory.people p
    left join fot_inventory.accounts a on a.person_id = p.id
    order by p.display_name asc, p.id asc
  `);
  return res.rows.map(mapPerson);
}

export async function personById(id: string): Promise<Person | undefined> {
  if (!isUuid(id)) return undefined;
  const res = await query<PersonRow>(
    `
      select
        p.id,
        p.display_name,
        p.registration_number,
        p.email,
        a.office,
        a.password_hash
      from fot_inventory.people p
      left join fot_inventory.accounts a on a.person_id = p.id
      where p.id = $1
      limit 1
    `,
    [id],
  );
  return res.rows[0] ? mapPerson(res.rows[0]) : undefined;
}

export async function accountByLogin(login: string): Promise<Person | undefined> {
  const trimmed = login.trim();
  if (!trimmed) return undefined;
  const regKey = registrationKey(trimmed);
  const res = await query<PersonRow>(
    `
      select
        p.id,
        p.display_name,
        p.registration_number,
        p.email,
        a.office,
        a.password_hash
      from fot_inventory.people p
      join fot_inventory.accounts a on a.person_id = p.id
      where (
        $1 <> ''
        and upper(regexp_replace(coalesce(p.registration_number, ''), '\\s+', '', 'g')) = $1
      )
      or lower(coalesce(p.email, '')) = lower($2)
      or lower(p.display_name) = lower($2)
    `,
    [regKey, trimmed],
  );

  if (res.rows.length === 0) return undefined;
  const byReg = regKey
    ? res.rows.find(
        (row) => row.registration_number && registrationKey(row.registration_number) === regKey,
      )
    : undefined;
  if (byReg) return mapPerson(byReg);

  const byEmail = res.rows.find(
    (row) => row.email && row.email.toLowerCase() === trimmed.toLowerCase(),
  );
  if (byEmail) return mapPerson(byEmail);

  const byName = res.rows.filter(
    (row) => row.display_name.toLowerCase() === trimmed.toLowerCase(),
  );
  return byName.length === 1 ? mapPerson(byName[0]) : undefined;
}

type DepartmentRow = {
  id: string;
  slug: string;
  name: string;
  is_active: boolean;
  member_ids: string[] | null;
};

function mapDepartment(row: DepartmentRow): Department {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    isActive: row.is_active,
    memberIds: row.member_ids ?? [],
  };
}

export async function listDepartments(options?: { activeOnly?: boolean }): Promise<Department[]> {
  const activeOnly = options?.activeOnly ?? true;
  const res = await query<DepartmentRow>(
    `
      select
        d.id,
        d.slug,
        d.name,
        d.is_active,
        coalesce(
          array_agg(m.person_id order by m.started_on asc, m.id asc)
            filter (where m.id is not null),
          '{}'
        ) as member_ids
      from fot_inventory.departments d
      left join fot_inventory.memberships m
        on m.department_id = d.id
        and m.role = 'member'
        and m.ended_on is null
      where ($1::boolean = false or d.is_active = true)
      group by d.id
      order by d.name asc
    `,
    [activeOnly],
  );
  return res.rows.map(mapDepartment);
}

export async function departmentById(idOrSlug: string): Promise<Department | undefined> {
  if (!idOrSlug) return undefined;
  const res = await query<DepartmentRow>(
    `
      select
        d.id,
        d.slug,
        d.name,
        d.is_active,
        coalesce(
          array_agg(m.person_id order by m.started_on asc, m.id asc)
            filter (where m.id is not null),
          '{}'
        ) as member_ids
      from fot_inventory.departments d
      left join fot_inventory.memberships m
        on m.department_id = d.id
        and m.role = 'member'
        and m.ended_on is null
      where ($1::uuid is not null and d.id = $1::uuid) or d.slug = $2
      group by d.id
      limit 1
    `,
    [isUuid(idOrSlug) ? idOrSlug : null, idOrSlug],
  );
  return res.rows[0] ? mapDepartment(res.rows[0]) : undefined;
}

export async function listHeadTerms(): Promise<HeadTerm[]> {
  const res = await query<{ department_id: string; person_id: string; year: number }>(`
    select department_id, person_id, year
    from fot_inventory.memberships
    where role = 'head' and year is not null
    order by year desc, department_id asc
  `);
  return res.rows.map((row) => ({
    departmentId: row.department_id,
    personId: row.person_id,
    year: row.year,
  }));
}

export async function headIdOf(departmentId: string, year = deskYear()): Promise<string | null> {
  if (!isUuid(departmentId)) return null;
  const res = await query<{ person_id: string }>(
    `
      select person_id
      from fot_inventory.memberships
      where department_id = $1 and role = 'head' and year = $2
      limit 1
    `,
    [departmentId, year],
  );
  return res.rows[0]?.person_id ?? null;
}

export async function departmentHeadedBy(
  personId: string,
  year = deskYear(),
): Promise<Department | undefined> {
  if (!isUuid(personId)) return undefined;
  const res = await query<{ department_id: string }>(
    `
      select department_id
      from fot_inventory.memberships
      where person_id = $1 and role = 'head' and year = $2
      limit 1
    `,
    [personId, year],
  );
  const deptId = res.rows[0]?.department_id;
  return deptId ? departmentById(deptId) : undefined;
}

export async function canAddMembers(person: Person): Promise<boolean> {
  const department = await departmentHeadedBy(person.id);
  if (!department) return false;
  const currentHeadId = await headIdOf(department.id);
  return mayAddMember(person.office, person.id, currentHeadId);
}

export async function inviteAccount(
  actorId: string,
  input: {
    name: string;
    registrationNumber: string;
    kind: string;
    password: string;
    again: string;
  },
): Promise<{ ok: true; id: string } | { ok: false; reason: string }> {
  return withTransaction(async (client) => {
    const actorRes = await client.query<{ office: string }>(
      "select office from fot_inventory.accounts where person_id = $1",
      [actorId],
    );
    const actorOffice = actorRes.rows[0]?.office ?? null;
    if (!mayInvite(actorOffice, input.kind)) {
      return { ok: false, reason: "accounts are closed" };
    }
    const agreed = passwordsAgree(input.password, input.again);
    if (!agreed.ok) return agreed;

    const existingKeysRes = await client.query<{ reg_key: string }>(`
      select upper(regexp_replace(registration_number, '\\s+', '', 'g')) as reg_key
      from fot_inventory.people
      where registration_number is not null and btrim(registration_number) <> ''
    `);
    const decision = inviteAccountChange({
      kind: input.kind,
      name: input.name,
      registrationNumber: input.registrationNumber,
      existingKeys: existingKeysRes.rows.map((row) => row.reg_key),
    });
    if (!decision.ok) return decision;

    const inserted = await client.query<{ id: string }>(
      `
        insert into fot_inventory.people (display_name, registration_number)
        values ($1, $2)
        returning id
      `,
      [decision.name, decision.registrationNumber],
    );
    const id = inserted.rows[0].id;
    await client.query(
      `
        insert into fot_inventory.accounts (person_id, password_hash, office)
        values ($1, $2, $3)
      `,
      [id, hashPassword(input.password), decision.office],
    );
    await client.query(
      `
        insert into fot_inventory.audit_entries (actor_person_id, entity, entity_id, action, new_value)
        values ($1, 'account', $2, 'invite_account', $3::jsonb)
      `,
      [actorId, id, JSON.stringify({ office: decision.office, registrationNumber: decision.registrationNumber })],
    );
    return { ok: true, id };
  });
}

export async function setAccountPassword(
  actorId: string,
  personId: string,
  password: string,
  again: string,
): Promise<{ ok: true } | { ok: false; reason: string }> {
  if (!isUuid(personId)) return { ok: false, reason: "person is not on the desk" };
  return withTransaction(async (client) => {
    const actorRes = await client.query<{ office: string }>(
      "select office from fot_inventory.accounts where person_id = $1",
      [actorId],
    );
    const actorOffice = asOffice(actorRes.rows[0]?.office);
    if (!actorOffice || !can(actorOffice, "manage_accounts")) {
      return { ok: false, reason: "accounts are closed" };
    }
    const targetRes = await client.query<{ password_hash: string | null }>(
      "select password_hash from fot_inventory.accounts where person_id = $1 for update",
      [personId],
    );
    if (targetRes.rows.length === 0) {
      return { ok: false, reason: "accounts are closed" };
    }
    if (targetRes.rows[0].password_hash) {
      return { ok: false, reason: "password is already set" };
    }
    const agreed = passwordsAgree(password, again);
    if (!agreed.ok) return agreed;

    await client.query(
      "update fot_inventory.accounts set password_hash = $2 where person_id = $1",
      [personId, hashPassword(password)],
    );
    await client.query(
      `
        insert into fot_inventory.audit_entries (actor_person_id, entity, entity_id, action)
        values ($1, 'account', $2, 'set_first_password')
      `,
      [actorId, personId],
    );
    return { ok: true };
  });
}

export async function changeOwnPassword(
  personId: string,
  current: string,
  password: string,
  again: string,
): Promise<{ ok: true } | { ok: false; reason: string }> {
  if (!isUuid(personId)) return { ok: false, reason: "sign-in failed" };
  return withTransaction(async (client) => {
    const res = await client.query<{ password_hash: string | null }>(
      "select password_hash from fot_inventory.accounts where person_id = $1 for update",
      [personId],
    );
    if (res.rows.length === 0) return { ok: false, reason: "sign-in failed" };
    if (!passwordMatches(current, res.rows[0].password_hash)) {
      return { ok: false, reason: "password is wrong" };
    }
    const agreed = passwordsAgree(password, again);
    if (!agreed.ok) return agreed;

    await client.query(
      "update fot_inventory.accounts set password_hash = $2 where person_id = $1",
      [personId, hashPassword(password)],
    );
    await client.query(
      `
        insert into fot_inventory.audit_entries (actor_person_id, entity, entity_id, action)
        values ($1, 'account', $1, 'change_password')
      `,
      [personId],
    );
    return { ok: true };
  });
}

export async function appointDepartmentHead(
  actorId: string,
  departmentId: string,
  personId: string,
  year: number,
): Promise<{ ok: true } | { ok: false; reason: string }> {
  if (!isUuid(departmentId) || !isUuid(personId)) {
    return { ok: false, reason: "person is not on the desk" };
  }
  const currentYear = deskYear();
  return withTransaction(async (client) => {
    const actorRes = await client.query<{ office: string }>(
      "select office from fot_inventory.accounts where person_id = $1",
      [actorId],
    );
    if (!mayAppointHead(actorRes.rows[0]?.office ?? null)) {
      return { ok: false, reason: "accounts are closed" };
    }

    const termsRes = await client.query<{ department_id: string; person_id: string; year: number }>(
      "select department_id, person_id, year from fot_inventory.memberships where role = 'head' and year is not null",
    );
    const deptRes = await client.query<{ id: string; member_ids: string[] | null }>(`
      select
        d.id,
        coalesce(array_agg(m.person_id) filter (where m.id is not null), '{}') as member_ids
      from fot_inventory.departments d
      left join fot_inventory.memberships m
        on m.department_id = d.id and m.role = 'member' and m.ended_on is null
      group by d.id
    `);
    const peopleRes = await client.query<{ id: string; office: string | null }>(`
      select p.id, a.office
      from fot_inventory.people p
      left join fot_inventory.accounts a on a.person_id = p.id
    `);

    const previousHeadId =
      termsRes.rows.find((row) => row.department_id === departmentId && row.year === year)
        ?.person_id ?? null;

    const decision = appointHeadChange({
      terms: termsRes.rows.map((row) => ({
        departmentId: row.department_id,
        personId: row.person_id,
        year: row.year,
      })),
      departments: deptRes.rows.map((row) => ({
        id: row.id,
        memberIds: row.member_ids ?? [],
      })),
      people: peopleRes.rows,
      departmentId,
      personId,
      year,
      currentYear,
    });
    if (!decision.ok) return decision;

    // Replace head row for (departmentId, year)
    await client.query(
      "delete from fot_inventory.memberships where department_id = $1 and role = 'head' and year = $2",
      [departmentId, year],
    );

    if (year === currentYear) {
      // Remove new head from active member rosters and close any prior open head term on same dept
      await client.query(
        "delete from fot_inventory.memberships where person_id = $1 and role = 'member' and ended_on is null",
        [personId],
      );
      await client.query(
        `
          update fot_inventory.memberships
          set ended_on = greatest(started_on, make_date(year, 12, 31))
          where person_id = $1 and department_id = $2 and role = 'head' and ended_on is null and year <> $3
        `,
        [personId, departmentId, year],
      );
      await client.query(
        `
          insert into fot_inventory.memberships (person_id, department_id, role, started_on, ended_on, year)
          values ($1, $2, 'head', current_date, null, $3)
        `,
        [personId, departmentId, year],
      );

      for (const update of decision.offices) {
        if (update.office === null) {
          await client.query("delete from fot_inventory.sessions where person_id = $1", [update.id]);
          await client.query("delete from fot_inventory.accounts where person_id = $1", [update.id]);
        } else {
          await client.query(
            `
              insert into fot_inventory.accounts (person_id, password_hash, office)
              values ($1, null, $2)
              on conflict (person_id) do update set office = excluded.office
            `,
            [update.id, update.office],
          );
        }
      }

      if (previousHeadId && previousHeadId !== personId) {
        const demoted = decision.offices.find(
          (item) => item.id === previousHeadId && item.office === null,
        );
        if (demoted) {
          await client.query(
            `
              insert into fot_inventory.memberships (person_id, department_id, role, started_on, ended_on, year)
              values ($1, $2, 'member', current_date, null, null)
              on conflict do nothing
            `,
            [previousHeadId, departmentId],
          );
        }
      }
    } else {
      await client.query(
        `
          insert into fot_inventory.memberships (person_id, department_id, role, started_on, ended_on, year)
          values ($1, $2, 'head', make_date($3, 1, 1), make_date($3, 12, 31), $3)
        `,
        [personId, departmentId, year],
      );
    }

    await client.query(
      `
        insert into fot_inventory.audit_entries (actor_person_id, entity, entity_id, action, old_value, new_value)
        values ($1, 'membership', $2, 'appoint_head', $3::jsonb, $4::jsonb)
      `,
      [
        actorId,
        departmentId,
        JSON.stringify({ year, personId: previousHeadId }),
        JSON.stringify({ year, personId }),
      ],
    );

    return { ok: true };
  });
}

export async function addDepartmentMember(
  actorId: string,
  departmentId: string,
  input: { name: string; registrationNumber: string },
): Promise<{ ok: true; id: string } | { ok: false; reason: string }> {
  if (!isUuid(departmentId)) return { ok: false, reason: "not your department" };
  const year = deskYear();
  return withTransaction(async (client) => {
    const actorRes = await client.query<{ office: string }>(
      "select office from fot_inventory.accounts where person_id = $1",
      [actorId],
    );
    const headRes = await client.query<{ person_id: string }>(
      `
        select person_id
        from fot_inventory.memberships
        where department_id = $1 and role = 'head' and year = $2
        limit 1
      `,
      [departmentId, year],
    );
    const headId = headRes.rows[0]?.person_id ?? null;
    if (
      !mayAddMember(actorRes.rows[0]?.office ?? null, actorId, headId) ||
      headId !== actorId
    ) {
      return { ok: false, reason: "not your department" };
    }

    const rosterRes = await client.query<{ display_name: string }>(
      `
        select p.display_name
        from fot_inventory.memberships m
        join fot_inventory.people p on p.id = m.person_id
        where m.department_id = $1 and m.role = 'member' and m.ended_on is null
      `,
      [departmentId],
    );
    const existingKeysRes = await client.query<{ reg_key: string }>(`
      select upper(regexp_replace(registration_number, '\\s+', '', 'g')) as reg_key
      from fot_inventory.people
      where registration_number is not null and btrim(registration_number) <> ''
    `);

    const decision = addMemberChange({
      name: input.name,
      registrationNumber: input.registrationNumber,
      rosterNames: rosterRes.rows.map((row) => row.display_name),
      existingKeys: existingKeysRes.rows.map((row) => row.reg_key),
    });
    if (!decision.ok) return decision;

    const inserted = await client.query<{ id: string }>(
      `
        insert into fot_inventory.people (display_name, registration_number)
        values ($1, $2)
        returning id
      `,
      [decision.name, decision.registrationNumber || null],
    );
    const personId = inserted.rows[0].id;
    await client.query(
      `
        insert into fot_inventory.memberships (person_id, department_id, role, started_on, year)
        values ($1, $2, 'member', current_date, null)
      `,
      [personId, departmentId],
    );
    await client.query(
      `
        insert into fot_inventory.audit_entries (actor_person_id, entity, entity_id, action, new_value)
        values ($1, 'membership', $2, 'add_member', $3::jsonb)
      `,
      [actorId, departmentId, JSON.stringify({ personId, name: decision.name })],
    );
    return { ok: true, id: personId };
  });
}

export async function addDepartment(
  actorId: string,
  name: string,
): Promise<{ ok: true; id: string } | { ok: false; reason: string }> {
  return withTransaction(async (client) => {
    const actorRes = await client.query<{ office: string }>(
      "select office from fot_inventory.accounts where person_id = $1",
      [actorId],
    );
    if (!mayAddDepartment(actorRes.rows[0]?.office ?? null)) {
      return { ok: false, reason: "departments are closed" };
    }
    const existingRes = await client.query<{ slug: string; name: string }>(
      "select slug, name from fot_inventory.departments",
    );
    const decision = addDepartmentChange({
      name,
      existingNames: existingRes.rows.map((row) => row.name),
      existingIds: existingRes.rows.map((row) => row.slug),
    });
    if (!decision.ok) return decision;

    const inserted = await client.query<{ id: string }>(
      `
        insert into fot_inventory.departments (name, slug, is_active)
        values ($1, $2, true)
        returning id
      `,
      [decision.name, decision.id],
    );
    const id = inserted.rows[0].id;
    await client.query(
      `
        insert into fot_inventory.audit_entries (actor_person_id, entity, entity_id, action, new_value)
        values ($1, 'department', $2, 'add_department', $3::jsonb)
      `,
      [actorId, id, JSON.stringify({ name: decision.name, slug: decision.id })],
    );
    return { ok: true, id };
  });
}
