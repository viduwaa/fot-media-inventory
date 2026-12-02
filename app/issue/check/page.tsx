import Link from "next/link";
import { redirect } from "next/navigation";
import {
  departmentById,
  deskActions,
  headIdOf,
  listPeople,
  personById,
} from "../../../modules/db/identity.ts";
import { eventById } from "../../../modules/db/lending.ts";
import { canIssue } from "../../../modules/inventory/rules.ts";
import { canConfirmIssue } from "../../../modules/lending/rules.ts";
import { RoomIcon } from "../../room-icon.tsx";
import { personAtDesk } from "../../session.ts";
import { conditionInWords, ruleInWords, whenInWords } from "../../words.ts";
import { IssueTrail } from "../../trail.tsx";
import { confirmIssue } from "../actions.ts";
import { readIssueDraft } from "../draft.ts";
import { issuePickerUnits } from "../selection.ts";

export const metadata = { title: "Review issue" };

export default async function IssueCheckPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const person = await personAtDesk();
  if (!deskActions(person.office).issue) redirect("/board");
  const draft = await readIssueDraft();
  const department = await departmentById(draft.departmentId);
  const headId = department ? await headIdOf(department.id) : null;
  if (!department || !headId) redirect("/issue");
  if (draft.eventMode === "unset") redirect("/issue/event");

  const [head, chosenEvent, people, units, { error }] = await Promise.all([
    personById(headId),
    draft.eventMode === "existing" ? eventById(draft.eventId) : Promise.resolve(undefined),
    listPeople(),
    issuePickerUnits(),
    searchParams,
  ]);
  const event = draft.eventMode === "new"
    ? { name: draft.newEventName, startsAt: draft.newEventStarts }
    : chosenEvent;
  const peopleById = new Map(people.map((item) => [item.id, item]));
  const attendance = draft.attendanceIds.map((id) => peopleById.get(id)?.name).filter(Boolean);
  const bySticker = new Map(units.map((unit) => [unit.sticker, unit]));
  const picked = draft.units.map((line) => ({ ...line, unit: bySticker.get(line.sticker) }));
  const availability = picked.map(({ unit }) => ({ availability: unit?.availability ?? ("out" as const) }));
  const decision = canConfirmIssue({ office: person.office ?? "", hasCurrentHead: Boolean(head), units: availability });
  const unavailable = availability.filter((unit) => !canIssue(unit.availability)).length;
  const message = decision.ok ? error : decision.reason;
  const reviewAllowed = decision.ok && (draft.eventMode !== "existing" || !!chosenEvent);

  return (
    <>
      <header className="work-header issue-heading">
        <div>
          <h1>Review issue</h1>
          <p className="lead">Check the units and their conditions before confirming the issuance.</p>
        </div>
      </header>
      <IssueTrail current="check" />
      <section className="issue-panel issue-brief" aria-labelledby="issue-details-title">
        <div className="issue-panel-head"><h2 id="issue-details-title">Issuance details</h2></div>
        <dl className="issue-metadata">
          <div>
            <dt>Department</dt>
            <dd><strong>{department.name}</strong><span>Accountable: {head?.name}</span></dd>
            <dd><Link href="/issue?edit=review">Change<span className="vh"> department</span></Link></dd>
          </div>
          <div>
            <dt>Event</dt>
            <dd>{event ? <><strong>{event.name}</strong><time dateTime={event.startsAt}>{whenInWords(event.startsAt)}</time></>
              : draft.eventMode === "existing" ? "Event unavailable" : "No event"}</dd>
            <dd><Link href="/issue/event?edit=review">Change<span className="vh"> event</span></Link></dd>
          </div>
          <div>
            <dt>Attendance</dt>
            <dd>{attendance.length ? attendance.join(", ") : "None"}</dd>
            <dd><Link href="/issue/attendance?edit=review">Change<span className="vh"> attendance</span></Link></dd>
          </div>
          <div>
            <dt>Issuance note</dt>
            <dd className="issue-note-text">{draft.note || "None"}</dd>
            <dd><Link href="/issue/units?view=selected">Change<span className="vh"> issuance note</span></Link></dd>
          </div>
        </dl>
      </section>
      <section className="issue-panel" aria-labelledby="issue-manifest-title">
        <header className="issue-panel-head">
          <h2 id="issue-manifest-title">{picked.length} {picked.length === 1 ? "unit" : "units"} selected</h2>
          <Link href="/issue/units?view=selected">Edit units</Link>
        </header>
        {unavailable > 0 && (
          <p className="issue-alert" role="alert">Some selected units are no longer in the room. Edit units to update the selection.</p>
        )}
        {picked.length > 0 && (
          <ul className="issue-lines" role="list">
            {picked.map(({ sticker, condition, unit }) => (
              <li className="issue-review-row" key={sticker}>
                <div className="issue-review-unit">
                  <span className="code">{sticker}</span>
                  <strong>{unit?.name ?? "Unit unavailable"}</strong>
                </div>
                <div className="issue-review-state">
                  <span className="status-label" data-state={condition}>{conditionInWords(condition)}</span>
                  {unit?.availability === "out" && unit.openIssuance ? (
                    <Link className="issue-unavailable" href={`/issuance/${unit.openIssuance.slipId}`}>
                      Out on issuance {unit.openIssuance.slipId}
                    </Link>
                  ) : (!unit || !canIssue(unit.availability)) && <span className="issue-unavailable">Unavailable</span>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
      {unavailable === 0 && (message || !reviewAllowed) && (
        <p className="issue-alert" role="alert">{ruleInWords(message ?? "event choice is required")}</p>
      )}
      {reviewAllowed && (
        <form action={confirmIssue.bind(null, draft.revision)} className="issue-toolbar issue-confirm">
          <p>Confirm to record the issuance and mark these units out.</p>
          <button className="primary" type="submit"><RoomIcon name="box" /> Confirm issue</button>
        </form>
      )}
    </>
  );
}
