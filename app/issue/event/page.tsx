import { redirect } from "next/navigation";
import { deskActions, headIdOf } from "../../../modules/db/identity.ts";
import { listEvents } from "../../../modules/db/lending.ts";
import { personAtDesk } from "../../session.ts";
import { ruleInWords, whenInWords } from "../../words.ts";
import { IssueTrail } from "../../trail.tsx";
import { saveEvent } from "../actions.ts";
import { readIssueDraft } from "../draft.ts";

export const metadata = { title: "Event" };

export default async function IssueEventPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; edit?: string }>;
}) {
  const person = await personAtDesk();
  if (!deskActions(person.office).issue) redirect("/board");
  const draft = await readIssueDraft();
  if (!(await headIdOf(draft.departmentId))) redirect("/issue");
  const [{ error, edit }, events] = await Promise.all([searchParams, listEvents()]);
  const recent = [...events]
    .sort((first, second) => Date.parse(second.startsAt) - Date.parse(first.startsAt))
    .slice(0, 4);
  const chosen = events.find((event) => event.id === draft.eventId);
  const shown =
    chosen && !recent.some((event) => event.id === chosen.id) ? [chosen, ...recent] : recent;

  return (
    <>
      <header className="work-header">
        <div>
          <h1>Choose an event</h1>
          <p className="lead">
            Pick a recent event, or name a new one. A new event starts now, so
            another department can join it.
          </p>
        </div>
      </header>
      <IssueTrail current="event" />
      {error ? <p className="note" role="alert">{ruleInWords(error)}</p> : null}
      <form action={saveEvent}>
        {edit === "review" && <input type="hidden" name="edit" value="review" />}
        <fieldset className="choices">
          <legend className="vh">Event</legend>
          {shown.map((event) => (
            <label className="choice" key={event.id}>
              <input
                type="radio"
                name="event"
                value={`event:${event.id}`}
                defaultChecked={draft.eventMode === "existing" && draft.eventId === event.id}
              />
              <span>
                {event.name}, {whenInWords(event.startsAt)}
              </span>
            </label>
          ))}
          <label className="choice">
            <input type="radio" name="event" value="none" defaultChecked={draft.eventMode === "none"} />
            <span>No event</span>
          </label>
          <label className="choice">
            <input type="radio" name="event" value="new" defaultChecked={draft.eventMode === "new"} />
            <span>New event, starting now</span>
            <input
              type="text"
              name="newEventName"
              defaultValue={draft.newEventName}
              aria-label="New event name"
              placeholder="Event name"
            />
          </label>
        </fieldset>
        <button className="primary" type="submit">
          {edit === "review" ? "Save and review" : "Continue"}
        </button>
      </form>
    </>
  );
}
