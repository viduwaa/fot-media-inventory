import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { eventById } from "../../../../modules/db/lending.ts";
import { can } from "../../../../modules/identity/permissions.ts";
import { personAtDesk } from "../../../session.ts";
import { ruleInWords } from "../../../words.ts";
import { saveEventDetails } from "../../actions.ts";

export const metadata = { title: "Edit event" };

const localClock = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Asia/Colombo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});

export default async function EditEventPage({
  params,
  searchParams,
}: {
  params: Promise<{ eventId: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const [person, { eventId }, { error }] = await Promise.all([personAtDesk(), params, searchParams]);
  if (!can(person.office ?? "", "edit_event")) redirect(`/event/${eventId}`);
  const event = await eventById(eventId);
  if (!event) notFound();
  const start = event.startsAt ? localClock.format(new Date(event.startsAt)).replace(" ", "T") : "";

  return (
    <>
      <header className="work-header">
        <div><h1>Edit event</h1><p className="lead">{event.name}</p></div>
        <Link className="back" href={`/event/${event.id}`}>Back to event</Link>
      </header>
      <form className="event-panel event-edit-form" action={saveEventDetails.bind(null, event.id)}>
        {error && <p className="note" role="alert">{ruleInWords(error)}</p>}
        <label className="field">
          <span>Event name</span>
          <input name="name" defaultValue={event.name} required />
        </label>
        <label className="field">
          <span>Start date and time (Sri Lanka)</span>
          <input name="startsAt" type="datetime-local" defaultValue={start} step={1} required />
        </label>
        <button className="primary" type="submit">Save event</button>
      </form>
    </>
  );
}
