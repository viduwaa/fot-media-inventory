import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { eventById, slipById } from "../../../../../modules/db/lending.ts";
import { can } from "../../../../../modules/identity/permissions.ts";
import { issuePickerUnits } from "../../../../issue/selection.ts";
import { UnitPick } from "../../../../issue/unit-pick.tsx";
import { personAtDesk } from "../../../../session.ts";
import { addUnitsToIssuance } from "../../../actions.ts";
import "../../../../issue/issue.css";

export const metadata = { title: "Add units to issuance" };

export default async function AddUnitsPage({
  params,
}: {
  params: Promise<{ eventId: string; slipId: string }>;
}) {
  const [person, { eventId, slipId }] = await Promise.all([personAtDesk(), params]);
  if (!can(person.office ?? "", "edit_event")) redirect(`/event/${eventId}`);
  const [event, slip] = await Promise.all([eventById(eventId), slipById(slipId)]);
  if (!event || !slip || slip.eventId !== event.id) notFound();

  const alreadyOnSlip = new Set(slip.lines.map((line) => line.sticker));
  const units = (await issuePickerUnits()).filter((unit) =>
    unit.availability !== "withheld" && (!alreadyOnSlip.has(unit.sticker) || unit.availability === "out"),
  );
  return (
    <div className="issue-desk">
      <header className="work-header issue-heading">
        <div>
          <h1>Add units to issuance {slip.id}</h1>
          <p className="lead">{slip.department} · {event.name}</p>
        </div>
        <Link className="back" href={`/event/${event.id}`}>Back to event</Link>
      </header>
      <UnitPick
        units={units}
        selected={[]}
        startWithSelected={false}
        reviewBeforeSubmit
        action={addUnitsToIssuance.bind(null, event.id, slip.id)}
      />
    </div>
  );
}
