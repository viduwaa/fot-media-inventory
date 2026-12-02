import {
  applyCondition,
  assertConditionDoesNotChangeAvailability,
  canChangeCondition,
  canIssue,
  issueNoteForReturn,
  markIssued,
  markReturned,
  nextSticker,
  release,
  startingAvailability,
  withhold,
} from "../inventory/rules.ts";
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
  mayCorrectAttendance,
  mayInvite,
} from "../identity/permissions.ts";
import {
  addAttendanceName,
  canConfirmIssue,
  canReceive,
  eventClock,
} from "../lending/rules.ts";

export type Office =
  | "technical_officer"
  | "president"
  | "vice_president"
  | "department_head"
  | "board_member";

export type Person = {
  id: string;
  name: string;
  office: Office | null;
  registrationNumber: string;
  passwordHash: string | null;
};

export type Unit = {
  sticker: string;
  name: string;
  category: string;
  availability: "in_room" | "out" | "withheld";
  condition: "good" | "has_issues";
  manufacturerSerial: string | null;
};

export type SlipLine = {
  sticker: string;
  returned: boolean;
  conditionAtIssue: "good" | "has_issues";
  conditionAtReturn: "good" | "has_issues" | null;
  returnNote: string | null;
  receivedById: string | null;
  returnedAt: string | null;
};

export type Slip = {
  id: string;
  department: string;
  accountable: string;
  issuerId: string;
  event: string | null;
  attendance: string[];
  issuedAt: string;
  lines: SlipLine[];
};

export type Department = {
  id: string;
  name: string;
  memberIds: string[];
};

export type HeadTerm = {
  departmentId: string;
  personId: string;
  year: number;
};

export type DeskEvent = {
  id: string;
  name: string;
  startsAt: string;
};

export type IssueDraft = {
  departmentId: string;
  eventMode: "unset" | "none" | "existing" | "new";
  eventId: string;
  newEventName: string;
  newEventStarts: string;
  attendanceIds: string[];
  units: { sticker: string; condition: "good" | "has_issues" }[];
};

export type ReturnMark = {
  sticker: string;
  condition: "good" | "has_issues";
  note: string;
};

export type UnitNote = {
  sticker: string;
  body: string;
  slipId: string | null;
  kind?: "note" | "repair" | "issue";
};

const seedPeople: Person[] = [
  {
    id: "hirusha",
    name: "Hirusha Chinthaka",
    office: "technical_officer",
    registrationNumber: "ITT/2022/098",
    passwordHash: null,
  },
  {
    id: "namidu",
    name: "Namidu Wijethunga",
    office: "technical_officer",
    registrationNumber: "ITT/2023/041",
    passwordHash: null,
  },
  {
    id: "isuru",
    name: "Isuru Madushan",
    office: "technical_officer",
    registrationNumber: "ENT/2023/016",
    passwordHash: null,
  },
  {
    id: "pasindu",
    name: "Pasindu",
    office: "department_head",
    registrationNumber: "ITT/2022/026",
    passwordHash: null,
  },
  {
    id: "president",
    name: "President",
    office: "president",
    registrationNumber: "PRES/001",
    passwordHash: null,
  },
  {
    id: "ravindu",
    name: "Ravindu",
    office: "department_head",
    registrationNumber: "ITT/2022/110",
    passwordHash: null,
  },
  {
    id: "anuja",
    name: "Anuja Lakshan",
    office: null,
    registrationNumber: "ITT/2023/014",
    passwordHash: null,
  },
  {
    id: "maleesha",
    name: "Maleesha Praboth",
    office: null,
    registrationNumber: "ITT/2023/027",
    passwordHash: null,
  },
  {
    id: "kavindi",
    name: "Kavindi",
    office: null,
    registrationNumber: "ITT/2024/003",
    passwordHash: null,
  },
];

const seedDepartments: Department[] = [
  {
    id: "photography",
    name: "Photography",
    memberIds: ["anuja", "maleesha"],
  },
  {
    id: "videography",
    name: "Videography",
    memberIds: ["kavindi"],
  },
  {
    id: "announcing",
    name: "Announcing",
    memberIds: [],
  },
  {
    id: "live-streaming",
    name: "Live Streaming",
    memberIds: [],
  },
  {
    id: "graphic-designing",
    name: "Graphic Designing",
    memberIds: [],
  },
];

