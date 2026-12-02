export { paginate as accountPage } from "../list-pagination.ts";
export { matchesPerson } from "../person-search.ts";

export type AccountParams = Record<string, string | string[] | undefined>;
type AccountsPath = "/accounts" | "/accounts/new" | "/accounts/password" | "/accounts/appointments" | "/accounts/appointments/edit" | "/accounts/departments" | "/accounts/departments/new";

export function accountText(value: AccountParams[string]): string {
  return typeof value === "string" ? value.trim() : "";
}

export function accountsHref(path: AccountsPath, values: Record<string, string | number> = {}) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    if (value !== "" && (key !== "page" || String(value) !== "1")) params.set(key, String(value));
  }
  return params.size ? `${path}?${params}` as const : path;
}

export function accountYear(value: AccountParams[string]) {
  const text = accountText(value);
  if (!/^\d{4}$/.test(text)) return undefined;
  const year = Number(text);
  return year >= 2000 && year <= 2100 ? year : undefined;
}

export function returnToAccounts(path: "/accounts" | "/accounts/appointments", back: string, saved = "") {
  const params = new URLSearchParams(back);
  const keys = path === "/accounts"
    ? ["q", "role", "status", "page"]
    : ["q", "department", "year", "page"];
  return accountsHref(path, { ...Object.fromEntries(keys.map((key) => [key, params.get(key) ?? ""])), saved });
}

export function listContext(values: Record<string, string | number>) {
  return new URLSearchParams(Object.entries(values).map(([key, value]) => [key, String(value)])).toString();
}
