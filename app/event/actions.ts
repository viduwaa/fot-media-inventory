"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { addAttendance } from "../../modules/db/lending.ts";
import { personAtDesk } from "../session.ts";

export async function addToAttendance(
  eventId: string,
  slipId: string,
  formData: FormData,
) {
  const person = await personAtDesk();
  const memberIds = formData
    .getAll("member")
    .filter((value): value is string => typeof value === "string");
  const result = await addAttendance(person.id, slipId, memberIds);
  if (!result.ok) {
    redirect(`/event/${eventId}?error=${encodeURIComponent(result.reason)}`);
  }
  revalidatePath(`/event/${eventId}`);
  revalidatePath(`/issuance/${slipId}`);
  revalidatePath("/board");
  redirect(`/event/${eventId}`);
}
