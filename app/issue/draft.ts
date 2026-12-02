import { cookies } from "next/headers";
import { deleteDraft, readDraft, replaceDraft } from "../../modules/db/drafts.ts";
import { SESSION_COOKIE } from "../../modules/db/sessions.ts";
import type { IssueDraft } from "../../modules/db/types.ts";

const KEY = "issue-draft";

function emptyIssueDraft(): IssueDraft {
  return {
    departmentId: "",
    eventMode: "unset",
    eventId: "",
    newEventName: "",
    newEventStarts: "",
    attendanceIds: [],
    units: [],
    note: "",
  };
}

function normalize(value: unknown): IssueDraft {
  const empty = emptyIssueDraft();
  if (!value || typeof value !== "object") return empty;
  const draft = value as Partial<IssueDraft>;
  const eventMode = draft.eventMode;
  return {
    departmentId: typeof draft.departmentId === "string" ? draft.departmentId : "",
    eventMode:
      eventMode === "none" || eventMode === "existing" || eventMode === "new"
        ? eventMode
        : "unset",
    eventId: typeof draft.eventId === "string" ? draft.eventId : "",
    newEventName: typeof draft.newEventName === "string" ? draft.newEventName : "",
    newEventStarts:
      typeof draft.newEventStarts === "string" ? draft.newEventStarts : "",
    note: typeof draft.note === "string" ? draft.note : "",
    attendanceIds: Array.isArray(draft.attendanceIds)
      ? draft.attendanceIds.filter((id): id is string => typeof id === "string")
      : [],
    units: Array.isArray(draft.units)
      ? draft.units.flatMap((unit) => {
          if (!unit || typeof unit !== "object") return [];
          const sticker = "sticker" in unit ? unit.sticker : "";
          const condition = "condition" in unit ? unit.condition : "";
          if (typeof sticker !== "string") return [];
          if (condition !== "good" && condition !== "has_issues") return [];
          return [{ sticker, condition }];
        })
      : [],
  };
}

export async function readIssueDraft(): Promise<IssueDraft & { revision: string | null }> {
  const jar = await cookies();
  const raw = jar.get(KEY)?.value;
  const owner = jar.get(SESSION_COOKIE)?.value;
  if (raw && owner) {
    const saved = await readDraft<unknown>("issue", owner, raw);
    if (saved) {
      return { ...normalize(saved), revision: raw };
    }
  }
  if (raw?.startsWith("{")) {
    try {
      return { ...normalize(JSON.parse(raw)), revision: null };
    } catch {
      return { ...emptyIssueDraft(), revision: null };
    }
  }
  return { ...emptyIssueDraft(), revision: null };
}

function cookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    secure: process.env.NODE_ENV === "production",
  };
}

export async function writeIssueDraft(draft: IssueDraft) {
  const jar = await cookies();
  const owner = jar.get(SESSION_COOKIE)?.value;
  if (!owner) return;
  const previous = jar.get(KEY)?.value;
  const key = await replaceDraft("issue", owner, previous, normalize(draft));
  jar.set(KEY, key, cookieOptions());
}

export async function clearIssueDraft() {
  const jar = await cookies();
  const key = jar.get(KEY)?.value;
  const owner = jar.get(SESSION_COOKIE)?.value;
  if (owner && key) {
    await deleteDraft("issue", owner, key);
  }
  jar.delete({ name: KEY, path: "/" });
}
