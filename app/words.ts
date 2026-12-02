export function conditionInWords(condition: "good" | "has_issues"): string {
  return condition === "good" ? "Good" : "Has issues";
}

export function statusInWords(
  status: "issued" | "partially_returned" | "returned",
): string {
  switch (status) {
    case "issued":
      return "Issued";
    case "partially_returned":
      return "Partly back";
    case "returned":
      return "Back";
  }
}

export function ruleInWords(reason: string): string {
  switch (reason) {
    case "office cannot issue":
      return "Only the president or a technical officer can issue gear.";
    case "hasCurrentHead must be true":
      return "This department has no current head, so the issue stops.";
    case "at least one unit is required":
      return "Take at least one unit that is in the room.";
    case "every unit availability must be in_room":
      return "Every unit on the issuance has to be in the room.";
    case "receiver office must be technical_officer":
      return "Only a technical officer can receive units.";
    case "event choice is required":
      return "Choose an event, create one, or leave the issuance with no event.";
    case "issue draft changed":
      return "This draft changed. Review the current selection before confirming.";
    case "line is not open":
      return "That unit is not still out on this issuance.";
    case "nothing marked":
      return "Mark at least one unit to bring it back.";
    case "issue note is required":
      return "Write what is wrong with each unit that has issues.";
    case "a new unit cannot start out":
      return "A new unit starts in the room or withheld.";
    case "condition cannot change while out":
      return "This unit is out, so its condition stays until it is checked back.";
    case "unit cannot be withheld":
      return "Only a unit in the room can be withheld.";
    case "unit is not withheld":
      return "Only a withheld unit can be released.";
    case "manufacturer serial is already in the room":
      return "That manufacturer serial is already on a unit.";
    case "name is required":
      return "Give the unit a name and a category.";
    case "note is required":
      return "Write the note before saving it.";
    case "not on the roster":
      return "That person is not on this department's roster.";
    case "already attending":
      return "That name is already on the attendance.";
    case "attendance name is required":
      return "Choose a name from the roster.";
    case "attendance is closed":
      return "Only this department's head can add a name.";
    case "event time is required":
      return "Give the event a date and a time.";
    case "event name is required":
      return "Give the event a name.";
    case "event editing is closed":
      return "Only the president or a technical officer can edit this event.";
    case "event start follows its end":
      return "Choose a start time before the event ends.";
    case "event is unavailable":
      return "This event is no longer available.";
    case "issuance is unavailable":
      return "This issuance is no longer available for this event.";
    case "unit already on issuance":
      return "One of these units already appears on this issuance.";
    case "equipment category is required":
      return "Choose an equipment category from the list.";
    case "person name is required":
      return "Give the person a name.";
    case "registration is required":
      return "An account needs a registration number.";
    case "registration is already on the desk":
      return "That registration number is already on the desk.";
    case "account kind is not allowed":
      return "Create a technical officer or a board member.";
    case "accounts are closed":
      return "Only the president or vice president can do that.";
    case "that office cannot also be head":
      return "That office cannot also be a department head.";
    case "already heads a department":
      return "That person already heads a department in that year.";
    case "appointment changed":
      return "This appointment changed. Review the current head before saving.";
    case "year is required":
      return "Choose a year from 2000 to 2100.";
    case "password is too short":
      return "Use at least 8 characters.";
    case "passwords do not match":
      return "Type the same password twice.";
    case "password is already set":
      return "That account already has a password.";
    case "password is wrong":
      return "The current password is wrong.";
    case "sign-in failed":
      return "That name and password do not match.";
    case "person is not on the desk":
      return "That person is not on the desk.";
    case "already on the roster":
      return "That name is already on this roster.";
    case "not your department":
      return "You add members of your own department.";
    case "department name is required":
      return "Give the department a name.";
    case "department is already on the desk":
      return "That department is already on the desk.";
    case "departments are closed":
      return "Only the president can add a department.";
    default:
      return "The desk cannot do that.";
  }
}

export function whenInWords(value: string | null | undefined): string {
  if (!value) return "Time not recorded";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Time not recorded";
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Colombo",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(date);
}

export function officeInWords(office: string | null): string {
  switch (office) {
    case "technical_officer":
      return "Technical officer";
    case "department_head":
      return "Department head";
    case "president":
      return "President";
    case "vice_president":
      return "Vice president";
    case "board_member":
      return "Board member";
    default:
      return "Member";
  }
}
