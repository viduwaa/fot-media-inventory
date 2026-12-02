import Link from "next/link";
import {
  deskActions,
  deskYear,
  listDepartments,
  listHeadTerms,
  listPeople,
} from "../../../modules/db/identity.ts";
import { eventById, slipsForEvent } from "../../../modules/db/lending.ts";
import { can, mayCorrectAttendance } from "../../../modules/identity/permissions.ts";
import { deriveIssuanceStatus } from "../../../modules/lending/rules.ts";
import { UnitStatus } from "../../inventory/unit-status.tsx";
import { RoomIcon } from "../../room-icon.tsx";
import { personAtDesk } from "../../session.ts";
import { ruleInWords, statusInWords, whenInWords } from "../../words.ts";
import { addToAttendance } from "../actions.ts";

const calendarDay = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Colombo",
  day: "numeric",
});
const calendarMonth = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Colombo",
  month: "short",
});

export async function generateMetadata({
  params,
}: {
  params: Promise<{ eventId: string }>;
}) {
  const { eventId } = await params;
  const event = await eventById(eventId);
  return { title: event?.name ?? "Event" };
}

export default async function EventPage({
  params,
  searchParams,
}: {
  params: Promise<{ eventId: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const person = await personAtDesk();
  const { eventId } = await params;
  const { error } = await searchParams;
  const event = await eventById(eventId);

  if (!event) {
    return (
      <>
        <header className="work-header event-heading">
          <div>
            <h1>No event</h1>
            <p className="lead">That event is not on the desk.</p>
          </div>
        </header>
        <p>
          <Link className="back" href="/board">
            Back to the board
          </Link>
        </p>
      </>
    );
  }

  const [grouped, departments, headTerms, people] = await Promise.all([
    slipsForEvent(event.uuid),
    listDepartments({ activeOnly: false }),
    listHeadTerms(),
    listPeople(),
  ]);
  const currentYear = deskYear();
  const departmentsById = new Map(departments.map((item) => [item.id, item]));
  const peopleById = new Map(people.map((item) => [item.id, item]));
  const headByDeptId = new Map(
    headTerms
      .filter((term) => term.year === currentYear)
      .map((term) => [term.departmentId, term.personId]),
  );

  const canReport = deskActions(person.office).report;
  const canEdit = can(person.office ?? "", "edit_event");
  const parsedDate = new Date(event.startsAt);
  const hasValidDate = !Number.isNaN(parsedDate.getTime());

  return (
    <>
      <header className="work-header event-heading">
        <div className="event-title-group">
          {hasValidDate ? (
            <span className="event-stamp" aria-hidden="true">
              <strong>{calendarDay.format(parsedDate)}</strong>
              <span className="event-stamp-month">{calendarMonth.format(parsedDate)}</span>
            </span>
          ) : null}
          <div>
            <h1>{event.name}</h1>
            <p className="lead">
              <time dateTime={event.startsAt}>{whenInWords(event.startsAt)}</time>
            </p>
            <p className="event-summary-note">
              {grouped.length === 0
                ? "No department has issued gear for this event."
                : grouped.length === 1
                  ? "One departmental issuance on this event. Attendance does not assign a unit."
                  : `${grouped.length} departmental issuances on this event. Attendance does not assign a unit.`}
            </p>
          </div>
        </div>
        <div className="event-actions">
          {canEdit && <Link className="cage-button" href={`/event/${event.id}/edit`}>Edit event</Link>}
          {canReport && (
            <Link className="cage-text-link" href={`/reports/event?event=${encodeURIComponent(event.id)}`}>
              <RoomIcon name="report" /> Open in reports
            </Link>
          )}
        </div>
      </header>
      {error ? (
        <p className="note" role="alert">
          {ruleInWords(error)}
        </p>
      ) : null}

      {grouped.length === 0 ? (
        <section className="event-panel event-empty">
          <h2>No departmental issuances yet</h2>
          <p>Equipment issued for this event appears here grouped by department.</p>
        </section>
      ) : (
        grouped.map((slip) => {
          const department = departmentsById.get(slip.departmentId);
          const statusKey = deriveIssuanceStatus(slip.lines);
          const canAdd = mayCorrectAttendance(
            person.office,
            person.id,
            department ? (headByDeptId.get(department.id) ?? null) : null,
          );
          const waiting = (department?.memberIds ?? [])
            .map((id) => peopleById.get(id))
            .filter((member): member is NonNullable<typeof member> => member !== undefined)
            .filter((member) => !slip.attendance.includes(member.name));

          return (
            <section
              className="event-panel event-slip"
              key={slip.id}
              aria-labelledby={`event-slip-${slip.id}`}
            >
              <header className="event-slip-head">
                <h2 id={`event-slip-${slip.id}`}>
                  <Link href={`/issuance/${slip.id}`}>
                    <span>{slip.department}</span>
                    <span className="event-slip-id">Issuance {slip.id}</span>
                    <RoomIcon name="right" />
                  </Link>
                </h2>
                <span className="event-slip-status" data-state={statusKey}>
                  {statusInWords(statusKey)}
                </span>
              </header>
              <dl className="event-slip-meta">
                <div>
                  <dt>Accountable</dt>
                  <dd>{slip.accountable}</dd>
                </div>
                <div>
                  <dt>Issued by</dt>
                  <dd>{slip.issuerName}</dd>
                </div>
                <div>
                  <dt>Issued</dt>
                  <dd>
                    <time dateTime={slip.issuedAt}>{whenInWords(slip.issuedAt)}</time>
                  </dd>
                </div>
              </dl>
              <div className="event-slip-attendance">
                <span className="event-attendance-label">Attendance</span>
                <p>{slip.attendance.length > 0 ? slip.attendance.join(", ") : "None"}</p>
              </div>
              {slip.note.trim().length > 0 ? (
                <div className="event-slip-note">
                  <span className="event-attendance-label">Note</span>
                  <p>{slip.note.trim()}</p>
                </div>
              ) : null}
              <table
                className="ledger event-ledger"
                role="table"
                aria-label={`Units for ${slip.department}, issuance ${slip.id}`}
              >
                <thead role="rowgroup">
                  <tr role="row">
                    <th scope="col" role="columnheader">Unit</th>
                    <th scope="col" role="columnheader">Condition at issue</th>
                    <th scope="col" role="columnheader">Return</th>
                  </tr>
                </thead>
                <tbody role="rowgroup">
                  {slip.lines.map((line) => (
                    <tr key={line.sticker} role="row">
                      <td className="event-unit-cell" role="cell">
                        <Link className="event-unit-link" href={`/inventory/${line.sticker}`}>
                          <span className="code">{line.sticker}</span>
                          <strong>{line.unitName}</strong>
                          <RoomIcon name="right" />
                        </Link>
                      </td>
                      <td data-label="Condition at issue" role="cell">
                        {line.conditionAtIssue ? (
                          <UnitStatus state={line.conditionAtIssue} />
                        ) : (
                          <span className="event-muted">Not recorded</span>
                        )}
                        {line.issuedAt && (
                          <div className="event-return-meta">
                            <span>Added by {line.issuedByName}</span>
                            <time dateTime={line.issuedAt}>{whenInWords(line.issuedAt)}</time>
                          </div>
                        )}
                      </td>
                      <td data-label="Return" role="cell">
                        {line.returned ? (
                          <div className="event-return-cell">
                            {line.conditionAtReturn ? (
                              <UnitStatus state={line.conditionAtReturn} />
                            ) : (
                              <span className="event-muted">Condition not recorded</span>
                            )}
                            <div className="event-return-meta">
                              {line.returnedAt ? (
                                <time dateTime={line.returnedAt}>
                                  {whenInWords(line.returnedAt)}
                                </time>
                              ) : (
                                <span>{whenInWords(line.returnedAt)}</span>
                              )}
                              {line.receivedByName ? (
                                <span>Received by {line.receivedByName}</span>
                              ) : null}
                            </div>
                            {line.returnNote ? (
                              <p className="event-return-note">{line.returnNote}</p>
                            ) : null}
                          </div>
                        ) : (
                          <UnitStatus state="out" />
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {canEdit && (
                <div className="event-unit-actions">
                  <Link className="cage-button" href={`/event/${event.id}/add-units/${slip.id}`}>
                    Add units<span className="vh"> to issuance {slip.id}</span>
                  </Link>
                </div>
              )}
              {canAdd && waiting.length > 0 ? (
                <form
                  className="event-attendance-form"
                  action={addToAttendance.bind(null, event.id, slip.id)}
                >
                  <fieldset className="event-roster-fieldset">
                    <legend>Add to attendance</legend>
                    <p className="event-roster-hint">
                      Adds names from the {slip.department} roster. Attendance does not assign a unit.
                    </p>
                    <div className="event-roster-grid">
                      {waiting.map((member) => (
                        <label className="event-roster-choice" key={member.id}>
                          <input type="checkbox" name="member" value={member.id} />
                          <span>{member.name}</span>
                        </label>
                      ))}
                    </div>
                  </fieldset>
                  <button className="primary" type="submit">
                    Add to attendance
                  </button>
                </form>
              ) : null}
              {canAdd && waiting.length === 0 ? (
                <p className="event-attendance-done">
                  {department && department.memberIds.length === 0
                    ? "This roster has no members yet."
                    : "Everyone on this roster is already named."}
                </p>
              ) : null}
            </section>
          );
        })
      )}
      <p>
        <Link className="back" href="/board">
          Back to the board
        </Link>
      </p>
    </>
  );
}