type DeskMemory = {
  events?: DeskEvent[];
  units?: Unit[];
  unitNotes?: UnitNote[];
  slips?: Slip[];
  people?: Person[];
  departments?: Department[];
  headTerms?: HeadTerm[];
};

const desk = ((globalThis as typeof globalThis & { __fotDesk?: DeskMemory }).__fotDesk ??=
  {});

export const people: Person[] = (desk.people ??= seedPeople);
for (const seeded of seedPeople) {
  const person = people.find((item) => item.id === seeded.id);
  if (person && !person.registrationNumber && seeded.registrationNumber) {
    person.registrationNumber = seeded.registrationNumber;
  }
}
export const departments: Department[] = (desk.departments ??= seedDepartments);
export const headTerms: HeadTerm[] = (desk.headTerms ??= [
  { departmentId: "photography", personId: "pasindu", year: 2026 },
  { departmentId: "live-streaming", personId: "ravindu", year: 2026 },
]);

export function deskYear(now = new Date()): number {
  return calendarYear(now);
}

const STARTER_PASSWORD_IDS = new Set([
  "hirusha",
  "namidu",
  "isuru",
  "pasindu",
  "president",
  "ravindu",
  "kavindi",
]);

for (const department of departments) {
  const legacyHead = (department as Department & { headId?: string | null }).headId;
  if (
    legacyHead &&
    !headTerms.some(
      (term) => term.departmentId === department.id && term.year === deskYear(),
    )
  ) {
    headTerms.push({
      departmentId: department.id,
      personId: legacyHead,
      year: deskYear(),
    });
  }
}

for (const person of people) {
  if (person.passwordHash === undefined) person.passwordHash = null;
  if (person.office && STARTER_PASSWORD_IDS.has(person.id) && !person.passwordHash) {
    person.passwordHash = hashPassword("fotmedia");
  }
}

const BATCH_START = "2026-11-28T03:30:00.000Z";
const SLIP_558_ISSUED = "2026-11-28T03:10:00.000Z";

export const events: DeskEvent[] = (desk.events ??= [
  { id: "batch", name: "Batch photo day", startsAt: BATCH_START },
]);

export const units: Unit[] = (desk.units ??= [
  {
    sticker: "FOT001",
    name: "Sony camera 01",
    category: "Photography",
    availability: "out",
    condition: "good",
    manufacturerSerial: null,
  },
  {
    sticker: "FOT008",
    name: "24-70 mm Lens",
    category: "Photography",
    availability: "in_room",
    condition: "has_issues",
    manufacturerSerial: null,
  },
  {
    sticker: "FOT023",
    name: "SD card 01",
    category: "Storages",
    availability: "out",
    condition: "good",
    manufacturerSerial: null,
  },
  {
    sticker: "FOT039",
    name: "Photography Tripod 01",
    category: "Photography",
    availability: "in_room",
    condition: "good",
    manufacturerSerial: null,
  },
  {
    sticker: "FOT054",
    name: "Drone Mavic 3 Pro",
    category: "Drones & Accessories",
    availability: "withheld",
    condition: "has_issues",
    manufacturerSerial: null,
  },
]);

export const unitNotes: UnitNote[] = (desk.unitNotes ??= [
  { sticker: "FOT054", body: "Out for repair.", slipId: null, kind: "repair" },
]);

export const slips: Slip[] = (desk.slips ??= [
  {
    id: "558",
    department: "Photography",
    accountable: "Pasindu",
    issuerId: "hirusha",
    event: "Batch photo day",
    attendance: ["Anuja Lakshan", "Maleesha Praboth"],
    issuedAt: SLIP_558_ISSUED,
    lines: [
      {
        sticker: "FOT001",
        returned: false,
        conditionAtIssue: "good",
        conditionAtReturn: null,
        returnNote: null,
        receivedById: null,
        returnedAt: null,
      },
      {
        sticker: "FOT023",
        returned: false,
        conditionAtIssue: "good",
        conditionAtReturn: null,
        returnNote: null,
        receivedById: null,
        returnedAt: null,
      },
    ],
  },
]);

for (const event of events) {
  if (!event.startsAt) {
    event.startsAt = event.id === "batch" ? BATCH_START : new Date().toISOString();
  }
}

