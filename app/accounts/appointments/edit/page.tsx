import Link from "next/link";
import {
  deskYear,
  headIdOf,
  listDepartments,
  listHeadTerms,
  listPeople,
  personById,
} from "../../../../modules/db/identity.ts";
import type { Department, HeadTerm, Person } from "../../../../modules/db/types.ts";
import { appointHeadChange, mayHoldHeadOffice } from "../../../../modules/identity/accounts.ts";
import { officeInWords, ruleInWords } from "../../../words.ts";
import { AccountFeedback, AccountFilters, AccountResults, AccountSearch } from "../../account-ui.tsx";
import { appointHead } from "../../actions.ts";
import { accountManager } from "../../gate.ts";
import { accountPage, accountsHref, accountText, accountYear, matchesPerson, returnToAccounts, type AccountParams } from "../../query.ts";

export const metadata = { title: "Appoint department head" };
const path = "/accounts/appointments/edit";

export default async function AppointHeadPage({ searchParams }: { searchParams: Promise<AccountParams> }) {
  await accountManager();
  const [params, departments, headTerms, people] = await Promise.all([
    searchParams,
    listDepartments({ activeOnly: false }),
    listHeadTerms(),
    listPeople(),
  ]);
  const currentYear = deskYear();
  const yearInput = accountText(params.year);
  const year = yearInput ? accountYear(params.year) : currentYear;
  const department = departments.find((item) => item.id === params.department);
  const q = accountText(params.q);
  const back = accountText(params.back);
  const selected = accountText(params.person);
  const candidate = selected ? await personById(selected) : undefined;
  const error = accountText(params.error);
  const currentId = department && year ? await headIdOf(department.id, year) : null;
  const existing = currentId ? await personById(currentId) : undefined;
  const lookup = { department: department?.id ?? "", year: year ?? yearInput, q, back };
  const browse = accountsHref(path, { ...lookup, page: accountText(params.page) });

  return (
    <>
      <header className="work-header accounts-heading">
        <h1>Appoint department head</h1>
        <Link className="back" href={returnToAccounts("/accounts/appointments", back)}>Back to appointments</Link>
      </header>
      <AccountFeedback error={error ? ruleInWords(error) : undefined} />
      {department && year && selected ? (
        <section className="account-panel account-review" aria-labelledby="appointment-review">
          <header className="account-results-head"><h2 id="appointment-review">Review appointment</h2>
            <Link href={browse}>Change selection</Link>
          </header>
          <dl className="account-review-facts">
            <div><dt>Department</dt><dd>{department.name}</dd></div>
            <div><dt>Year</dt><dd>{year} ({year === currentYear ? "current" : year > currentYear ? "future" : "past"})</dd></div>
            <div><dt>Recorded head</dt><dd>{existing?.name ?? (currentId ? "Unknown person" : "No appointment")}</dd></div>
            <div><dt>Proposed head</dt><dd>{candidate?.name ?? "Person unavailable"}
              {candidate?.registrationNumber && <span className="account-subline">{candidate.registrationNumber}</span>}</dd></div>
          </dl>
          <AppointmentReview
            headTerms={headTerms}
            departments={departments}
            people={people}
            departmentId={department.id}
            year={year}
            currentYear={currentYear}
            currentId={currentId}
            personId={selected}
            q={q}
            back={back}
          />
        </section>
      ) : (
        <>
          <AccountFilters path={path} title="Find an eligible person">
            {back && <input type="hidden" name="back" value={back} />}
            <label><span>Department</span><select name="department" required defaultValue={department?.id ?? ""}>
              <option value="">Choose a department</option>
              {departments.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}
            </select></label>
            <label><span>Appointment year</span>
              <input type="number" name="year" required min={2000} max={2100} defaultValue={yearInput || currentYear} />
            </label>
            <AccountSearch value={q} />
          </AccountFilters>
          {!year ? <p className="note" role="alert">{ruleInWords("year is required")}</p>
            : department ? (
              <CandidateList
                headTerms={headTerms}
                people={people}
                departmentId={department.id}
                year={year}
                query={q}
                back={back}
                page={params.page}
              />
            ) : <p className="note">Choose a department and year to see eligible people.</p>}
        </>
      )}
    </>
  );
}

function CandidateList({ headTerms, people, departmentId, year, query, back, page }: {
  headTerms: HeadTerm[]; people: Person[]; departmentId: string; year: number; query: string; back: string; page: AccountParams[string];
}) {
  const elsewhere = new Set(headTerms.filter((term) => term.year === year && term.departmentId !== departmentId)
    .map((term) => term.personId));
  const matches = people.filter((person) =>
    mayHoldHeadOffice(person.office) && !elsewhere.has(person.id) && matchesPerson(query, person.name, person.registrationNumber),
  ).sort((first, second) => first.name.localeCompare(second.name) || first.registrationNumber.localeCompare(second.registrationNumber) || first.id.localeCompare(second.id));
  const result = accountPage(matches, page);
  const filters = { department: departmentId, year, q: query, back };
  return (
    <AccountResults title="Eligible people" range={`${result.range} ${result.total === 1 ? "person" : "people"}`}
      page={result.page} pageCount={result.pageCount}
      href={(next) => accountsHref(path, { ...filters, page: next })}
      empty={result.total ? undefined : "No eligible people match this search."}>
      <ul className="account-candidates" role="list">
        {result.rows.map((person) => (
          <li key={person.id}>
            <Link href={accountsHref(path, { ...filters, page: result.page, person: person.id })}>
              <strong>{person.name}</strong>
              <span>{person.registrationNumber || "Registration not recorded"}</span>
              <span className="account-subline">{officeInWords(person.office)}</span>
              <span className="account-row-link">Review<span className="vh"> appointment for {person.name}</span></span>
            </Link>
          </li>
        ))}
      </ul>
    </AccountResults>
  );
}

function AppointmentReview({ headTerms, departments, people, departmentId, year, currentYear, currentId, personId, q, back }: {
  headTerms: HeadTerm[]; departments: Department[]; people: Person[];
  departmentId: string; year: number; currentYear: number; currentId: string | null;
  personId: string; q: string; back: string;
}) {
  const decision = appointHeadChange({ terms: headTerms, departments, people, departmentId, personId, year, currentYear });
  if (!decision.ok) return <p className="account-empty" role="alert">{ruleInWords(decision.reason)}</p>;
  if (currentId === personId) return <p className="account-empty">This person already holds the appointment for {year}.</p>;

  return (
    <form className="account-review-form" action={appointHead.bind(null, departmentId, year, personId, currentId, q, back)}>
      <p>{year === currentYear
        ? "This updates the current head and department roster."
        : `This changes the appointment record for ${year} only.`}</p>
      <button type="submit" className="primary">{currentId ? "Confirm replacement" : "Confirm appointment"}</button>
    </form>
  );
}
