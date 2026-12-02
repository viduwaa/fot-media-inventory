import crypto from "node:crypto";
import { query, withTransaction } from "./client.ts";

export type DraftKind = "issue" | "return";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DEFAULT_DRAFT_TTL_SECONDS = 86_400;

/** Checks whether a cookie draft identifier is a valid UUID. */
export function isUuid(value: string): boolean {
  return UUID_PATTERN.test(value);
}

/** Hashes a draft owner token/ID with its kind so raw session tokens stay out of the DB. */
export function hashDraftOwner(kind: DraftKind, rawOwner: string): string {
  return crypto.createHash("sha256").update(`${kind}:${rawOwner}`).digest("hex");
}

/** Reads an unexpired draft payload from Postgres if the owner hash and kind match. */
export async function readDraft<T>(
  kind: DraftKind,
  rawOwner: string,
  id: string,
): Promise<T | undefined> {
  if (!rawOwner || !id || !isUuid(id)) return undefined;
  const ownerHash = hashDraftOwner(kind, rawOwner);
  const res = await query<{ payload: T }>(
    `
      select payload
      from fot_inventory.drafts
      where id = $1
        and kind = $2
        and owner_hash = $3
        and expires_at > now()
      limit 1
    `,
    [id, kind, ownerHash],
  );
  return res.rows[0]?.payload;
}

/** Purges expired drafts, deletes any prior revision for this owner, and stores the new draft. */
export async function replaceDraft(
  kind: DraftKind,
  rawOwner: string,
  previousId: string | undefined,
  payload: unknown,
  ttlSeconds = DEFAULT_DRAFT_TTL_SECONDS,
): Promise<string> {
  const ownerHash = hashDraftOwner(kind, rawOwner);
  return withTransaction(async (client) => {
    await client.query("delete from fot_inventory.drafts where expires_at <= now()");
    if (previousId && isUuid(previousId)) {
      await client.query(
        "delete from fot_inventory.drafts where id = $1 and kind = $2 and owner_hash = $3",
        [previousId, kind, ownerHash],
      );
    }
    const res = await client.query<{ id: string }>(
      `
        insert into fot_inventory.drafts (kind, owner_hash, payload, expires_at)
        values ($1, $2, $3::jsonb, now() + make_interval(secs => $4))
        returning id
      `,
      [kind, ownerHash, JSON.stringify(payload), ttlSeconds],
    );
    return res.rows[0].id;
  });
}

/** Removes a specific draft revision belonging to the current owner. */
export async function deleteDraft(
  kind: DraftKind,
  rawOwner: string,
  id: string | undefined,
): Promise<void> {
  if (!rawOwner || !id || !isUuid(id)) return;
  const ownerHash = hashDraftOwner(kind, rawOwner);
  await query(
    "delete from fot_inventory.drafts where id = $1 and kind = $2 and owner_hash = $3",
    [id, kind, ownerHash],
  );
}
