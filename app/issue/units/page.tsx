import Link from "next/link";
import { redirect } from "next/navigation";
import { departmentById, deskActions, headIdOf } from "../../../modules/db/identity.ts";
import { canIssue } from "../../../modules/inventory/rules.ts";
import { personAtDesk } from "../../session.ts";
import { IssueTrail } from "../../trail.tsx";
import { UnitPick } from "../unit-pick.tsx";
import { saveUnits } from "../actions.ts";
import { readIssueDraft } from "../draft.ts";
import { issuePickerUnits } from "../selection.ts";

export const metadata = { title: "Pick units" };

export default async function IssueUnitsPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string }>;
}) {
  const person = await personAtDesk();
  if (!deskActions(person.office).issue) redirect("/board");
  const draft = await readIssueDraft();
  const department = await departmentById(draft.departmentId);
  if (!department || !(await headIdOf(department.id))) redirect("/issue");
  if (draft.eventMode === "unset") redirect("/issue/event");

  const [allUnits, { view }] = await Promise.all([issuePickerUnits(), searchParams]);
  const availableStickers = new Set(allUnits.filter((unit) => canIssue(unit.availability)).map((unit) => unit.sticker));
  const saved = draft.units.filter((line) => availableStickers.has(line.sticker));
  const unavailable = draft.units.filter((line) => !availableStickers.has(line.sticker));
  const unitsBySticker = new Map(allUnits.map((unit) => [unit.sticker, unit]));

  return (
    <>
      <header className="work-header issue-heading">
        <div>
          <h1>Pick units</h1>
          <p className="lead">Select the equipment going to {department.name} and record its condition at issue.</p>
        </div>
      </header>
      <IssueTrail current="units" />
      {unavailable.length > 0 && (
        <aside className="issue-alert" role="status">
          <strong>Previously selected units that are now unavailable</strong>
          <ul>
            {unavailable.map(({ sticker }) => {
              const unit = unitsBySticker.get(sticker);
              return <li key={sticker}><span className="code">{sticker}</span> {unit?.name}
                {unit?.openIssuance && <> · <Link href={`/issuance/${unit.openIssuance.slipId}`}>Issuance {unit.openIssuance.slipId}</Link></>}
              </li>;
            })}
          </ul>
        </aside>
      )}
      <UnitPick
        units={allUnits.filter((unit) => unit.availability !== "withheld")}
        selected={saved}
        initialNote={draft.note}
        startWithSelected={view === "selected" && saved.length > 0}
        action={saveUnits}
      />
    </>
  );
}
