import crypto from "node:crypto";
import { calendarYear } from "../identity/passwords.ts";
import { query } from "./client.ts";
import { asOffice, type Person } from "./types.ts";

export const SESSION_COOKIE = "fot-session";
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 14;

export type SessionPerson = Person & { isCurrentHead: boolean };

function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export async function createSession(personId: string): Promise<string> {
  const token = crypto.randomBytes(32).toString("base64url");
  const tokenHash = hashToken(token);
  await query(
    `
      insert into fot_inventory.sessions (person_id, token_hash, expires_at)
      values ($1, $2, now() + make_interval(secs => $3))
    `,
    [personId, tokenHash, SESSION_TTL_SECONDS],
  );
  return token;
}

export async function personBySessionToken(token: string): Promise<SessionPerson | undefined> {
  if (!token) return undefined;
  const tokenHash = hashToken(token);
  const currentYear = calendarYear(new Date());
  const res = await query<{
    id: string;
    display_name: string;
    registration_number: string | null;
    email: string | null;
    office: string;
    password_hash: string | null;
    is_current_head: boolean;
  }>(
    `
      select
        p.id,
        p.display_name,
        p.registration_number,
        p.email,
        a.office,
        a.password_hash,
        exists (
          select 1
          from fot_inventory.memberships m
          where m.person_id = p.id
            and m.role = 'head'
            and m.year = $2
        ) as is_current_head
      from fot_inventory.sessions s
      join fot_inventory.people p on p.id = s.person_id
      join fot_inventory.accounts a on a.person_id = p.id
      where s.token_hash = $1
        and s.expires_at > now()
      limit 1
    `,
    [tokenHash, currentYear],
  );
  const row = res.rows[0];
  if (!row) return undefined;
  const office = asOffice(row.office);
  if (!office) return undefined;
  return {
    id: row.id,
    name: row.display_name,
    office,
    registrationNumber: row.registration_number ?? "",
    email: row.email,
    passwordHash: row.password_hash,
    isCurrentHead: Boolean(row.is_current_head),
  };
}

export async function deleteSessionByToken(token: string): Promise<void> {
  if (!token) return;
  const tokenHash = hashToken(token);
  await query("delete from fot_inventory.sessions where token_hash = $1", [tokenHash]);
}
