import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  addDepartmentChange,
  addMemberChange,
  appointHeadChange,
  departmentKey,
  departmentSlug,
  inviteAccountChange,
  registrationKey,
} from '../modules/identity/accounts.ts';

const departments = [
  { id: 'photography', headId: 'pasindu', memberIds: ['anuja', 'maleesha'] },
  { id: 'videography', headId: null, memberIds: ['kavindi'] },
  { id: 'sound', headId: 'ravindu', memberIds: [] as string[] },
];

const people = [
  { id: 'pasindu', office: 'department_head' },
  { id: 'ravindu', office: 'department_head' },
  { id: 'hirusha', office: 'technical_officer' },
  { id: 'kavindi', office: null },
  { id: 'anuja', office: null },
  { id: 'president', office: 'president' },
  { id: 'board', office: 'board_member' },
];

test('registrationKey', () => {
  assert.equal(registrationKey(' itt/2022/098 '), 'ITT/2022/098');
});

test('inviteAccountChange', () => {
  const keys = ['ITT/2022/098'];
  assert.deepEqual(
    inviteAccountChange({
      kind: 'board_member',
      name: ' Senuri ',
      registrationNumber: 'ITT/2024/010',
      existingKeys: keys,
    }),
    {
      ok: true,
      name: 'Senuri',
      registrationNumber: 'ITT/2024/010',
      office: 'board_member',
    },
  );
  assert.deepEqual(keys, ['ITT/2022/098']);
  assert.deepEqual(
    inviteAccountChange({
      kind: 'technical_officer',
      name: 'Senuri',
      registrationNumber: 'itt/2022/098',
      existingKeys: keys,
    }),
    { ok: false, reason: 'registration is already on the desk' },
  );
  assert.equal(
    inviteAccountChange({
      kind: 'department_head',
      name: 'Senuri',
      registrationNumber: 'ITT/2024/011',
      existingKeys: keys,
    }).ok,
    false,
  );
  assert.equal(
    inviteAccountChange({
      kind: 'board_member',
      name: ' ',
      registrationNumber: 'ITT/2024/011',
      existingKeys: keys,
    }).ok,
    false,
  );
});

test('addMemberChange', () => {
  assert.deepEqual(
    addMemberChange({
      name: ' Nethmi ',
      registrationNumber: '',
      rosterNames: ['Anuja Lakshan'],
      existingKeys: ['ITT/2022/098'],
    }),
    { ok: true, name: 'Nethmi', registrationNumber: '' },
  );
  assert.equal(
    addMemberChange({
      name: 'anuja lakshan',
      registrationNumber: '',
      rosterNames: ['Anuja Lakshan'],
      existingKeys: [],
    }).ok,
    false,
  );
});

const terms = [
  { departmentId: 'photography', personId: 'pasindu', year: 2026 },
  { departmentId: 'sound', personId: 'ravindu', year: 2026 },
];

test('appointHeadChange', () => {
  const appointed = appointHeadChange({
    terms,
    departments,
    people,
    departmentId: 'videography',
    personId: 'kavindi',
    year: 2026,
    currentYear: 2026,
  });
  assert.equal(appointed.ok, true);
  if (!appointed.ok) return;
  assert.deepEqual(appointed.offices, [{ id: 'kavindi', office: 'department_head' }]);
  assert.equal(
    appointed.terms.find((term) => term.departmentId === 'videography' && term.year === 2026)
      ?.personId,
    'kavindi',
  );
  assert.deepEqual(
    appointed.departments.find((item) => item.id === 'videography')?.memberIds,
    [],
  );
  assert.deepEqual(departments[1].memberIds, ['kavindi']);
  assert.equal(terms.length, 2);

  const replaced = appointHeadChange({
    terms,
    departments,
    people,
    departmentId: 'photography',
    personId: 'anuja',
    year: 2026,
    currentYear: 2026,
  });
  assert.equal(replaced.ok, true);
  if (!replaced.ok) return;
  assert.deepEqual(replaced.offices, [
    { id: 'pasindu', office: null },
    { id: 'anuja', office: 'department_head' },
  ]);
  assert.deepEqual(
    replaced.departments.find((item) => item.id === 'photography')?.memberIds,
    ['maleesha', 'pasindu'],
  );

  const later = appointHeadChange({
    terms,
    departments,
    people,
    departmentId: 'photography',
    personId: 'anuja',
    year: 2027,
    currentYear: 2026,
  });
  assert.equal(later.ok, true);
  if (!later.ok) return;
  assert.deepEqual(later.offices, []);
  assert.equal(
    later.terms.find((term) => term.year === 2026 && term.departmentId === 'photography')
      ?.personId,
    'pasindu',
  );
  assert.equal(
    later.terms.find((term) => term.year === 2027 && term.departmentId === 'photography')
      ?.personId,
    'anuja',
  );
  assert.deepEqual(
    later.departments.find((item) => item.id === 'photography')?.memberIds,
    ['anuja', 'maleesha'],
  );

  const officer = appointHeadChange({
    terms,
    departments,
    people,
    departmentId: 'videography',
    personId: 'hirusha',
    year: 2026,
    currentYear: 2026,
  });
  assert.equal(officer.ok, true);
  if (!officer.ok) return;
  assert.deepEqual(officer.offices, [{ id: 'hirusha', office: 'technical_officer' }]);

  assert.deepEqual(
    appointHeadChange({
      terms,
      departments,
      people,
      departmentId: 'photography',
      personId: 'ravindu',
      year: 2026,
      currentYear: 2026,
    }),
    { ok: false, reason: 'already heads a department' },
  );
  assert.equal(
    appointHeadChange({
      terms,
      departments,
      people,
      departmentId: 'videography',
      personId: 'kavindi',
      year: 1999,
      currentYear: 2026,
    }).ok,
    false,
  );
});

test('departmentKey and departmentSlug', () => {
  assert.equal(departmentKey('  Live   Streaming '), 'live streaming');
  assert.equal(departmentSlug(' Graphic Designing! '), 'graphic-designing');
  assert.equal(departmentSlug('---'), '');
});

test('addDepartmentChange', () => {
  const existingNames = ['Photography', 'Live Streaming'];
  const existingIds = ['photography', 'live-streaming'];

  assert.deepEqual(
    addDepartmentChange({
      name: '  Drone   Operations ',
      existingNames,
      existingIds,
    }),
    { ok: true, id: 'drone-operations', name: 'Drone Operations' },
  );
  assert.deepEqual(existingNames, ['Photography', 'Live Streaming']);
  assert.deepEqual(existingIds, ['photography', 'live-streaming']);

  assert.deepEqual(
    addDepartmentChange({
      name: '   ',
      existingNames,
      existingIds,
    }),
    { ok: false, reason: 'department name is required' },
  );

  assert.deepEqual(
    addDepartmentChange({
      name: 'live   streaming',
      existingNames,
      existingIds,
    }),
    { ok: false, reason: 'department is already on the desk' },
  );

  assert.deepEqual(
    addDepartmentChange({
      name: 'Live-Streaming',
      existingNames,
      existingIds,
    }),
    { ok: true, id: 'live-streaming-2', name: 'Live-Streaming' },
  );
});
