import Link from "next/link";
import { deskYear, listDepartments, listHeadTerms, listPeople } from "../../../modules/db/identity.ts";
import { RoomIcon } from "../../room-icon.tsx";
import { AccountFeedback, AccountFilters, AccountResults, AccountSearch, AccountsHeader } from "../account-ui.tsx";
import { accountManager } from "../gate.ts";
import { accountPage, accountsHref, accountText, accountYear, listContext, matchesPerson, type AccountParams } from "../query.ts";

export const metadata = { title: "Head appointments" };
const path = "/accounts/appointments";

export default async function AppointmentsPage({ searchParams }: { searchParams: Promise<AccountParams> }) {
  await accountManager();
  const [params, departments, headTerms, people] = await Promise.all([
    searchParams,
    listDepartments({ activeOnly: false }),
    listHeadTerms(),
    listPeople(),
  ]);
  const currentYear = deskYear();
  const year = params.year === "all" ? "all" : accountYear(params.year) ?? currentYear;
  const department = departments.find((item) => item.id === params.department)?.id ?? "";
  const q = accountText(params.q);
  const peopleById = new Map(people.map((person) => [person.id, person]));
  const departmentNames = new Map(departments.map((item) => [item.id, item.name]));
  const years = [...new Set([currentYear, year === "all" ? currentYear : year, ...headTerms.map((term) => term.year)])].sort((a, b) => b - a);
  const yearTerms = year === "all" ? new Map() : new Map(headTerms.filter((term) => term.year === year).map((term) => [term.departmentId, term.personId]));
  const terms = year === "all" ? headTerms : departments.map((item) => ({
    departmentId: item.id,
    personId: yearTerms.get(item.id) ?? "",
    year,
  }));
  const ordered = terms
    .filter((term) => !department || term.departmentId === department)
    .map((term) => ({ ...term, name: departmentNames.get(term.departmentId) ?? term.departmentId, head: peopleById.get(term.personId) }))
    .filter(({ head }) => !q || (head && matchesPerson(q, head.name, head.registrationNumber)))
    .sort((first, second) => second.year - first.year || first.name.localeCompare(second.name));
  const result = accountPage(ordered, params.page);
  const filters = { year: year === currentYear ? "" : year, department, q };
  const back = listContext({ ...filters, page: result.page });
  const editHref = (departmentId: string, termYear: number) => accountsHref("/accounts/appointments/edit", {
    department: departmentId, year: termYear, back,
  });

  return (
    <>
      <AccountsHeader area="appointments" action={
        <Link className="primary" href={editHref(department, year === "all" ? currentYear : year)}>
          <RoomIcon name="plus" /> Appoint head
        </Link>} />
      <AccountFeedback message={params.saved === "head" ? "Department head appointment saved." : undefined} />
      <AccountFilters path={path} title="Find appointments" clear={q || department || year !== currentYear ? path : undefined}>
        <AccountSearch value={q} label="Search by head" />
        <label><span>Department</span><select name="department" defaultValue={department}>
          <option value="">All departments</option>
          {departments.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select></label>
        <label><span>Year</span><select name="year" defaultValue={year}>
          <option value="all">All years</option>
          {years.map((value) => <option value={value} key={value}>{value}{value === currentYear ? " (current)" : ""}</option>)}
        </select></label>
      </AccountFilters>
      <AccountResults title={year === "all" ? "Appointment history" : `${year} appointments`}
        range={`${result.range} ${year === "all" ? (result.total === 1 ? "appointment" : "appointments") : (result.total === 1 ? "department" : "departments")}`}
        page={result.page} pageCount={result.pageCount} href={(page) => accountsHref(path, { ...filters, page })}
        empty={result.total ? undefined : "No appointments match these filters."}>
        <table className="ledger account-ledger" role="table" aria-label="Department head appointments">
          <thead role="rowgroup"><tr role="row">
            <th scope="col" role="columnheader">Department</th>
            <th scope="col" role="columnheader">Year</th>
            <th scope="col" role="columnheader">Department head</th>
            <th scope="col" role="columnheader">Status</th>
            <th scope="col" role="columnheader">Action</th>
          </tr></thead>
          <tbody role="rowgroup">
            {result.rows.map((term) => {
              const state = !term.personId ? "vacant" : term.year === currentYear ? "current" : term.year > currentYear ? "future" : "past";
              const label = state === "vacant" ? "Unfilled" : state === "current" ? "Current" : state === "future" ? "Future" : "Past";
              return (
                <tr key={`${term.departmentId}-${term.year}`} role="row">
                  <td className="account-main-cell" role="cell"><strong>{term.name}</strong></td>
                  <td data-label="Year" role="cell">{term.year}</td>
                  <td data-label="Department head" role="cell">
                    <span>{term.head?.name ?? (term.personId ? "Unknown person" : "—")}</span>
                    {term.head?.registrationNumber && <span className="account-subline">{term.head.registrationNumber}</span>}
                  </td>
                  <td data-label="Status" role="cell"><span className="account-state" data-state={state}>{label}</span></td>
                  <td className="account-action-cell" role="cell">
                    <Link className="account-row-link" href={editHref(term.departmentId, term.year)}>
                      {term.personId ? "Change head" : "Appoint head"}<span className="vh"> for {term.name}, {term.year}</span>
                    </Link>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </AccountResults>
    </>
  );
}
