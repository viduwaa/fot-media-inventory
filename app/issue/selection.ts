import { listUnits } from "../../modules/db/inventory.ts";
import { listOutstandingLines } from "../../modules/db/lending.ts";
import type { IssueSelection } from "../../modules/db/types.ts";

export async function issuePickerUnits() {
  const [units, outstanding] = await Promise.all([listUnits(), listOutstandingLines()]);
  const openBySticker = new Map(outstanding.map((line) => [line.sticker, line]));
  return units.sort((first, second) =>
    first.sticker.localeCompare(second.sticker, undefined, { numeric: true }),
  ).map(({ sticker, name, category, condition, availability }) => ({
    sticker, name, category, condition, availability,
    openIssuance: openBySticker.get(sticker) ?? null,
  }));
}

export function readIssueSelection(formData: FormData): IssueSelection[] {
  const picked: IssueSelection[] = [];
  for (const sticker of new Set(formData.getAll("take"))) {
    if (typeof sticker !== "string") continue;
    const condition = formData.get(`condition-${sticker}`);
    if (condition !== "good" && condition !== "has_issues") continue;
    picked.push({ sticker, condition });
  }
  return picked;
}
