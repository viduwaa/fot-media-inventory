import { can } from '../identity/permissions.ts';
import { canIssue, type Availability } from '../inventory/rules.ts';

export type IssuanceStatus = 'issued' | 'partially_returned' | 'returned';

export type RuleDecision = { ok: true } | { ok: false; reason: string };

export function deriveIssuanceStatus(
  lines: { returned: boolean }[],
): IssuanceStatus {
  if (lines.length === 0) {
    throw new Error('empty lines');
  }

  let returnedCount = 0;
  for (const line of lines) {
    if (line.returned) {
      returnedCount += 1;
    }
  }

  if (returnedCount === 0) {
    return 'issued';
  }

  if (returnedCount === lines.length) {
    return 'returned';
  }

  return 'partially_returned';
}

export function canReceive(
  _issuerPersonId: string,
  _receiverPersonId: string,
  receiverOffice: string,
): RuleDecision {
  if (!can(receiverOffice, 'receive')) {
    return { ok: false, reason: 'receiver office must be technical_officer' };
  }
  return { ok: true };
}

export function canConfirmIssue(input: {
  office: string;
  hasCurrentHead: boolean;
  units: { availability: Availability }[];
}): RuleDecision {
  if (!can(input.office, 'issue')) {
    return { ok: false, reason: 'office cannot issue' };
  }

  if (!input.hasCurrentHead) {
    return { ok: false, reason: 'hasCurrentHead must be true' };
  }

  return canIssueSelection(input.units);
}

export function canIssueSelection(units: { availability: Availability }[]): RuleDecision {
  if (units.length === 0) {
    return { ok: false, reason: 'at least one unit is required' };
  }

  for (const unit of units) {
    if (!canIssue(unit.availability)) {
      return { ok: false, reason: 'every unit availability must be in_room' };
    }
  }

  return { ok: true };
}

export function addAttendanceName(
  attendance: readonly string[],
  rosterName: string,
): { ok: true; attendance: string[] } | { ok: false; reason: string } {
  const name = rosterName.trim();
  if (!name) return { ok: false, reason: 'not on the roster' };
  if (attendance.includes(name)) return { ok: false, reason: 'already attending' };
  return { ok: true, attendance: [...attendance, name] };
}

export function eventClock(value: string): string {
  const trimmed = value.trim();
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(trimmed)) {
    throw new Error('event time is required');
  }
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    throw new Error('event time is required');
  }
  return parsed.toISOString();
}

export function outstandingLines<T extends { returned: boolean }>(
  slips: readonly { id: string; lines: readonly T[] }[],
): { slipId: string; line: T }[] {
  const open: { slipId: string; line: T }[] = [];
  for (const slip of slips) {
    for (const line of slip.lines) {
      if (!line.returned) open.push({ slipId: slip.id, line });
    }
  }
  return open;
}

export function memberSlips<
  T extends { attendance: readonly string[]; accountable: string },
>(slips: readonly T[], name: string): { attended: T[]; accountable: T[] } {
  const trimmed = name.trim();
  return {
    attended: slips.filter((slip) => slip.attendance.includes(trimmed)),
    accountable: slips.filter((slip) => slip.accountable === trimmed),
  };
}
