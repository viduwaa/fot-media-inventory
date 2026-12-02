import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import {
  personBySessionToken,
  SESSION_COOKIE,
  type SessionPerson,
} from "../modules/db/sessions.ts";

export const currentPerson = cache(async (): Promise<SessionPerson | undefined> => {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return undefined;
  const person = await personBySessionToken(token);
  if (!person?.office) return undefined;
  return person;
});

export async function personAtDesk(): Promise<SessionPerson> {
  const person = await currentPerson();
  if (!person) redirect("/sign-in");
  return person;
}
