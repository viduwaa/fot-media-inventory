export type Availability = 'in_room' | 'out' | 'withheld';

export type Condition = 'good' | 'has_issues';

const STICKER_PREFIX = 'FOT';
const STICKER_WIDTH = 3;
const STICKER_PATTERN = /^FOT(\d+)$/i;

const CONDITIONS: Record<Condition, true> = {
  good: true,
  has_issues: true,
};

export function nextSticker(existingStickers: string[]): string {
  let maxSuffix = 0;

  for (const sticker of existingStickers) {
    const match = STICKER_PATTERN.exec(sticker.trim());
    if (match === null) {
      continue;
    }

    const suffix = Number(match[1]);
    if (suffix > maxSuffix) {
      maxSuffix = suffix;
    }
  }

  const next = maxSuffix + 1;
  return STICKER_PREFIX + String(next).padStart(STICKER_WIDTH, '0');
}

export function canIssue(availability: Availability): boolean {
  return availability === 'in_room';
}

export function applyCondition(current: Condition, next: Condition): Condition {
  if (!CONDITIONS[current] || !CONDITIONS[next]) {
    throw new Error('unknown condition');
  }

  return next;
}

export function assertConditionDoesNotChangeAvailability(
  availability: Availability,
): Availability {
  return availability;
}

export function markIssued(availability: Availability): Availability {
  if (!canIssue(availability)) {
    throw new Error('unit is not in the room');
  }

  return 'out';
}

export function markReturned(condition: Condition): {
  availability: 'in_room';
  condition: Condition;
} {
  return {
    availability: 'in_room',
    condition: applyCondition(condition, condition),
  };
}

export function canChangeCondition(availability: Availability): boolean {
  return availability !== 'out';
}

export function startingAvailability(value: string): 'in_room' | 'withheld' {
  if (value === 'in_room' || value === 'withheld') {
    return value;
  }

  throw new Error('a new unit cannot start out');
}

export function withhold(availability: Availability): Availability {
  if (availability !== 'in_room') {
    throw new Error('unit cannot be withheld');
  }

  return 'withheld';
}

export function release(availability: Availability): Availability {
  if (availability !== 'withheld') {
    throw new Error('unit is not withheld');
  }

  return 'in_room';
}

export function issueNoteForReturn(condition: Condition, note: string): string | null {
  if (condition !== 'has_issues') {
    return null;
  }

  const body = note.trim();
  if (body.length === 0) {
    throw new Error('issue note is required');
  }

  return body;
}
