export { paginate as reportPage } from "../list-pagination.ts";

export type ReportPath = "/reports/event" | "/reports/member" | "/reports/outstanding";
export type ReportParams = Record<string, string | string[] | undefined>;

export function textParam(value: ReportParams[string]) {
  return typeof value === "string" ? value.trim() : "";
}

export function reportHref(path: ReportPath, values: Record<string, string | number>) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    if (value && (key !== "page" || value !== 1) && (key !== "records" || value !== 1)) {
      params.set(key, String(value));
    }
  }
  return params.size ? `${path}?${params}` as const : path;
}

export function matchesReportSearch(query: string, ...fields: (string | null | undefined)[]) {
  if (!query) return true;
  const text = fields.join(" ").toLocaleLowerCase();
  return query.toLocaleLowerCase().split(/\s+/).every((term) => text.includes(term));
}

const dateInColombo = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Asia/Colombo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function dateParam(value: ReportParams[string]) {
  const text = textParam(value);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return "";
  const date = new Date(text);
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== text ? "" : text;
}

export function dateRange(params: ReportParams) {
  return { from: dateParam(params.from), to: dateParam(params.to) };
}

export function inReportDateRange(value: string, { from, to }: { from: string; to: string }) {
  if (!from && !to) return true;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return false;
  const day = dateInColombo.format(date);
  return (!from || day >= from) && (!to || day <= to);
}

