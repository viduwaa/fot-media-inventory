"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { departmentById, deskActions, headIdOf } from "../../modules/db/identity.ts";
import { listUnits } from "../../modules/db/inventory.ts";
import { commitIssue, eventById } from "../../modules/db/lending.ts";
import type { IssueDraft } from "../../modules/db/types.ts";
import { personAtDesk } from "../session.ts";
import { clearIssueDraft, readIssueDraft, writeIssueDraft } from "./draft.ts";

async function issuer() {
  const person = await personAtDesk();
  if (!deskActions(person.office).issue) redirect("/board");
  return person;
}

export async function chooseDepartment(departmentId: string, editing: boolean) {
  await issuer();
  const department = await departmentById(departmentId);
  const headId = department ? await headIdOf(department.id) : null;
  if (!department || !headId) redirect("/issue");

  const draft = await readIssueDraft();
  const changed = draft.departmentId !== department.id;
  if (changed) {
    draft.attendanceIds = [];
  }
  draft.departmentId = department.id;
  await writeIssueDraft(draft);
  if (editing && draft.eventMode !== "unset") {
    redirect(changed ? "/issue/attendance?edit=review" : "/issue/check");
  }
  redirect("/issue/event");
}

export async function saveEvent(formData: FormData) {
  await issuer();
  const draft = await readIssueDraft();
  if (!draft.departmentId) redirect("/issue");
  const editing = formData.get("edit") === "review";
  const retry = editing ? "/issue/event?edit=review" : "/issue/event";

  const mode = String(formData.get("event") ?? "");
  if (mode === "none") {
    draft.eventMode = "none";
    draft.eventId = "";
    draft.newEventName = "";
    draft.newEventStarts = "";
  } else if (mode === "new") {
    const name = String(formData.get("newEventName") ?? "").trim();
    if (!name) redirect(`/issue/event?error=event%20choice%20is%20required${editing ? "&edit=review" : ""}`);
    draft.eventMode = "new";
    draft.newEventName = name;
    draft.newEventStarts = new Date().toISOString();
    draft.eventId = "";
  } else if (mode.startsWith("event:")) {
    const eventId = mode.slice("event:".length);
    const existing = await eventById(eventId);
    if (!existing) redirect(retry);
    draft.eventMode = "existing";
    draft.eventId = existing.id;
    draft.newEventName = "";
    draft.newEventStarts = "";
  } else {
    redirect(retry);
  }

  await writeIssueDraft(draft);
  redirect(editing ? "/issue/check" : "/issue/attendance");
}

export async function saveAttendance(formData: FormData) {
  await issuer();
  const draft = await readIssueDraft();
  const department = await departmentById(draft.departmentId);
  const headId = department ? await headIdOf(department.id) : null;
  if (!department || !headId) redirect("/issue");

  const allowed = new Set(department.memberIds);
  draft.attendanceIds = formData
    .getAll("person")
    .map(String)
    .filter((id) => allowed.has(id));
  await writeIssueDraft(draft);
  redirect(formData.get("edit") === "review" ? "/issue/check" : "/issue/units");
}

export async function saveUnits(formData: FormData) {
  await issuer();
  const draft = await readIssueDraft();
  if (!(await headIdOf(draft.departmentId))) redirect("/issue");

  const units = await listUnits();
  const known = new Set(units.map((unit) => unit.sticker));
  const picked: IssueDraft["units"] = [];
  for (const sticker of new Set(formData.getAll("take").map(String))) {
    if (!known.has(sticker)) continue;
    const condition = String(formData.get(`condition-${sticker}`) ?? "");
    if (condition !== "good" && condition !== "has_issues") continue;
    picked.push({ sticker, condition });
  }
  draft.units = picked;
  await writeIssueDraft(draft);
  redirect("/issue/check");
}

export async function confirmIssue(revision: string | null) {
  const person = await issuer();
  const draft = await readIssueDraft();
  if (draft.revision !== revision) redirect("/issue/check?error=issue%20draft%20changed");
  const result = await commitIssue(person.id, draft);
  if (!result.ok) redirect(`/issue/check?error=${encodeURIComponent(result.reason)}`);
  await clearIssueDraft();
  revalidatePath("/board");
  revalidatePath("/inventory");
  revalidatePath("/receive");
  redirect(`/issue/done?slip=${result.slipId}`);
}
