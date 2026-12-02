import { redirect } from "next/navigation";
import {
  departmentById,
  deskActions,
  deskYear,
  listDepartments,
  listHeadTerms,
  listPeople,
} from "../../modules/db/identity.ts";
import { personAtDesk } from "../session.ts";
import { IssueTrail } from "../trail.tsx";
import { chooseDepartment } from "./actions.ts";
import { readIssueDraft } from "./draft.ts";

export const metadata = { title: "Issue" };

export default async function IssueDepartmentPage({
  searchParams,
}: {
  searchParams: Promise<{ edit?: string }>;
}) {
  const person = await personAtDesk();
  if (!deskActions(person.office).issue) redirect("/board");
  const [draft, departments, terms, people] = await Promise.all([
    readIssueDraft(),
    listDepartments({ activeOnly: true }),
    listHeadTerms(),
    listPeople(),
  ]);
  const current = draft.departmentId ? await departmentById(draft.departmentId) : undefined;
  const editing = (await searchParams).edit === "review";
  const currentYear = deskYear();
  const peopleById = new Map(people.map((item) => [item.id, item]));
  const headByDept = new Map(
    terms
      .filter((term) => term.year === currentYear)
      .map((term) => [term.departmentId, peopleById.get(term.personId)]),
  );

  return (
    <>
      <header className="work-header">
        <div>
          <h1>Choose a department</h1>
          <p className="lead">
            The current head is accountable for the gear.
            {current ? ` ${current.name} is selected.` : ""}
          </p>
        </div>
      </header>
      <IssueTrail current="department" />
      <ul className="roster">
        {departments.map((department) => {
          const head = headByDept.get(department.id);
          return (
            <li key={department.id}>
              {head ? (
                <form action={chooseDepartment.bind(null, department.id, editing)}>
                  <button type="submit">
                    <span className="name">{department.name}</span>
                    <span className="office">{head.name}</span>
                  </button>
                </form>
              ) : (
                <div className="roster-note">
                  <p className="name">{department.name}</p>
                  <p className="note">No current head. Issuing stops here.</p>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}
