import type { Availability, Condition } from "../../modules/inventory/rules.ts";

export const conditions = ["good", "has_issues"] as const;
const availabilityStates = ["in_room", "out", "withheld"] as const;

export type InventorySearchParams = Record<string, string | string[] | undefined>;
export type InventoryQuery = {
  q: string;
  category: string;
  condition: Condition | "";
  availability: Availability | "";
  page: number;
};

export function readInventoryQuery(params: InventorySearchParams): InventoryQuery {
  const page = typeof params.page === "string" && /^\d+$/.test(params.page) ? Number(params.page) : 1;
  return {
    q: typeof params.q === "string" ? params.q.trim() : "",
    category: typeof params.category === "string" ? params.category.trim() : "",
    condition: conditions.find((condition) => condition === params.condition) ?? "",
    availability: availabilityStates.find((state) => state === params.availability) ?? "",
    page: Number.isSafeInteger(page) && page > 0 ? page : 1,
  };
}

function inventoryParams(query: InventoryQuery) {
  const params = new URLSearchParams();
  for (const key of ["q", "category", "condition", "availability"] as const) {
    if (query[key]) params.set(key, query[key]);
  }
  if (query.page > 1) params.set("page", String(query.page));
  return params;
}

export function inventoryHref(query: InventoryQuery) {
  const params = inventoryParams(query);
  return params.size > 0 ? `/inventory?${params}` as const : "/inventory";
}

export function inventoryUnitHref(sticker: string, query: InventoryQuery, error?: string) {
  const params = inventoryParams(query);
  if (error) params.set("error", error);
  const path = `/inventory/${encodeURIComponent(sticker)}` as const;
  return params.size > 0 ? `${path}?${params}` as const : path;
}
