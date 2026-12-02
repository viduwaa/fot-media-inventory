import Link from "next/link";
import { eventById, listEvents, slipsForEvent } from "../../../modules/db/lending.ts";
import { deriveIssuanceStatus } from "../../../modules/lending/rules.ts";
import { RoomIcon } from "../../room-icon.tsx";
import { statusInWords } from "../../words.ts";
import { reporter } from "../gate.ts";
import { dateRange, inReportDateRange, matchesReportSearch, reportHref, reportPage, textParam, type ReportParams } from "../query.ts";
import { ReportDates, ReportFilters, ReportHeader, ReportResults, ReportSearch, ReportSelect, ReportTime } from "../report-ui.tsx";
import { EventUnitHistory, SlipSummary, slipStatuses } from "../slip-list.tsx";

export const metadata = { title: "Reports by event" };
const path = "/reports/event";

export default async function EventReportPage({ searchParams }: { searchParams: Promise<ReportParams> }) {
  await reporter();
  const params = await searchParams;
  const eventId = textParam(params.event);
  const event = eventId ? await eventById(eventId) : undefined;
  const q = textParam(params.q);
  const dates = dateRange(params);
  const browse = { q, ...dates };

  if (event) {
    const grouped = await slipsForEvent(event.uuid);
    const departments = [...new Set(grouped.map((slip) => slip.department))].sort();
    const department = departments.find((value) => value === params.department) ?? "";
    const status = slipStatuses.find((value) => value === params.status) ?? "";
    const result = reportPage(grouped.filter((slip) =>
      (!department || slip.department === department) &&
      (!status || deriveIssuanceStatus(slip.lines) === status))
      .sort((first, second) => second.issuedAt.localeCompare(first.issuedAt) || first.id.localeCompare(second.id)), params.records, 10);
    const directory = { ...browse, page: textParam(params.page) };
    const context = { ...directory, event: event.id };

    return (
      <>
        <ReportHeader title="Reports by event" current={path} />
        <section className="report-subject" aria-label="Selected event">
          <div><h2>{event.name}</h2><p><ReportTime value={event.startsAt} /></p></div>
          <Link href={reportHref(path, directory)}>Back to events</Link>
        </section>
        <ReportFilters path={path} title="Filter issuances" clear={department || status ? reportHref(path, context) : undefined}>
          {Object.entries(context).map(([key, value]) => value && <input key={key} type="hidden" name={key} value={value} />)}
          <ReportSelect name="department" label="Department" value={department} options={[["", "All departments"], ...departments.map((value) => [value, value] as const)]} />
          <ReportSelect name="status" label="Issuance status" value={status} options={[["", "Any status"], ...slipStatuses.map((value) => [value, statusInWords(value)] as const)]} />
        </ReportFilters>
        <ReportResults {...result} title="Event issuances" countLabel={`${result.range} ${result.total === 1 ? "issuance" : "issuances"}`}
          empty={result.total ? undefined : grouped.length ? "No issuances match these filters." : "No units have been issued for this event."}
          href={(records) => reportHref(path, { ...context, department, status, records })}>
          <ul className="report-slips" role="list">
            {result.rows.map((slip) => (
              <SlipSummary key={slip.id} slip={slip} issuer={slip.issuerName}>
                <EventUnitHistory slip={slip} open={result.total === 1} />
              </SlipSummary>
            ))}
          </ul>
        </ReportResults>
      </>
    );
  }

  const events = await listEvents();
  const invalidRange = dates.from && dates.to && dates.from > dates.to;
  const result = reportPage(events.filter((item) => matchesReportSearch(q, item.name) && inReportDateRange(item.startsAt, dates))
    .sort((first, second) => second.startsAt.localeCompare(first.startsAt) || first.name.localeCompare(second.name) || first.id.localeCompare(second.id)), params.page);

  return (
    <>
      <ReportHeader title="Reports by event" current={path} />
      {eventId && <p className="note" role="alert">That event is unavailable. Find another event below.</p>}
      <ReportFilters path={path} title="Find an event" clear={q || dates.from || dates.to ? path : undefined}>
        <ReportSearch value={q} placeholder="Event name" />
        <ReportDates {...dates} label="Event date" />
      </ReportFilters>
      <ReportResults {...result} title="Events" countLabel={`${result.range} ${result.total === 1 ? "event" : "events"}`}
        empty={result.total ? undefined : invalidRange ? "The From date must be on or before the To date." : events.length ? "No events match these filters." : "No events are recorded yet."}
        href={(page) => reportHref(path, { ...browse, page })}>
        <ul className="report-directory" role="list">
          {result.rows.map((item) => (
            <li key={item.id}>
              <Link href={reportHref(path, { ...browse, page: result.page, event: item.id })}>
                <strong>{item.name}</strong><span><ReportTime value={item.startsAt} /></span><RoomIcon name="right" />
              </Link>
            </li>
          ))}
        </ul>
      </ReportResults>
    </>
  );
}
