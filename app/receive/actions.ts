"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { canCheckSlip, commitReturn, slipById } from "../../modules/db/lending.ts";
import type { ReturnMark } from "../../modules/db/types.ts";
import { personAtDesk } from "../session.ts";
import { clearReturnDraft, readReturnDraft, writeReturnDraft } from "./draft.ts";

export async function saveReturn(slipId: string, formData: FormData) {
  const person = await personAtDesk();
  const slip = await slipById(slipId);
  if (!slip || !canCheckSlip(person, slip)) redirect(`/receive/${slipId}`);

  const marks: ReturnMark[] = [];
  for (const line of slip.lines) {
    if (line.returned) continue;
    const value = String(formData.get(line.sticker) ?? "out");
    if (value === "good" || value === "has_issues") {
      const note =
        value === "has_issues"
          ? String(formData.get(`note-${line.sticker}`) ?? "").trim()
          : "";
      marks.push({ sticker: line.sticker, condition: value, note });
    }
  }

  await writeReturnDraft(person.id, { slipId, marks });
  redirect(`/receive/${slipId}/check`);
}

export async function confirmReturn(slipId: string, draftId: string | null) {
  const person = await personAtDesk();
  const draft = await readReturnDraft(person.id);
  if (draft.slipId !== slipId) redirect(`/receive/${slipId}`);
  if (draft.id !== draftId) redirect(`/receive/${slipId}/check`);

  const result = await commitReturn(person.id, slipId, draft.marks);
  if (!result.ok) redirect(`/receive/${slipId}/check?error=${encodeURIComponent(result.reason)}`);
  await clearReturnDraft(person.id);
  revalidatePath("/receive");
  revalidatePath("/board");
  revalidatePath("/inventory");
  revalidatePath(`/issuance/${slipId}`);
  redirect(`/receive/${slipId}/done`);
}
