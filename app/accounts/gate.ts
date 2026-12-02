import { redirect } from "next/navigation";
import { deskActions } from "../../modules/db/identity.ts";
import { mayAddDepartment } from "../../modules/identity/permissions.ts";
import { personAtDesk } from "../session.ts";

export async function accountManager() {
  const person = await personAtDesk();
  if (!deskActions(person.office).manageAccounts) redirect("/board");
  return person;
}

export async function departmentCreator() {
  const person = await personAtDesk();
  if (!mayAddDepartment(person.office)) {
    redirect(deskActions(person.office).manageAccounts ? "/accounts/departments" : "/board");
  }
  return person;
}
