import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  applyCondition,
  assertConditionDoesNotChangeAvailability,
  canIssue,
  canChangeCondition,
  issueNoteForReturn,
  markIssued,
  markReturned,
  nextSticker,
  release,
  startingAvailability,
  withhold,
} from '../modules/inventory/rules.ts';

test('nextSticker', () => {
  assert.equal(nextSticker([]), 'FOT001');
  assert.equal(nextSticker(['note', 'loose cable']), 'FOT001');
  assert.equal(nextSticker(['FOT001']), 'FOT002');
  assert.equal(nextSticker(['FOT007', 'FOT003']), 'FOT008');
  assert.equal(nextSticker(['FOT010', 'FOT002']), 'FOT011');
  assert.equal(nextSticker(['fot012']), 'FOT013');
  assert.equal(nextSticker(['FOT099']), 'FOT100');
});

test('canIssue', () => {
  assert.equal(canIssue('in_room'), true);
  assert.equal(canIssue('out'), false);
  assert.equal(canIssue('withheld'), false);
});

test('applyCondition', () => {
  assert.equal(applyCondition('good', 'has_issues'), 'has_issues');
  assert.equal(applyCondition('has_issues', 'good'), 'good');
  assert.equal(applyCondition('good', 'good'), 'good');
  assert.equal(applyCondition('has_issues', 'has_issues'), 'has_issues');
});

test('markIssued', () => {
  assert.equal(markIssued('in_room'), 'out');
  assert.throws(() => markIssued('out'), { message: 'unit is not in the room' });
  assert.throws(() => markIssued('withheld'), { message: 'unit is not in the room' });
});

test('markReturned', () => {
  assert.deepEqual(markReturned('good'), { availability: 'in_room', condition: 'good' });
  assert.deepEqual(markReturned('has_issues'), {
    availability: 'in_room',
    condition: 'has_issues',
  });
  assert.throws(() => markReturned('lost' as 'good'), { message: 'unknown condition' });
});

test('canChangeCondition', () => {
  assert.equal(canChangeCondition('in_room'), true);
  assert.equal(canChangeCondition('withheld'), true);
  assert.equal(canChangeCondition('out'), false);
});

test('startingAvailability', () => {
  assert.equal(startingAvailability('in_room'), 'in_room');
  assert.equal(startingAvailability('withheld'), 'withheld');
  assert.throws(() => startingAvailability('out'), {
    message: 'a new unit cannot start out',
  });
});

test('withhold and release', () => {
  assert.equal(withhold('in_room'), 'withheld');
  assert.throws(() => withhold('out'), { message: 'unit cannot be withheld' });
  assert.throws(() => withhold('withheld'), { message: 'unit cannot be withheld' });
  assert.equal(release('withheld'), 'in_room');
  assert.throws(() => release('in_room'), { message: 'unit is not withheld' });
  assert.throws(() => release('out'), { message: 'unit is not withheld' });
});

test('issueNoteForReturn', () => {
  assert.equal(issueNoteForReturn('good', 'scratch'), null);
  assert.equal(issueNoteForReturn('good', '  '), null);
  assert.equal(issueNoteForReturn('has_issues', '  Focus ring sticks.  '), 'Focus ring sticks.');
  assert.throws(() => issueNoteForReturn('has_issues', '   '), {
    message: 'issue note is required',
  });
});

test('assertConditionDoesNotChangeAvailability', () => {
  assert.equal(assertConditionDoesNotChangeAvailability('in_room'), 'in_room');
  assert.equal(assertConditionDoesNotChangeAvailability('out'), 'out');
  assert.equal(assertConditionDoesNotChangeAvailability('withheld'), 'withheld');
});
