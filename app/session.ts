import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { personBySessionToken, SESSION_COOKIE } from "../modules/db/sessions.ts";
import type { Person } from "../modules/db/types.ts";

export async function currentPerson(): Promise<Person | undefined> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return undefined;
  const person = await personBySessionToken(token);
  if (!person?.office) return undefined;
  return person;
}

export async function personAtDesk(): Promise<Person> {
  const person = await currentPerson();
  if (!person) redirect("/sign-in");
  return person;
}
