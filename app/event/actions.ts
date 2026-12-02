"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { addAttendance, addIssueUnits, eventById, updateEvent } from "../../modules/db/lending.ts";
import { readIssueSelection } from "../issue/selection.ts";
import { personAtDesk } from "../session.ts";
import { ruleInWords } from "../words.ts";

export async function saveEventDetails(eventId: string, formData: FormData) {
  const person = await personAtDesk();
  const event = await eventById(eventId);
  if (!event) redirect("/board");
  const result = await updateEvent(
    person.id,
    event.uuid,
    String(formData.get("name") ?? ""),
    String(formData.get("startsAt") ?? ""),
  );
  if (!result.ok) redirect(`/event/${event.id}/edit?error=${encodeURIComponent(result.reason)}`);
  revalidatePath("/board");
  revalidatePath("/reports");
  revalidatePath("/event/[eventId]", "page");
  redirect(`/event/${event.id}`);
}

export async function addUnitsToIssuance(eventId: string, slipId: string, formData: FormData) {
  const person = await personAtDesk();
  const event = await eventById(eventId);
  if (!event) return ruleInWords("event is unavailable");
  const result = await addIssueUnits(person.id, event.uuid, slipId, readIssueSelection(formData));
  if (!result.ok) return ruleInWords(result.reason);

  revalidatePath("/board");
  revalidatePath("/inventory");
  revalidatePath("/receive");
  revalidatePath("/reports");
  revalidatePath(`/issuance/${slipId}`);
  revalidatePath(`/event/${event.id}`);
  redirect(`/event/${event.id}`);
}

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