for (const slip of slips) {
  if (!slip.issuedAt) {
    slip.issuedAt = slip.id === "558" ? SLIP_558_ISSUED : new Date().toISOString();
  }
  for (const line of slip.lines) {
    if (line.returnedAt === undefined) line.returnedAt = null;
  }
}

export function personById(id: string): Person | undefined {
  return people.find((person) => person.id === id);
}

export function eventById(id: string): DeskEvent | undefined {
  return events.find((event) => event.id === id);
}

export function slipsForEvent(name: string): Slip[] {
  return slips.filter((slip) => slip.event === name);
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

export function canCheckSlip(personId: string, slip: Slip): boolean {
  const person = personById(personId);
  if (!person?.office) return false;
  return canReceive(slip.issuerId, person.id, person.office).ok;
}

export function departmentById(id: string): Department | undefined {
  return departments.find((department) => department.id === id);
}

export function headIdOf(departmentId: string, year = deskYear()): string | null {
  return (
    headTerms.find((term) => term.departmentId === departmentId && term.year === year)
      ?.personId ?? null
  );
}

export function headsIn(departmentId: string): HeadTerm[] {
  return headTerms
    .filter((term) => term.departmentId === departmentId)
    .sort((a, b) => b.year - a.year);
}

export function departmentHeadedBy(personId: string, year = deskYear()): Department | undefined {
  const term = headTerms.find((item) => item.personId === personId && item.year === year);
  return term ? departmentById(term.departmentId) : undefined;
}

export function canAddMembers(person: Person): boolean {
  const department = departmentHeadedBy(person.id);
  if (!department) return false;
  return mayAddMember(person.office, person.id, headIdOf(department.id));
}

export function accountByLogin(login: string): Person | undefined {
  const trimmed = login.trim();
  if (!trimmed) return undefined;
  const key = registrationKey(trimmed);
  const byRegistration = key
    ? people.find(
        (person) => person.office && registrationKey(person.registrationNumber) === key,
      )
    : undefined;
  if (byRegistration) return byRegistration;
  const byName = people.filter(
    (person) => person.office && person.name.toLowerCase() === trimmed.toLowerCase(),
  );
  return byName.length === 1 ? byName[0] : undefined;
}

function registrationKeys(): string[] {
  return people.flatMap((person) => {
    const key = registrationKey(person.registrationNumber);
    return key ? [key] : [];
  });
}

function nextPersonId(): string {
  let n = people.length + 1;
  while (people.some((person) => person.id === `person-${n}`)) n += 1;
  return `person-${n}`;
}

function asOffice(value: string | null): Office | null {
  if (
    value === "technical_officer" ||
    value === "president" ||
    value === "vice_president" ||
    value === "department_head" ||
    value === "board_member"
  ) {
    return value;
  }
  return null;
}

export function inviteAccount(
  actorId: string,
  input: {
    name: string;
    registrationNumber: string;
    kind: string;
    password: string;
    again: string;
  },
): { ok: true; id: string } | { ok: false; reason: string } {
  const actor = personById(actorId);
  if (!mayInvite(actor?.office ?? null, input.kind)) {
    return { ok: false, reason: "accounts are closed" };
  }
  const agreed = passwordsAgree(input.password, input.again);
  if (!agreed.ok) return agreed;
  const decision = inviteAccountChange({
    kind: input.kind,
    name: input.name,
    registrationNumber: input.registrationNumber,
    existingKeys: registrationKeys(),
  });
  if (!decision.ok) return decision;
  const id = nextPersonId();
  people.push({
    id,
    name: decision.name,
    office: decision.office,
    registrationNumber: decision.registrationNumber,
    passwordHash: hashPassword(input.password),
  });
  return { ok: true, id };
}

export function setAccountPassword(
  actorId: string,
  personId: string,
  password: string,
  again: string,
): { ok: true } | { ok: false; reason: string } {
  const actor = personById(actorId);
  const person = personById(personId);
  if (!actor?.office || !can(actor.office, "manage_accounts") || !person?.office) {
    return { ok: false, reason: "accounts are closed" };
  }
  if (person.passwordHash) return { ok: false, reason: "password is already set" };
  const agreed = passwordsAgree(password, again);
  if (!agreed.ok) return agreed;
  person.passwordHash = hashPassword(password);
  return { ok: true };
}

export function changeOwnPassword(
  personId: string,
  current: string,
  password: string,
  again: string,
): { ok: true } | { ok: false; reason: string } {
  const person = personById(personId);
  if (!person?.office) return { ok: false, reason: "sign-in failed" };
  if (!passwordMatches(current, person.passwordHash)) {
    return { ok: false, reason: "password is wrong" };
  }
  const agreed = passwordsAgree(password, again);
  if (!agreed.ok) return agreed;
  person.passwordHash = hashPassword(password);
  return { ok: true };
}

export function appointDepartmentHead(
  actorId: string,
  departmentId: string,
  personId: string,
  year: number,
): { ok: true } | { ok: false; reason: string } {
  const actor = personById(actorId);
  if (!mayAppointHead(actor?.office ?? null)) {
    return { ok: false, reason: "accounts are closed" };
  }
  const decision = appointHeadChange({
    terms: headTerms,
    departments: departments.map((department) => ({
      id: department.id,
      memberIds: department.memberIds,
    })),
    people: people.map((person) => ({ id: person.id, office: person.office })),
    departmentId,
    personId,
    year,
    currentYear: deskYear(),
  });
  if (!decision.ok) return decision;
  headTerms.splice(0, headTerms.length, ...decision.terms);
  for (const update of decision.offices) {
    const person = personById(update.id);
    if (person) person.office = asOffice(update.office);
  }
  if (year === deskYear()) {
    for (const next of decision.departments) {
      const department = departmentById(next.id);
      if (department) department.memberIds = next.memberIds;
    }
  }
  return { ok: true };
}

export function addDepartmentMember(
  actorId: string,
  departmentId: string,
  input: { name: string; registrationNumber: string },
): { ok: true; id: string } | { ok: false; reason: string } {
  const actor = personById(actorId);
  const department = departmentById(departmentId);
  if (
    !actor ||
    !department ||
    !mayAddMember(actor.office, actor.id, headIdOf(department.id)) ||
    headIdOf(department.id) !== actor.id
  ) {
    return { ok: false, reason: "not your department" };
  }
  const memberIds = new Set(department.memberIds);
  const rosterNames = people.filter((member) => memberIds.has(member.id)).map((member) => member.name);
  const decision = addMemberChange({
    name: input.name,
    registrationNumber: input.registrationNumber,
    rosterNames,
    existingKeys: registrationKeys(),
  });
  if (!decision.ok) return decision;
  const id = nextPersonId();
  people.push({
    id,
    name: decision.name,
    office: null,
    registrationNumber: decision.registrationNumber,
    passwordHash: null,
  });
  department.memberIds.push(id);
  return { ok: true, id };
}

export function addDepartment(
  actorId: string,
  name: string,
): { ok: true; id: string } | { ok: false; reason: string } {
  const actor = personById(actorId);
  if (!mayAddDepartment(actor?.office ?? null)) {
    return { ok: false, reason: "departments are closed" };
  }
  const decision = addDepartmentChange({
    name,
    existingNames: departments.map((department) => department.name),
    existingIds: departments.map((department) => department.id),
  });
  if (!decision.ok) return decision;
  departments.push({
    id: decision.id,
    name: decision.name,
    memberIds: [],
  });
  return { ok: true, id: decision.id };
}

export function openSlips(): Slip[] {
  return slips.filter((slip) => slip.lines.some((line) => !line.returned));
}

export function issuableUnits(): Unit[] {
  return units.filter((unit) => canIssue(unit.availability));
}

export function commitIssue(
  issuerId: string,
  draft: IssueDraft,
): { ok: true; slipId: string } | { ok: false; reason: string } {
  const issuer = personById(issuerId);
  const department = departmentById(draft.departmentId);
  const currentHeadId = department ? headIdOf(department.id) : null;
  const head = currentHeadId ? personById(currentHeadId) : undefined;
  const seen = new Set<string>();
  const picked = draft.units.flatMap((line) => {
    if (seen.has(line.sticker)) return [];
    seen.add(line.sticker);
    return [{ line, unit: units.find((unit) => unit.sticker === line.sticker) }];
  });
  const decision = canConfirmIssue({
    office: issuer?.office ?? "",
    hasCurrentHead: Boolean(head && department),
    units: picked.map(({ unit }) => ({
      availability: unit?.availability ?? "out",
    })),
  });
  if (!decision.ok) return decision;

  let eventName: string | null;
  if (draft.eventMode === "none") {
    eventName = null;
  } else if (draft.eventMode === "existing") {
    eventName = events.find((event) => event.id === draft.eventId)?.name ?? null;
    if (!eventName) return { ok: false, reason: "event choice is required" };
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
    events.push({ id: `event-${events.length + 1}`, name, startsAt });
    eventName = name;
  } else {
    return { ok: false, reason: "event choice is required" };
  }

  const allowed = new Set(department?.memberIds ?? []);
  const attendance = draft.attendanceIds
    .filter((id) => allowed.has(id))
    .map((id) => personById(id)?.name)
    .filter((name): name is string => Boolean(name));

  for (const { unit, line } of picked) {
    if (!unit) return { ok: false, reason: "every unit availability must be in_room" };
    unit.condition = applyCondition(unit.condition, line.condition);
    unit.availability = markIssued(unit.availability);
  }

  const slipId = String(
    slips.reduce((max, slip) => Math.max(max, Number(slip.id) || 0), 0) + 1,
  );
  slips.push({
    id: slipId,
    department: department?.name ?? "",
    accountable: head?.name ?? "",
    issuerId,
    event: eventName,
    attendance,
    issuedAt: new Date().toISOString(),
    lines: picked.map(({ line }) => ({
      sticker: line.sticker,
      returned: false,
      conditionAtIssue: line.condition,
      conditionAtReturn: null,
      returnNote: null,
      receivedById: null,
      returnedAt: null,
    })),
  });

  return { ok: true, slipId };
}

export function commitReturn(
  receiverId: string,
  slipId: string,
  marks: ReturnMark[],
): { ok: true; slipId: string } | { ok: false; reason: string } {
  const receiver = personById(receiverId);
  const slip = slips.find((item) => item.id === slipId);
  if (!receiver?.office || !slip) {
    return { ok: false, reason: "receiver office must be technical_officer" };
  }

  const decision = canReceive(slip.issuerId, receiver.id, receiver.office);
  if (!decision.ok) return decision;
  if (marks.length === 0) return { ok: false, reason: "nothing marked" };

  const prepared = [];
  for (const mark of marks) {
    const line = slip.lines.find((item) => item.sticker === mark.sticker);
    const unit = units.find((item) => item.sticker === mark.sticker);
    if (!line || line.returned || !unit || unit.availability !== "out") {
      return { ok: false, reason: "line is not open" };
    }
    let returnNote: string | null;
    try {
      returnNote = issueNoteForReturn(mark.condition, mark.note);
    } catch {
      return { ok: false, reason: "issue note is required" };
    }
    prepared.push({ line, unit, mark, returnNote });
  }

  const returnedAt = new Date().toISOString();
  for (const item of prepared) {
    const next = markReturned(item.mark.condition);
    item.unit.availability = next.availability;
    item.unit.condition = next.condition;
    item.line.returned = true;
    item.line.conditionAtReturn = next.condition;
    item.line.returnNote = item.returnNote;
    item.line.receivedById = receiver.id;
    item.line.returnedAt = returnedAt;
    if (item.returnNote) {
      unitNotes.push({
        sticker: item.unit.sticker,
        body: item.returnNote,
        slipId: slip.id,
        kind: "issue",
      });
    }
  }

  return { ok: true, slipId: slip.id };
}

export function addAttendance(
  personId: string,
  slipId: string,
  memberIds: string[],
): { ok: true } | { ok: false; reason: string } {
  const person = personById(personId);
  const slip = slips.find((item) => item.id === slipId);
  const department = departments.find((item) => item.name === slip?.department);
  if (!person || !slip || !department) {
    return { ok: false, reason: "attendance is closed" };
  }
  if (!mayCorrectAttendance(person.office, person.id, headIdOf(department.id))) {
    return { ok: false, reason: "attendance is closed" };
  }
  if (memberIds.length === 0) {
    return { ok: false, reason: "attendance name is required" };
  }

  let next = [...slip.attendance];
  for (const memberId of memberIds) {
    if (!department.memberIds.includes(memberId)) {
      return { ok: false, reason: "not on the roster" };
    }
    const member = personById(memberId);
    if (!member) return { ok: false, reason: "not on the roster" };
    const added = addAttendanceName(next, member.name);
    if (!added.ok) return added;
    next = added.attendance;
  }

  slip.attendance = next;
  return { ok: true };
}

export function categories(): string[] {
  return [...new Set(units.map((unit) => unit.category))].sort((a, b) =>
    a.localeCompare(b),
  );
}

export function addUnit(input: {
  name: string;
  category: string;
  availability: string;
  condition: string;
  issueNote: string;
  manufacturerSerial: string;
}): { ok: true; sticker: string } | { ok: false; reason: string } {
  const name = input.name.trim();
  const category = input.category.trim();
  if (!name || !category) return { ok: false, reason: "name is required" };

  let availability: "in_room" | "withheld";
  try {
    availability = startingAvailability(input.availability);
  } catch (error) {
    return {
      ok: false,
      reason: error instanceof Error ? error.message : "a new unit cannot start out",
    };
  }

  if (input.condition !== "good" && input.condition !== "has_issues") {
    return { ok: false, reason: "unknown condition" };
  }

  let issueNote: string | null = null;
  try {
    issueNote = issueNoteForReturn(input.condition, input.issueNote);
  } catch (error) {
    return {
      ok: false,
      reason: error instanceof Error ? error.message : "issue note is required",
    };
  }

  const serial = input.manufacturerSerial.trim();
  if (
    serial &&
    units.some(
      (unit) => unit.manufacturerSerial?.toLowerCase() === serial.toLowerCase(),
    )
  ) {
    return { ok: false, reason: "manufacturer serial is already in the room" };
  }

  const sticker = nextSticker(units.map((unit) => unit.sticker));
  units.push({
    sticker,
    name,
    category,
    availability,
    condition: applyCondition("good", input.condition),
    manufacturerSerial: serial || null,
  });
  if (issueNote) {
    unitNotes.push({ sticker, body: issueNote, slipId: null, kind: "issue" });
  }
  return { ok: true, sticker };
}

export function setUnitCondition(
  sticker: string,
  condition: string,
  issueNote: string,
): { ok: true } | { ok: false; reason: string } {
  const unit = units.find((item) => item.sticker === sticker);
  if (!unit) return { ok: false, reason: "line is not open" };
  if (!canChangeCondition(unit.availability)) {
    return { ok: false, reason: "condition cannot change while out" };
  }
  if (condition !== "good" && condition !== "has_issues") {
    return { ok: false, reason: "unknown condition" };
  }

  let note: string | null = null;
  try {
    note = issueNoteForReturn(condition, issueNote);
  } catch (error) {
    return {
      ok: false,
      reason: error instanceof Error ? error.message : "issue note is required",
    };
  }

  unit.condition = applyCondition(unit.condition, condition);
  unit.availability = assertConditionDoesNotChangeAvailability(unit.availability);
  if (note) {
    unitNotes.push({ sticker, body: note, slipId: null, kind: "issue" });
  }
  return { ok: true };
}

export function withholdUnit(
  sticker: string,
): { ok: true } | { ok: false; reason: string } {
  const unit = units.find((item) => item.sticker === sticker);
  if (!unit) return { ok: false, reason: "line is not open" };
  try {
    unit.availability = withhold(unit.availability);
  } catch (error) {
    return {
      ok: false,
      reason: error instanceof Error ? error.message : "unit cannot be withheld",
    };
  }
  return { ok: true };
}

export function releaseUnit(
  sticker: string,
): { ok: true } | { ok: false; reason: string } {
  const unit = units.find((item) => item.sticker === sticker);
  if (!unit) return { ok: false, reason: "line is not open" };
  try {
    unit.availability = release(unit.availability);
  } catch (error) {
    return {
      ok: false,
      reason: error instanceof Error ? error.message : "unit is not withheld",
    };
  }
  return { ok: true };
}

export function addRecordNote(
  sticker: string,
  kind: string,
  body: string,
): { ok: true } | { ok: false; reason: string } {
  const unit = units.find((item) => item.sticker === sticker);
  if (!unit) return { ok: false, reason: "line is not open" };
  const text = body.trim();
  if (!text) return { ok: false, reason: "note is required" };
  if (kind !== "repair" && kind !== "note") {
    return { ok: false, reason: "note is required" };
  }
  unitNotes.push({ sticker, body: text, slipId: null, kind });
  return { ok: true };
}
