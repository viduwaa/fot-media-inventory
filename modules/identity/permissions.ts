const OFFICES: Record<string, readonly string[]> = {
  technical_officer: ['issue', 'receive', 'edit_inventory', 'edit_event', 'read', 'report'],
  president: ['issue', 'edit_event', 'read', 'report', 'manage_accounts', 'appoint_head', 'add_department'],
  vice_president: ['read', 'report', 'manage_accounts', 'appoint_head'],
  department_head: ['read', 'report', 'add_member', 'correct_attendance'],
  board_member: ['read', 'report'],
};

export function can(office: string, action: string): boolean {
  const allowed = OFFICES[office];
  if (allowed === undefined) {
    return false;
  }

  return allowed.includes(action);
}

export function mayCorrectAttendance(
  office: string | null,
  personId: string,
  departmentHeadId: string | null,
): boolean {
  if (!office || departmentHeadId === null || personId !== departmentHeadId) return false;
  return can(office, 'correct_attendance') || office === 'technical_officer';
}

export function mayInvite(office: string | null, kind: string): boolean {
  if (!office || !can(office, 'manage_accounts')) return false;
  return kind === 'technical_officer' || kind === 'board_member';
}

export function mayAppointHead(office: string | null): boolean {
  return office !== null && can(office, 'appoint_head');
}

export function mayAddMember(
  office: string | null,
  personId: string,
  departmentHeadId: string | null,
): boolean {
  if (!office || departmentHeadId === null || personId !== departmentHeadId) return false;
  return can(office, 'add_member') || office === 'technical_officer';
}

export function mayAddDepartment(office: string | null): boolean {
  return office !== null && can(office, 'add_department');
}
