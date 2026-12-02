import type { Unit } from "../../modules/db/types.ts";
import { conditionInWords } from "../words.ts";

export const availabilityLabels = {
  in_room: "In the room",
  out: "Out",
  withheld: "Withheld",
} as const satisfies Record<Unit["availability"], string>;

export function UnitStatus({ state }: { state: keyof typeof availabilityLabels | Unit["condition"] }) {
  const label = state === "good" || state === "has_issues" ? conditionInWords(state) : availabilityLabels[state];
  return <span className="status-label" data-state={state}>{label}</span>;
}
