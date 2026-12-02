import type { ComponentProps } from "react";
import Link from "next/link";
import { deskActions } from "../../modules/db/identity.ts";
import { listUnits } from "../../modules/db/inventory.ts";
import { canCheckSlip, listEvents, listOpenSlips } from "../../modules/db/lending.ts";
import type { DeskEvent } from "../../modules/db/types.ts";
import { can } from "../../modules/identity/permissions.ts";
import { RoomIcon } from "../room-icon.tsx";
import { personAtDesk } from "../session.ts";
import { whenInWords } from "../words.ts";
import { OpenIssuances } from "./open-issuances.tsx";
import "./board.css";

export const metadata = { title: "Equipment board" };

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Colombo",
  day: "numeric",
  month: "short",
  year: "numeric",
});
const monthKey = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Colombo",
  month: "numeric",
  year: "numeric",
});
const calendarDay = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Colombo",
  day: "numeric",
});
const calendarMonth = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Colombo",
  month: "short",
});
const count = (value: number) => String(value).padStart(2, "0");

type IconName = ComponentProps<typeof RoomIcon>["name"];

function Metric({
  label,
  value,
  description,
  icon,
  highlight,
}: {
  label: string;
  value: number;
  description: string;
  icon: IconName;
  highlight?: boolean;
}) {
  return (
    <div className={highlight ? "cage-metric cage-metric-hot" : "cage-metric"}>
      <dt className="cage-label">
        {label}
        <RoomIcon name={icon} />
      </dt>
      <dd>
        <strong>{count(value)}</strong>
        <span>{description}</span>
      </dd>
    </div>
  );
}

function RecentEvents({ recent }: { recent: DeskEvent[] }) {
  return (
    <section className="cage-panel cage-side-panel" aria-labelledby="recent-events-title">
      <header>
        <h2 id="recent-events-title">Recent events</h2>
        <RoomIcon name="calendar" />
      </header>
      {recent.length === 0 ? (
        <p className="cage-muted">No events on the desk.</p>
      ) : (
        recent.map((event) => {
          const date = new Date(event.startsAt);
          return (
            <Link className="cage-side-row" href={`/event/${event.id}`} key={event.id}>
              <span className="cage-calendar" aria-hidden="true">
                <strong>{calendarDay.format(date)}</strong>
                <span className="cage-label">{calendarMonth.format(date)}</span>
              </span>
              <span className="cage-side-copy">
                <strong>{event.name}</strong>
                <time dateTime={event.startsAt}>{whenInWords(event.startsAt)}</time>
              </span>
              <RoomIcon name="right" />
            </Link>
          );
        })
      )}
    </section>
  );
}

export default async function BoardPage() {
  const person = await personAtDesk();
  const actions = deskActions(person.office);
  const canReceive = person.office !== null && can(person.office, "receive");
  const [units, events, slipsOpen] = await Promise.all([
    listUnits(),
    listEvents(),
    listOpenSlips(),
  ]);

  const now = new Date();
  const today = dateFormat.format(now);
  const thisMonth = monthKey.format(now);
  const unitsOut = units.filter((unit) => unit.availability === "out").length;
  const datedEvents = events
    .map((event) => ({ event, time: Date.parse(event.startsAt) }))
    .filter(({ time }) => Number.isFinite(time))
    .sort((first, second) => second.time - first.time);
  const monthCount = datedEvents.filter(({ time }) => monthKey.format(time) === thisMonth).length;

  return (
    <div className="equipment-board">
      <div className="cage-content">
        <header className="cage-intro">
          <div>
            <h1>Equipment board</h1>
            <p>
              <time dateTime={now.toISOString()}>{today}</time>
            </p>
          </div>
          {(actions.issue || canReceive) && (
            <div className="cage-actions">
              {canReceive && (
                <Link className="cage-button" href="/receive">
                  <RoomIcon name="return" /> Receive gear
                </Link>
              )}
              {actions.issue && (
                <Link className="cage-button cage-button-primary" href="/issue">
                  <RoomIcon name="plus" /> Issue gear
                </Link>
              )}
            </div>
          )}
        </header>
        <dl className="cage-metrics" aria-label="Desk overview">
          <Metric
            label="Units out"
            value={unitsOut}
            description="Still with a department"
            icon="up"
            highlight
          />
          <Metric
            label="Open issuances"
            value={slipsOpen.length}
            description="Awaiting returns"
            icon="report"
          />
          <Metric
            label="Events this month"
            value={monthCount}
            description={monthCount ? "On the room calendar" : "Nothing this month"}
            icon="calendar"
          />
        </dl>
        <div className="cage-board-grid">
          <section className="cage-panel cage-queue" aria-labelledby="open-issuances-title">
            <header className="cage-section-top">
              <h2 id="open-issuances-title">Open issuances</h2>
              {actions.report && (
                <Link className="cage-text-link" href="/reports/outstanding">
                  <RoomIcon name="report" /> Outstanding report
                </Link>
              )}
            </header>
            {slipsOpen.length ? (
              <OpenIssuances
                rows={slipsOpen.map((slip) => ({
                  id: slip.id,
                  department: slip.department,
                  accountable: slip.accountable,
                  issuer: slip.issuerName,
                  eventName: slip.event,
                  stickers: slip.lines
                    .filter((line) => !line.returned)
                    .map((line) => ({
                      sticker: line.sticker,
                      name: line.unitName,
                      left: line.conditionAtIssue,
                    })),
                  canReturn: canCheckSlip(person, slip),
                }))}
              />
            ) : (
              <p className="cage-queue-empty">Every issuance is back. New issues appear here.</p>
            )}
          </section>
          <aside className="cage-side" aria-label="Recent events">
            <RecentEvents recent={datedEvents.slice(0, 3).map(({ event }) => event)} />
          </aside>
        </div>
      </div>
    </div>
  );
}
