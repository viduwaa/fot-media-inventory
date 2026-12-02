"use server";

import { redirect } from "next/navigation";
import { changeOwnPassword } from "../../modules/db/identity.ts";
import { personAtDesk } from "../session.ts";

export async function changePassword(formData: FormData) {
  const person = await personAtDesk();
  const result = await changeOwnPassword(
    person.id,
    String(formData.get("current") ?? ""),
    String(formData.get("password") ?? ""),
    String(formData.get("again") ?? ""),
  );
  if (!result.ok) {
    redirect(`/settings?error=${encodeURIComponent(result.reason)}#change-password`);
  }
  redirect("/settings?saved=1#change-password");
}
