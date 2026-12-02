import Link from "next/link";
import { deskYear, listDepartments, listHeadTerms, listPeople } from "../../modules/db/identity.ts";
import type { Office } from "../../modules/db/types.ts";
import { RoomIcon } from "../room-icon.tsx";
import { officeInWords, ruleInWords } from "../words.ts";
import { AccountFeedback, AccountFilters, AccountResults, AccountSearch, AccountsHeader } from "./account-ui.tsx";
import { accountManager } from "./gate.ts";
import { accountPage, accountsHref, accountText, listContext, matchesPerson, type AccountParams } from "./query.ts";

export const metadata = { title: "Accounts" };
const offices = ["technical_officer", "president", "vice_president", "department_head", "board_member"] as const satisfies readonly Office[];

export default async function AccountsPage({ searchParams }: { searchParams: Promise<AccountParams> }) {
  await accountManager();
  const [params, departments, headTerms, people] = await Promise.all([
    searchParams,
    listDepartments({ activeOnly: false }),
    listHeadTerms(),
    listPeople(),
  ]);
  const q = accountText(params.q);
  const role = offices.find((value) => value === params.role) ?? "";
  const status = params.status === "needs_password" || params.status === "password_set" ? params.status : "";
  const year = deskYear();
  const departmentNames = new Map(departments.map((department) => [department.id, department.name]));
  const currentHeads = new Map(headTerms.filter((term) => term.year === year)
    .map((term) => [term.personId, departmentNames.get(term.departmentId)]));
  const accounts = people.filter((person) => person.office !== null);
  const matches = accounts.filter((person) =>
    matchesPerson(q, person.name, person.registrationNumber) &&
    (!role || person.office === role || (role === "department_head" && currentHeads.has(person.id))) &&
    (!status || (status === "password_set" ? Boolean(person.passwordHash) : !person.passwordHash)),
  ).sort((first, second) => first.name.localeCompare(second.name) || first.registrationNumber.localeCompare(second.registrationNumber) || first.id.localeCompare(second.id));
  const result = accountPage(matches, params.page);
  const filters = { q, role, status };
  const back = listContext({ ...filters, page: result.page });
  const error = accountText(params.error);

  return (
    <>
      <AccountsHeader area="directory" action={<Link className="primary" href="/accounts/new"><RoomIcon name="plus" /> Create account</Link>} />
      <AccountFeedback error={error ? ruleInWords(error) : undefined}
        message={params.saved === "account" ? "Account created." : params.saved === "password" ? "First password set." : undefined} />
      <AccountFilters path="/accounts" title="Find accounts" clear={q || role || status ? "/accounts" : undefined}>
        <AccountSearch value={q} />
        <label><span>Role</span><select name="role" defaultValue={role}>
          <option value="">All roles</option>
          {offices.map((office) => <option key={office} value={office}>{officeInWords(office)}</option>)}
        </select></label>
        <label><span>Password status</span><select name="status" defaultValue={status}>
          <option value="">Any status</option>
          <option value="needs_password">Needs password</option>
          <option value="password_set">Password set</option>
        </select></label>
      </AccountFilters>
      <AccountResults title="Account directory" range={`${result.range} ${result.total === 1 ? "account" : "accounts"}`}
        page={result.page} pageCount={result.pageCount} href={(page) => accountsHref("/accounts", { ...filters, page })}
        empty={result.total ? undefined : accounts.length ? "No accounts match these filters." : "No accounts are recorded."}>
        <table className="ledger account-ledger" role="table" aria-label="Accounts">
          <thead role="rowgroup"><tr role="row">
            <th scope="col" role="columnheader">Name</th>
            <th scope="col" role="columnheader">Registration number</th>
            <th scope="col" role="columnheader">Role</th>
            <th scope="col" role="columnheader">Password</th>
          </tr></thead>
          <tbody role="rowgroup">
            {result.rows.map((person) => {
              const department = currentHeads.get(person.id);
              return (
                <tr key={person.id} role="row">
                  <td className="account-main-cell" role="cell"><strong>{person.name}</strong></td>
                  <td data-label="Registration number" role="cell"><span className="code">{person.registrationNumber || "Not recorded"}</span></td>
                  <td data-label="Role" role="cell">
                    <span>{officeInWords(person.office)}</span>
                    {department && <span className="account-subline">{person.office === "department_head" ? department : `Head of ${department}`}</span>}
                  </td>
                  <td data-label="Password" role="cell">
                    {person.passwordHash ? <span className="account-state" data-state="current">Password set</span> : (
                      <Link className="account-row-link" href={accountsHref("/accounts/password", { person: person.id, back })}>
                        Set first password<span className="vh"> for {person.name}</span>
                      </Link>
                    )}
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
