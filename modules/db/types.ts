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
  email: string | null;
  passwordHash: string | null;
};

export type Unit = {
  id: string;
  sticker: string;
  name: string;
  description: string;
  category: string;
  availability: "in_room" | "out" | "withheld";
  condition: "good" | "has_issues";
  manufacturerSerial: string | null;
};

export type SlipLine = {
  sticker: string;
  unitName: string;
  returned: boolean;
  conditionAtIssue: "good" | "has_issues" | null;
  issuedAt: string | null;
  issuedByName: string;
  conditionAtReturn: "good" | "has_issues" | null;
  returnNote: string | null;
  receivedById: string | null;
  receivedByName: string | null;
  returnedAt: string | null;
};

export type Slip = {
  id: string;
  uuid: string;
  departmentId: string;
  department: string;
  accountableId: string;
  accountable: string;
  issuerId: string;
  issuerName: string;
  eventId: string | null;
  event: string | null;
  note: string;
  attendance: string[];
  issuedAt: string;
  lines: SlipLine[];
};

export type Department = {
  id: string;
  slug: string;
  name: string;
  isActive: boolean;
  memberIds: string[];
};

export type HeadTerm = {
  departmentId: string;
  personId: string;
  year: number;
};

export type DeskEvent = {
  id: string;
  uuid: string;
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
  units: IssueSelection[];
  note: string;
};

export type IssueSelection = { sticker: string; condition: "good" | "has_issues" };

export type ReturnMark = {
  sticker: string;
  condition: "good" | "has_issues";
  note: string;
};

export type UnitNote = {
  sticker: string;
  body: string;
  slipId: string | null;
  kind: "note" | "repair" | "issue";
  recordedAt: string;
};

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: string | null | undefined): value is string {
  return typeof value === "string" && UUID_PATTERN.test(value);
}

export function asOffice(value: string | null | undefined): Office | null {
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
