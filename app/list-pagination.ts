export function paginate<T>(rows: T[], value: string | string[] | undefined, pageSize = 20) {
  const raw = typeof value === "string" ? value.trim() : "";
  const requested = /^\d+$/.test(raw) ? Number(raw) : 1;
  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize));
  const page = Number.isSafeInteger(requested) ? Math.min(Math.max(1, requested), pageCount) : 1;
  const start = (page - 1) * pageSize;
  const visible = rows.slice(start, start + pageSize);
  return {
    page,
    pageCount,
    rows: visible,
    total: rows.length,
    range: pageCount > 1 ? `${start + 1}–${start + visible.length} of ${rows.length}` : String(rows.length),
  };
}
