import Link from "next/link";
import { listOutstandingLines } from "../../../modules/db/lending.ts";
import { reporter } from "../gate.ts";
import { dateRange, inReportDateRange, matchesReportSearch, reportHref, reportPage, textParam, type ReportParams } from "../query.ts";
import { ReportDates, ReportFilters, ReportHeader, ReportResults, ReportSearch, ReportSelect, ReportTime } from "../report-ui.tsx";

export const metadata = { title: "Still out" };
const path = "/reports/outstanding";

export default async function OutstandingReportPage({ searchParams }: { searchParams: Promise<ReportParams> }) {
  await reporter();
  const [params, open] = await Promise.all([searchParams, listOutstandingLines()]);
  const q = textParam(params.q);
  const dates = dateRange(params);
  const sort = params.sort === "newest" ? "newest" : "";
  const departments = [...new Set(open.map((row) => row.department))].sort();
  const department = textParam(params.department);
  if (department && !departments.includes(department)) departments.push(department);
  const filtered = open.filter((row) =>
    (!department || row.department === department) &&
    inReportDateRange(row.issuedAt, dates) &&
    matchesReportSearch(
      q,
      row.sticker,
      row.unitName,
      row.slipId,
      row.accountable,
      row.department,
      row.eventName,
      !row.eventName ? "No event" : undefined,
    ),
  ).sort((first, second) => {
    const a = first.issuedAt;
    const b = second.issuedAt;
    return (sort === "newest" ? b.localeCompare(a) : a.localeCompare(b))
      || first.slipId.localeCompare(second.slipId, undefined, { numeric: true })
      || first.sticker.localeCompare(second.sticker);
  });
  const result = reportPage(filtered, params.page);
  const invalidRange = dates.from && dates.to && dates.from > dates.to;
  const hasFilters = q || department || dates.from || dates.to || sort;

  return (
    <>
      <ReportHeader title="Still out" current={path} />
      <ReportFilters path={path} title="Find outstanding units" clear={hasFilters ? path : undefined}>
        <ReportSearch value={q} placeholder="Sticker, issuance, event, or accountable person" />
        <ReportSelect name="department" label="Department" value={department} options={[["", "All departments"], ...departments.map((value) => [value, value] as const)]} />
        <ReportDates {...dates} label="Issued" />
        <ReportSelect name="sort" label="Order" value={sort} options={[["", "Oldest first"], ["newest", "Newest first"]]} />
      </ReportFilters>
      <ReportResults {...result} title="Outstanding units" countLabel={`${result.range} ${result.total === 1 ? "unit" : "units"}`}
        empty={result.total ? undefined : invalidRange ? "The From date must be on or before the To date." : open.length ? "No outstanding units match these filters." : "All issued units are back."}
        href={(page) => reportHref(path, { q, department, ...dates, sort, page })}>
        <table className="ledger report-ledger" role="table" aria-label="Outstanding units">
          <thead role="rowgroup"><tr role="row">
            <th scope="col" role="columnheader">Unit</th>
            <th scope="col" role="columnheader">Issuance</th>
            <th scope="col" role="columnheader">Department</th>
            <th scope="col" role="columnheader">Accountable</th>
            <th scope="col" role="columnheader">Issued</th>
            <th scope="col" role="columnheader">Event</th>
          </tr></thead>
          <tbody role="rowgroup">
            {result.rows.map((row) => (
              <tr key={`${row.slipId}-${row.sticker}`} role="row">
                <td className="report-main-cell" role="cell">
                  <Link className="report-unit-link" href={`/inventory/${row.sticker}`}>
                    <span className="code">{row.sticker}</span> {row.unitName}
                  </Link>
                </td>
                <td data-label="Issuance" role="cell"><Link href={`/issuance/${row.slipId}`}>#{row.slipId}</Link></td>
                <td data-label="Department" role="cell">{row.department}</td>
                <td data-label="Accountable" role="cell">{row.accountable}</td>
                <td data-label="Issued" role="cell"><ReportTime value={row.issuedAt} /></td>
                <td data-label="Event" role="cell">{row.eventId && row.eventName
                  ? <Link href={reportHref("/reports/event", { event: row.eventId })}>{row.eventName}</Link>
                  : row.eventName ?? "No event"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </ReportResults>
    </>
  );
}
