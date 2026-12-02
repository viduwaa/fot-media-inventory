import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  addAttendanceName,
  canConfirmIssue,
  eventClock,
  memberSlips,
  outstandingLines,
  canReceive,
  deriveIssuanceStatus,
} from '../modules/lending/rules.ts';

test('deriveIssuanceStatus', () => {
  assert.equal(deriveIssuanceStatus([{ returned: false }]), 'issued');
  assert.equal(
    deriveIssuanceStatus([{ returned: false }, { returned: false }]),
    'issued',
  );
  assert.equal(
    deriveIssuanceStatus([{ returned: true }, { returned: false }]),
    'partially_returned',
  );
  assert.equal(
    deriveIssuanceStatus([{ returned: false }, { returned: true }, { returned: true }]),
    'partially_returned',
  );
  assert.equal(deriveIssuanceStatus([{ returned: true }]), 'returned');
  assert.equal(
    deriveIssuanceStatus([{ returned: true }, { returned: true }]),
    'returned',
  );
  assert.throws(() => deriveIssuanceStatus([]), { message: 'empty lines' });
});

test('addAttendanceName', () => {
  const current = ['Anuja Lakshan'];
  assert.deepEqual(addAttendanceName(current, 'Maleesha Praboth'), {
    ok: true,
    attendance: ['Anuja Lakshan', 'Maleesha Praboth'],
  });
  assert.deepEqual(current, ['Anuja Lakshan']);
  assert.deepEqual(addAttendanceName(current, 'Anuja Lakshan'), {
    ok: false,
    reason: 'already attending',
  });
  assert.deepEqual(addAttendanceName(current, '  '), {
    ok: false,
    reason: 'not on the roster',
  });
});

test('eventClock', () => {
  const parsed = new Date(eventClock('2026-11-28T09:00'));
  assert.equal(parsed.getFullYear(), 2026);
  assert.equal(parsed.getMonth(), 10);
  assert.equal(parsed.getDate(), 28);
  assert.equal(parsed.getHours(), 9);
  assert.equal(parsed.getMinutes(), 0);
  assert.throws(() => eventClock(''), { message: 'event time is required' });
  assert.throws(() => eventClock('tomorrow morning'), {
    message: 'event time is required',
  });
});

test('outstandingLines', () => {
  const slips = [
    {
      id: '558',
      lines: [
        { sticker: 'FOT001', returned: true },
        { sticker: 'FOT023', returned: false },
      ],
    },
    {
      id: '559',
      lines: [{ sticker: 'FOT039', returned: true }],
    },
  ];
  assert.deepEqual(outstandingLines(slips), [
    { slipId: '558', line: { sticker: 'FOT023', returned: false } },
  ]);
  assert.deepEqual(outstandingLines([]), []);
});

test('memberSlips', () => {
  const slips = [
    {
      id: '558',
      attendance: ['Anuja Lakshan'],
      accountable: 'Pasindu',
    },
    {
      id: '559',
      attendance: ['Maleesha Praboth'],
      accountable: 'Pasindu',
    },
  ];
  assert.deepEqual(memberSlips(slips, 'Anuja Lakshan'), {
    attended: [slips[0]],
    accountable: [],
  });
  assert.deepEqual(memberSlips(slips, 'Pasindu'), {
    attended: [],
    accountable: slips,
  });
  assert.equal(slips[0].attendance.length, 1);
});

test('canReceive', () => {
  assert.deepEqual(canReceive('person-issuer', 'person-receiver', 'technical_officer'), {
    ok: true,
  });
  assert.deepEqual(canReceive('person-issuer', 'person-issuer', 'technical_officer'), {
    ok: false,
    reason: 'receiver must differ from issuer',
  });
  assert.deepEqual(canReceive('person-issuer', 'person-receiver', 'president'), {
    ok: false,
    reason: 'receiver office must be technical_officer',
  });
  assert.deepEqual(canReceive('person-president', 'person-receiver', 'technical_officer'), {
    ok: true,
  });
  assert.deepEqual(canReceive('person-president', 'person-president', 'president'), {
    ok: false,
    reason: 'receiver office must be technical_officer',
  });
  assert.deepEqual(canReceive('person-issuer', 'person-issuer', 'board_member'), {
    ok: false,
    reason: 'receiver office must be technical_officer',
  });
});

test('canConfirmIssue', () => {
  assert.deepEqual(
    canConfirmIssue({
      office: 'technical_officer',
      hasCurrentHead: true,
      units: [{ availability: 'in_room' }, { availability: 'in_room' }],
    }),
    { ok: true },
  );
  assert.deepEqual(
    canConfirmIssue({
      office: 'president',
      hasCurrentHead: true,
      units: [{ availability: 'in_room' }],
    }),
    { ok: true },
  );
  assert.deepEqual(
    canConfirmIssue({
      office: 'department_head',
      hasCurrentHead: true,
      units: [{ availability: 'in_room' }],
    }),
    { ok: false, reason: 'office cannot issue' },
  );
  assert.deepEqual(
    canConfirmIssue({
      office: 'technical_officer',
      hasCurrentHead: false,
      units: [{ availability: 'in_room' }],
    }),
    { ok: false, reason: 'hasCurrentHead must be true' },
  );
  assert.deepEqual(
    canConfirmIssue({
      office: 'technical_officer',
      hasCurrentHead: true,
      units: [],
    }),
    { ok: false, reason: 'at least one unit is required' },
  );
  assert.deepEqual(
    canConfirmIssue({
      office: 'technical_officer',
      hasCurrentHead: true,
      units: [{ availability: 'in_room' }, { availability: 'out' }],
    }),
    { ok: false, reason: 'every unit availability must be in_room' },
  );
  assert.deepEqual(
    canConfirmIssue({
      office: 'technical_officer',
      hasCurrentHead: true,
      units: [{ availability: 'withheld' }],
    }),
    { ok: false, reason: 'every unit availability must be in_room' },
  );
});
