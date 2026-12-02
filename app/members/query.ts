export type MemberParams = Record<string, string | string[] | undefined>;

export function memberText(value: MemberParams[string]): string {
  return typeof value === "string" ? value.trim() : "";
}

export function membersHref(path: "/members" | "/members/new", values: {
  q?: string; page?: string | number; added?: string; error?: string;
} = {}) {
  const params = new URLSearchParams();
  const { q, page, added, error } = values;
  if (q) params.set("q", q);
  if (page && String(page) !== "1") params.set("page", String(page));
  if (added) params.set("added", added);
  if (error) params.set("error", error);
  return params.size ? `${path}?${params}` as const : path;
}
