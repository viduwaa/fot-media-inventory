export function registrationKey(value: string): string {
  return value.replace(/\s+/g, '').toUpperCase();
}

export function inviteAccountChange(input: {
  kind: string;
  name: string;
  registrationNumber: string;
  existingKeys: readonly string[];
}):
  | {
      ok: true;
      name: string;
      registrationNumber: string;
      office: 'technical_officer' | 'board_member';
    }
  | { ok: false; reason: string } {
  const name = input.name.trim();
  if (!name) return { ok: false, reason: 'person name is required' };
  if (input.kind !== 'technical_officer' && input.kind !== 'board_member') {
    return { ok: false, reason: 'account kind is not allowed' };
  }
  const registrationNumber = input.registrationNumber.trim();
  const key = registrationKey(registrationNumber);
  if (!key) return { ok: false, reason: 'registration is required' };
  if (input.existingKeys.some((existing) => existing === key)) {
    return { ok: false, reason: 'registration is already on the desk' };
  }
  return { ok: true, name, registrationNumber, office: input.kind };
}

export function addMemberChange(input: {
  name: string;
  registrationNumber: string;
  rosterNames: readonly string[];
  existingKeys: readonly string[];
}):
  | { ok: true; name: string; registrationNumber: string }
  | { ok: false; reason: string } {
  const name = input.name.trim();
  if (!name) return { ok: false, reason: 'person name is required' };
  if (input.rosterNames.some((rosterName) => rosterName.toLowerCase() === name.toLowerCase())) {
    return { ok: false, reason: 'already on the roster' };
  }
  const registrationNumber = input.registrationNumber.trim();
  const key = registrationKey(registrationNumber);
  if (key && input.existingKeys.some((existing) => existing === key)) {
    return { ok: false, reason: 'registration is already on the desk' };
  }
  return { ok: true, name, registrationNumber };
}

export function mayHoldHeadOffice(office: string | null): boolean {
  return office !== 'president' && office !== 'vice_president' && office !== 'board_member';
}

export function appointHeadChange(input: {
  terms: readonly { departmentId: string; personId: string; year: number }[];
  departments: readonly { id: string; memberIds: readonly string[] }[];
  people: readonly { id: string; office: string | null }[];
  departmentId: string;
  personId: string;
  year: number;
  currentYear: number;
}):
  | { ok: false; reason: string }
  | {
      ok: true;
      terms: { departmentId: string; personId: string; year: number }[];
      offices: { id: string; office: string | null }[];
      departments: { id: string; memberIds: string[] }[];
    } {
  if (!Number.isInteger(input.year) || input.year < 2000 || input.year > 2100) {
    return { ok: false, reason: 'year is required' };
  }
  const department = input.departments.find((item) => item.id === input.departmentId);
  const person = input.people.find((item) => item.id === input.personId);
  if (!department || !person) return { ok: false, reason: 'person is not on the desk' };
  if (!mayHoldHeadOffice(person.office)) {
    return { ok: false, reason: 'that office cannot also be head' };
  }

  const sameYear = input.terms.find(
    (term) => term.year === input.year && term.personId === person.id,
  );
  if (sameYear && sameYear.departmentId !== department.id) {
    return { ok: false, reason: 'already heads a department' };
  }

  const terms = input.terms
    .filter((term) => !(term.departmentId === department.id && term.year === input.year))
    .map((term) => ({ ...term }));
  terms.push({ departmentId: department.id, personId: person.id, year: input.year });

  const departments = input.departments.map((item) => ({
    id: item.id,
    memberIds: [...item.memberIds],
  }));
  const offices: { id: string; office: string | null }[] = [];

  if (input.year === input.currentYear) {
    const previousId = input.terms.find(
      (term) => term.departmentId === department.id && term.year === input.year,
    )?.personId;
    for (const item of departments) {
      item.memberIds = item.memberIds.filter((id) => id !== person.id);
    }
    if (previousId && previousId !== person.id) {
      const previous = input.people.find((item) => item.id === previousId);
      const stillCurrent = terms.some(
        (term) => term.personId === previousId && term.year === input.currentYear,
      );
      if (previous?.office === 'department_head' && !stillCurrent) {
        offices.push({ id: previous.id, office: null });
        const target = departments.find((item) => item.id === department.id);
        if (target && !target.memberIds.includes(previous.id)) target.memberIds.push(previous.id);
      }
    }
    offices.push({
      id: person.id,
      office: person.office === 'technical_officer' ? 'technical_officer' : 'department_head',
    });
  }

  return { ok: true, terms, offices, departments };
}

export function departmentKey(value: string): string {
  return value.trim().replace(/\s+/g, ' ').toLowerCase();
}

export function departmentSlug(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function addDepartmentChange(input: {
  name: string;
  existingNames: readonly string[];
  existingIds: readonly string[];
}):
  | { ok: true; id: string; name: string }
  | { ok: false; reason: string } {
  const name = input.name.trim().replace(/\s+/g, ' ');
  if (!name) return { ok: false, reason: 'department name is required' };
  const key = departmentKey(name);
  if (input.existingNames.some((existing) => departmentKey(existing) === key)) {
    return { ok: false, reason: 'department is already on the desk' };
  }
  const base = departmentSlug(name) || 'department';
  let id = base;
  let suffix = 2;
  while (input.existingIds.includes(id)) {
    id = `${base}-${suffix}`;
    suffix += 1;
  }
  return { ok: true, id, name };
}
