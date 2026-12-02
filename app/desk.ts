"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { accountByLogin } from "../modules/db/identity.ts";
import {
  createSession,
  deleteSessionByToken,
  SESSION_COOKIE,
  SESSION_TTL_SECONDS,
} from "../modules/db/sessions.ts";
import { passwordMatches } from "../modules/identity/passwords.ts";

export async function signIn(formData: FormData) {
  const person = await accountByLogin(String(formData.get("login") ?? ""));
  const password = String(formData.get("password") ?? "");
  if (!person || !passwordMatches(password, person.passwordHash)) {
    redirect("/sign-in?error=sign-in%20failed");
  }

  const token = await createSession(person.id);
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
    secure: process.env.NODE_ENV === "production",
  });
  redirect("/board");
}

export async function signOut() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) {
    await deleteSessionByToken(token);
  }
  jar.delete({ name: SESSION_COOKIE, path: "/" });
  jar.delete({ name: "desk", path: "/" });
  redirect("/sign-in");
}
