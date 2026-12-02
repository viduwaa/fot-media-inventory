import Link from "next/link";
import { listPeople, personById } from "../../../modules/db/identity.ts";
import { listSlipsForPerson } from "../../../modules/db/lending.ts";
import { RoomIcon } from "../../room-icon.tsx";
import { reporter } from "../gate.ts";
import { matchesReportSearch, reportHref, reportPage, textParam, type ReportParams } from "../query.ts";
import { ReportFilters, ReportHeader, ReportResults, ReportSearch, ReportSelect } from "../report-ui.tsx";
import { SlipSummary } from "../slip-list.tsx";

export const metadata = { title: "Reports by person" };
const path = "/reports/member";
const relationships = [["", "Any relationship"], ["attended", "Attended"], ["accountable", "Accountable"]] as const;

export default async function MemberReportPage({ searchParams }: { searchParams: Promise<ReportParams> }) {
  await reporter();
  const params = await searchParams;
  const personId = textParam(params.person);
  const subject = personId ? await personById(personId) : undefined;
  const q = textParam(params.q);

  if (subject) {
    const { attended, accountable } = await listSlipsForPerson(subject.id);
    const attendedIds = new Set(attended.map((slip) => slip.id));
    const accountableIds = new Set(accountable.map((slip) => slip.id));
    const history = [...new Map([...attended, ...accountable].map((slip) => [slip.id, slip])).values()];
    const departments = [...new Set(history.map((slip) => slip.department))].sort();
    const department = departments.find((value) => value === params.department) ?? "";
    const relationship = relationships.find(([value]) => value === params.relationship)?.[0] ?? "";
    const result = reportPage(history.filter((slip) =>
      (!department || slip.department === department) &&
      (relationship === "attended" ? attendedIds.has(slip.id) : relationship === "accountable" ? accountableIds.has(slip.id) : true))
      .sort((first, second) => second.issuedAt.localeCompare(first.issuedAt) || first.id.localeCompare(second.id)), params.records, 10);
    const directory = { q, page: textParam(params.page) };
    const context = { ...directory, person: subject.id };

    return (
      <>
        <ReportHeader title="Reports by person" current={path} />
        <section className="report-subject" aria-label="Selected person">
          <div><h2>{subject.name}</h2>{subject.registrationNumber && <p>{subject.registrationNumber}</p>}</div>
          <Link href={reportHref(path, directory)}>Back to people</Link>
        </section>
        <ReportFilters path={path} title="Filter history" clear={department || relationship ? reportHref(path, context) : undefined}>
          {Object.entries(context).map(([key, value]) => value && <input key={key} type="hidden" name={key} value={value} />)}
          <ReportSelect name="relationship" label="Relationship" value={relationship} options={relationships} />
          <ReportSelect name="department" label="Department" value={department} options={[["", "All departments"], ...departments.map((value) => [value, value] as const)]} />
        </ReportFilters>
        <ReportResults {...result} title="Issuance history" countLabel={`${result.range} ${result.total === 1 ? "issuance" : "issuances"}`}
          empty={result.total ? undefined : history.length ? "No issuances match these filters." : "This person is not listed on any issuances."}
          href={(records) => reportHref(path, { ...context, department, relationship, records })}>
          <ul className="report-slips" role="list">
            {result.rows.map((slip) => {
              const relation = attendedIds.has(slip.id)
                ? accountableIds.has(slip.id) ? "Attended and accountable" : "Attended"
                : "Accountable";
              return (
                <SlipSummary
                  key={slip.id}
                  slip={slip}
                  relation={relation}
                  event={slip.eventId && slip.event ? { id: slip.eventId, name: slip.event } : undefined}
                >
                  {slip.lines.length > 0 && (
                    <details className="report-slip-details">
                      <summary>Equipment on issuance ({slip.lines.length})</summary>
                      <ul className="report-unit-list" role="list">
                        {slip.lines.map((line) => (
                          <li key={line.sticker}>
                            <Link className="report-unit-link" href={`/inventory/${line.sticker}`}>
                              <span className="code">{line.sticker}</span> {line.unitName}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}
                </SlipSummary>
              );
            })}
          </ul>
        </ReportResults>
      </>
    );
  }

  const people = await listPeople();
  const result = reportPage(people.filter((person) => matchesReportSearch(q, person.name, person.registrationNumber))
    .sort((first, second) => first.name.localeCompare(second.name) || first.registrationNumber.localeCompare(second.registrationNumber) || first.id.localeCompare(second.id)), params.page);

  return (
    <>
      <ReportHeader title="Reports by person" current={path} />
      {personId && <p className="note" role="alert">That person is unavailable. Find another person below.</p>}
      <ReportFilters path={path} title="Find a person" submit="Search" clear={q ? path : undefined}>
        <ReportSearch value={q} placeholder="Name or registration number" />
      </ReportFilters>
      <ReportResults {...result} title="People" countLabel={`${result.range} ${result.total === 1 ? "person" : "people"}`}
        empty={result.total ? undefined : people.length ? "No people match this search." : "No people are recorded yet."}
        href={(page) => reportHref(path, { q, page })}>
        <ul className="report-directory" role="list">
          {result.rows.map((person) => (
            <li key={person.id}>
              <Link href={reportHref(path, { q, page: result.page, person: person.id })}>
                <strong>{person.name}</strong><span>{person.registrationNumber || "Registration not recorded"}</span><RoomIcon name="right" />
              </Link>
            </li>
          ))}
        </ul>
      </ReportResults>
    </>
  );
}
