import { redirect } from "next/navigation";
import { deskActions } from "../../modules/db/identity.ts";
import { personAtDesk } from "../session.ts";

export async function reporter() {
  const person = await personAtDesk();
  if (!deskActions(person.office).report) redirect("/board");
  return person;
}
