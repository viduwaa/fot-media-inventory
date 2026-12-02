import { redirect } from "next/navigation";
import { canAddMembers, departmentHeadedBy } from "../../modules/db/identity.ts";
import { personAtDesk } from "../session.ts";

export async function memberRoster() {
  const person = await personAtDesk();
  const department = await departmentHeadedBy(person.id);
  if (!department || !(await canAddMembers(person))) redirect("/board");
  return { person, department };
}
