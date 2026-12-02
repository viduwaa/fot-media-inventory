import { cookies } from "next/headers";
import { deleteDraft, readDraft, replaceDraft } from "../../modules/db/drafts.ts";
import type { ReturnMark } from "../../modules/db/types.ts";

const KEY = "return-draft";

type ReturnDraft = { slipId: string; marks: ReturnMark[] };

function normalizeReturnDraft(value: unknown): ReturnDraft {
  if (!value || typeof value !== "object") return { slipId: "", marks: [] };
  const draft = value as Partial<ReturnDraft>;
  const slipId = typeof draft.slipId === "string" ? draft.slipId : "";
  const marks = Array.isArray(draft.marks)
    ? draft.marks.flatMap((mark) => {
        if (!mark || typeof mark !== "object") return [];
        const m = mark as Partial<ReturnMark>;
        if (typeof m.sticker !== "string" || typeof m.note !== "string") return [];
        if (m.condition !== "good" && m.condition !== "has_issues") return [];
        return [{ sticker: m.sticker, condition: m.condition, note: m.note }];
      })
    : [];
  return { slipId, marks };
}

function legacyDraft(raw: string): ReturnDraft | undefined {
  if (!raw.startsWith("{")) return;
  try {
    const draft = JSON.parse(raw) as Partial<ReturnDraft>;
    if (typeof draft.slipId !== "string" || !Array.isArray(draft.marks)) return;
    return normalizeReturnDraft(draft);
  } catch {
    return;
  }
}

export async function readReturnDraft(owner: string): Promise<ReturnDraft & { id: string | null }> {
  const jar = await cookies();
  const id = jar.get(KEY)?.value;
  if (id && owner) {
    const stored = await readDraft<unknown>("return", owner, id);
    if (stored) {
      return { id, ...normalizeReturnDraft(stored) };
    }
  }
  const legacy = id ? legacyDraft(id) : undefined;
  return { id: null, slipId: legacy?.slipId ?? "", marks: legacy?.marks ?? [] };
}

export async function writeReturnDraft(owner: string, draft: ReturnDraft) {
  const jar = await cookies();
  const previous = jar.get(KEY)?.value;
  const id = await replaceDraft("return", owner, previous, normalizeReturnDraft(draft));
  jar.set(KEY, id, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.NODE_ENV === "production",
  });
}

export async function clearReturnDraft(owner: string) {
  const jar = await cookies();
  const id = jar.get(KEY)?.value;
  if (owner && id) {
    await deleteDraft("return", owner, id);
  }
  jar.delete({ name: KEY, path: "/" });
}
