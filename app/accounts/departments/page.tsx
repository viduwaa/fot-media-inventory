import Link from "next/link";
import { deskYear, listDepartments, listHeadTerms, listPeople } from "../../../modules/db/identity.ts";
import { mayAddDepartment } from "../../../modules/identity/permissions.ts";
import { RoomIcon } from "../../room-icon.tsx";
import { ruleInWords } from "../../words.ts";
import { AccountFeedback, AccountFilters, AccountResults, AccountsHeader } from "../account-ui.tsx";
import { accountManager } from "../gate.ts";
import { accountPage, accountsHref, accountText, matchesPerson, type AccountParams } from "../query.ts";

export const metadata = { title: "Departments" };
const path = "/accounts/departments";

export default async function DepartmentsPage({ searchParams }: { searchParams: Promise<AccountParams> }) {
  const person = await accountManager();
  const canAdd = mayAddDepartment(person.office);
  const [params, departments, headTerms, people] = await Promise.all([
    searchParams,
    listDepartments({ activeOnly: false }),
    listHeadTerms(),
    listPeople(),
  ]);
  const q = accountText(params.q);
  const saved = accountText(params.saved);
  const added = accountText(params.added);
  const error = accountText(params.error);
  const currentYear = deskYear();
  const peopleById = new Map(people.map((item) => [item.id, item]));
  const currentHeads = new Map(
    headTerms
      .filter((term) => term.year === currentYear)
      .map((term) => [term.departmentId, peopleById.get(term.personId)]),
  );
  const addedDepartment = added ? departments.find((item) => item.id === added) : undefined;
  const rows = departments
    .map((department) => ({
      department,
      head: currentHeads.get(department.id),
      memberCount: department.memberIds.length,
    }))
    .filter(({ department, head }) =>
      !q
      || department.name.toLowerCase().includes(q.toLowerCase())
      || (head !== undefined && matchesPerson(q, head.name, head.registrationNumber)),
    )
    .sort((first, second) => first.department.name.localeCompare(second.department.name));
  const result = accountPage(rows, params.page);

  return (
    <>
      <AccountsHeader
        area="departments"
        action={
          canAdd ? (
            <Link className="primary" href="/accounts/departments/new">
              <RoomIcon name="plus" /> Add department
            </Link>
          ) : undefined
        }
      />
      <AccountFeedback
        error={error ? ruleInWords(error) : undefined}
        message={
          saved === "department"
            ? addedDepartment
              ? `Added ${addedDepartment.name}. Appoint a head for ${currentYear} before issuing gear.`
              : `Department added. Appoint a head for ${currentYear} before issuing gear.`
            : undefined
        }
      />
      <AccountFilters path={path} title="Find departments" clear={q ? path : undefined}>
        <label className="account-search">
          <span>Search</span>
          <input type="search" name="q" defaultValue={q} placeholder="Department or head name" />
        </label>
      </AccountFilters>
      <AccountResults
        title="Department directory"
        range={`${result.range} ${result.total === 1 ? "department" : "departments"}`}
        page={result.page}
        pageCount={result.pageCount}
        href={(page) => accountsHref(path, { q, page })}
        empty={result.total ? undefined : departments.length ? "No departments match this search." : "No departments are recorded."}
      >
        <table className="ledger account-ledger" role="table" aria-label="Departments">
          <thead role="rowgroup">
            <tr role="row">
              <th scope="col" role="columnheader">Department</th>
              <th scope="col" role="columnheader">Head ({currentYear})</th>
              <th scope="col" role="columnheader">Roster</th>
              <th scope="col" role="columnheader">Action</th>
            </tr>
          </thead>
          <tbody role="rowgroup">
            {result.rows.map(({ department, head, memberCount }) => (
              <tr key={department.id} role="row">
                <td className="account-main-cell" role="cell">
                  <strong>{department.name}</strong>
                </td>
                <td data-label={`Head (${currentYear})`} role="cell">
                  {head ? (
                    <>
                      <span>{head.name}</span>
                      {head.registrationNumber && <span className="account-subline">{head.registrationNumber}</span>}
                    </>
                  ) : (
                    <span className="account-state" data-state="vacant">Unfilled</span>
                  )}
                </td>
                <td data-label="Roster" role="cell">
                  {memberCount} {memberCount === 1 ? "member" : "members"}
                </td>
                <td className="account-action-cell" role="cell">
                  <Link
                    className="account-row-link"
                    href={accountsHref("/accounts/appointments/edit", { department: department.id, year: currentYear })}
                  >
                    {head ? "Change head" : "Appoint head"}
                    <span className="vh"> for {department.name}</span>
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </AccountResults>
    </>
  );
}
