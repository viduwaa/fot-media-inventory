"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  addDepartment,
  appointDepartmentHead,
  headIdOf,
  inviteAccount,
  setAccountPassword,
} from "../../modules/db/identity.ts";
import { accountManager, departmentCreator } from "./gate.ts";
import { accountsHref, returnToAccounts } from "./query.ts";

export async function invitePerson(formData: FormData) {
  const person = await accountManager();
  const registrationNumber = String(formData.get("registrationNumber") ?? "");
  const result = await inviteAccount(person.id, {
    name: String(formData.get("name") ?? ""),
    registrationNumber,
    kind: String(formData.get("kind") ?? ""),
    password: String(formData.get("password") ?? ""),
    again: String(formData.get("again") ?? ""),
  });
  if (!result.ok) redirect(accountsHref("/accounts/new", { error: result.reason }));
  revalidatePath("/accounts");
  redirect(accountsHref("/accounts", { q: registrationNumber.trim(), saved: "account" }));
}

export async function setPassword(personId: string, back: string, formData: FormData) {
  const person = await accountManager();
  const result = await setAccountPassword(
    person.id,
    personId,
    String(formData.get("password") ?? ""),
    String(formData.get("again") ?? ""),
  );
  if (!result.ok) redirect(accountsHref("/accounts/password", { person: personId, back, error: result.reason }));
  revalidatePath("/accounts");
  redirect(returnToAccounts("/accounts", back, "password"));
}

export async function appointHead(
  department: string, year: number, personId: string, expectedHead: string | null, q: string, back: string,
) {
  const person = await accountManager();
  const selection = { department, year, person: personId, q, back };
  if ((await headIdOf(department, year)) !== expectedHead) {
    redirect(accountsHref("/accounts/appointments/edit", { ...selection, error: "appointment changed" }));
  }
  const result = await appointDepartmentHead(person.id, department, personId, year);
  if (!result.ok) redirect(accountsHref("/accounts/appointments/edit", { ...selection, error: result.reason }));
  revalidatePath("/accounts");
  revalidatePath("/accounts/appointments");
  revalidatePath("/accounts/departments");
  revalidatePath("/issue");
  revalidatePath("/members");
  redirect(accountsHref("/accounts/appointments", { department, year, saved: "head" }));
}

export async function createDepartment(formData: FormData) {
  const person = await departmentCreator();
  const name = String(formData.get("name") ?? "");
  const result = await addDepartment(person.id, name);
  if (!result.ok) {
    redirect(accountsHref("/accounts/departments/new", { error: result.reason, name: name.trim() }));
  }
  revalidatePath("/accounts/departments");
  revalidatePath("/accounts/appointments");
  revalidatePath("/accounts/appointments/edit");
  revalidatePath("/issue");
  revalidatePath("/reports/outstanding");
  revalidatePath("/reports/event");
  revalidatePath("/reports/member");
  redirect(accountsHref("/accounts/departments", { saved: "department", added: result.id }));
}
