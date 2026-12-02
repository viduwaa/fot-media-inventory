"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { addDepartmentMember } from "../../modules/db/identity.ts";
import { memberRoster } from "./gate.ts";
import { membersHref } from "./query.ts";

export type MemberFormState = {
  name: string;
  registrationNumber: string;
  error?: string;
  field?: "name" | "registrationNumber";
};

export async function addMember(
  departmentId: string, q: string, page: string, _state: MemberFormState, formData: FormData,
): Promise<MemberFormState> {
  const { person, department } = await memberRoster();
  if (department.id !== departmentId) redirect(membersHref("/members", { error: "not your department" }));

  const name = String(formData.get("name") ?? "");
  const registrationNumber = String(formData.get("registrationNumber") ?? "");
  const result = await addDepartmentMember(person.id, department.id, { name, registrationNumber });
  if (!result.ok) {
    const field = result.reason === "registration is already on the desk" ? "registrationNumber"
      : result.reason === "person name is required" || result.reason === "already on the roster" ? "name"
      : undefined;
    return { name, registrationNumber, error: result.reason, field };
  }

  revalidatePath("/members");
  revalidatePath("/issue/attendance");
  const path = formData.get("next") === "another" ? "/members/new" : "/members";
  redirect(membersHref(path, { q, page, added: result.id }));
}
