import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  can,
  mayAddDepartment,
  mayAddMember,
  mayAppointHead,
  mayCorrectAttendance,
  mayInvite,
} from '../modules/identity/permissions.ts';

test('technical_officer', () => {
  assert.equal(can('technical_officer', 'issue'), true);
  assert.equal(can('technical_officer', 'receive'), true);
  assert.equal(can('technical_officer', 'edit_inventory'), true);
  assert.equal(can('technical_officer', 'read'), true);
  assert.equal(can('technical_officer', 'report'), true);
  assert.equal(can('technical_officer', 'manage_accounts'), false);
  assert.equal(can('technical_officer', 'add_member'), false);
  assert.equal(can('technical_officer', 'appoint_head'), false);
  assert.equal(can('technical_officer', 'add_department'), false);
  assert.equal(can('technical_officer', 'correct_attendance'), false);
});

test('president', () => {
  assert.equal(can('president', 'read'), true);
  assert.equal(can('president', 'report'), true);
  assert.equal(can('president', 'manage_accounts'), true);
  assert.equal(can('president', 'appoint_head'), true);
  assert.equal(can('president', 'add_department'), true);
  assert.equal(can('president', 'issue'), true);
  assert.equal(can('president', 'receive'), false);
  assert.equal(can('president', 'edit_inventory'), false);
  assert.equal(can('president', 'add_member'), false);
  assert.equal(can('president', 'correct_attendance'), false);
});

test('vice_president', () => {
  assert.equal(can('vice_president', 'read'), true);
  assert.equal(can('vice_president', 'report'), true);
  assert.equal(can('vice_president', 'manage_accounts'), true);
  assert.equal(can('vice_president', 'appoint_head'), true);
  assert.equal(can('vice_president', 'add_department'), false);
  assert.equal(can('vice_president', 'issue'), false);
  assert.equal(can('vice_president', 'receive'), false);
  assert.equal(can('vice_president', 'edit_inventory'), false);
  assert.equal(can('vice_president', 'add_member'), false);
  assert.equal(can('vice_president', 'correct_attendance'), false);
});

test('department_head', () => {
  assert.equal(can('department_head', 'read'), true);
  assert.equal(can('department_head', 'report'), true);
  assert.equal(can('department_head', 'add_member'), true);
  assert.equal(can('department_head', 'correct_attendance'), true);
  assert.equal(can('department_head', 'issue'), false);
  assert.equal(can('department_head', 'receive'), false);
  assert.equal(can('department_head', 'edit_inventory'), false);
  assert.equal(can('department_head', 'manage_accounts'), false);
  assert.equal(can('department_head', 'appoint_head'), false);
  assert.equal(can('department_head', 'add_department'), false);
});

test('board_member', () => {
  assert.equal(can('board_member', 'read'), true);
  assert.equal(can('board_member', 'report'), true);
  assert.equal(can('board_member', 'issue'), false);
  assert.equal(can('board_member', 'receive'), false);
  assert.equal(can('board_member', 'edit_inventory'), false);
  assert.equal(can('board_member', 'manage_accounts'), false);
  assert.equal(can('board_member', 'add_member'), false);
  assert.equal(can('board_member', 'appoint_head'), false);
  assert.equal(can('board_member', 'add_department'), false);
  assert.equal(can('board_member', 'correct_attendance'), false);
});

test('mayCorrectAttendance', () => {
  assert.equal(mayCorrectAttendance('department_head', 'pasindu', 'pasindu'), true);
  assert.equal(mayCorrectAttendance('department_head', 'ravindu', 'pasindu'), false);
  assert.equal(mayCorrectAttendance('department_head', 'pasindu', null), false);
  assert.equal(mayCorrectAttendance('technical_officer', 'hirusha', 'hirusha'), true);
  assert.equal(mayCorrectAttendance('technical_officer', 'hirusha', 'pasindu'), false);
  assert.equal(mayCorrectAttendance('president', 'president', 'president'), false);
  assert.equal(mayCorrectAttendance(null, 'pasindu', 'pasindu'), false);
});

test('mayInvite', () => {
  assert.equal(mayInvite('president', 'technical_officer'), true);
  assert.equal(mayInvite('vice_president', 'board_member'), true);
  assert.equal(mayInvite('president', 'department_head'), false);
  assert.equal(mayInvite('department_head', 'technical_officer'), false);
  assert.equal(mayInvite('technical_officer', 'board_member'), false);
});

test('mayAppointHead', () => {
  assert.equal(mayAppointHead('president'), true);
  assert.equal(mayAppointHead('vice_president'), true);
  assert.equal(mayAppointHead('department_head'), false);
  assert.equal(mayAppointHead('technical_officer'), false);
  assert.equal(mayAppointHead(null), false);
});

test('mayAddDepartment', () => {
  assert.equal(mayAddDepartment('president'), true);
  assert.equal(mayAddDepartment('vice_president'), false);
  assert.equal(mayAddDepartment('department_head'), false);
  assert.equal(mayAddDepartment('technical_officer'), false);
  assert.equal(mayAddDepartment('board_member'), false);
  assert.equal(mayAddDepartment(null), false);
});

test('mayAddMember', () => {
  assert.equal(mayAddMember('department_head', 'pasindu', 'pasindu'), true);
  assert.equal(mayAddMember('department_head', 'ravindu', 'pasindu'), false);
  assert.equal(mayAddMember('technical_officer', 'hirusha', 'hirusha'), true);
  assert.equal(mayAddMember('technical_officer', 'hirusha', 'pasindu'), false);
  assert.equal(mayAddMember('president', 'president', 'president'), false);
  assert.equal(mayAddMember(null, 'anuja', 'anuja'), false);
});

test('unknown office', () => {
  assert.equal(can('admin', 'read'), false);
  assert.equal(can('faculty', 'issue'), false);
  assert.equal(can('union', 'report'), false);
  assert.equal(can('', 'read'), false);
  assert.equal(can('technical_officer', 'delete_unit'), false);
});

test('only issuing offices can edit events and add units to an event issuance', () => {
  const offices = ['technical_officer', 'president', 'vice_president', 'department_head', 'board_member', ''];
  assert.deepEqual(offices.filter((office) => can(office, 'edit_event')), ['technical_officer', 'president']);
});
