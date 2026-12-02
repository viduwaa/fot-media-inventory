import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  calendarYear,
  hashPassword,
  passwordMatches,
  passwordsAgree,
} from '../modules/identity/passwords.ts';

test('calendarYear', () => {
  assert.equal(calendarYear(new Date('2026-12-01T18:00:00+05:30')), 2026);
  assert.equal(calendarYear(new Date('2026-01-01T00:30:00+05:30')), 2026);
});

test('passwordsAgree', () => {
  assert.deepEqual(passwordsAgree('fotmedia1', 'fotmedia1'), { ok: true });
  assert.equal(passwordsAgree('short', 'short').ok, false);
  assert.equal(passwordsAgree('fotmedia1', 'fotmedia2').ok, false);
});

test('hashPassword', () => {
  const stored = hashPassword('fotmedia1');
  assert.equal(passwordMatches('fotmedia1', stored), true);
  assert.equal(passwordMatches('fotmedia2', stored), false);
  assert.equal(passwordMatches('fotmedia1', null), false);
  assert.equal(stored.includes('fotmedia1'), false);
});
