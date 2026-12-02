import Link from "next/link";
import { listPeople } from "../../modules/db/identity.ts";
import { paginate } from "../list-pagination.ts";
import { matchesPerson } from "../person-search.ts";
import { RoomIcon } from "../room-icon.tsx";
import { ruleInWords } from "../words.ts";
import { memberRoster } from "./gate.ts";
import { membersHref, memberText, type MemberParams } from "./query.ts";

export const metadata = { title: "Members" };

export default async function MembersPage({ searchParams }: { searchParams: Promise<MemberParams> }) {
  const [{ department }, params, people] = await Promise.all([
    memberRoster(),
    searchParams,
    listPeople(),
  ]);
  const q = memberText(params.q);
  const memberIds = new Set(department.memberIds);
  const roster = people.filter((person) => memberIds.has(person.id));
  const added = roster.find((person) => person.id === params.added);
  const error = memberText(params.error);
  const filtered = roster.filter((person) => matchesPerson(q, person.name, person.registrationNumber))
    .sort((a, b) => a.name.localeCompare(b.name)
      || a.registrationNumber.localeCompare(b.registrationNumber) || a.id.localeCompare(b.id));
  const result = paginate(filtered, params.page);
  const addHref = membersHref("/members/new", { q, page: result.page });

  return (
    <>
      <header className="work-header members-heading">
        <div><h1>Members</h1><p className="lead">{department.name} roster</p></div>
        <Link className="primary" href={addHref}><RoomIcon name="plus" /> Add member</Link>
      </header>
      {error && <p className="note" role="alert">{ruleInWords(error)}</p>}
      {added && <p className="note members-confirmation" role="status">Added <strong>{added.name}</strong> to {department.name}.</p>}
      <form className="members-panel members-search" action="/members" method="get" role="search" aria-labelledby="members-search-title" key={q}>
        <h2 id="members-search-title"><RoomIcon name="search" /> Find a member</h2>
        <div className="members-search-controls">
          <label><span>Search</span>
            <input type="search" name="q" defaultValue={q} placeholder="Name or registration number" />
          </label>
          <button className="primary" type="submit">Search</button>
          {q && <Link className="back" href="/members">Clear search</Link>}
        </div>
      </form>
      <section className="members-panel" aria-labelledby="members-list-title">
        <header className="members-results-head">
          <h2 id="members-list-title">Department roster</h2>
          <p>{result.range} {result.total === 1 ? "member" : "members"}</p>
        </header>
        {result.total ? (
          <table className="ledger members-ledger" role="table" aria-labelledby="members-list-title">
            <thead role="rowgroup"><tr role="row">
              <th scope="col" role="columnheader">Name</th><th scope="col" role="columnheader">Registration number</th>
            </tr></thead>
            <tbody role="rowgroup">
              {result.rows.map((member) => (
                <tr key={member.id} role="row">
                  <td className="members-name" role="cell"><strong>{member.name}</strong></td>
                  <td data-label="Registration number" role="cell">
                    {member.registrationNumber
                      ? <span className="code">{member.registrationNumber}</span>
                      : <span className="members-muted">Not recorded</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="members-empty">{q ? "No members match this search." : "This department has no members yet."}</p>
        )}
        {result.pageCount > 1 && (
          <nav className="members-pager" aria-label="Roster pages">
            {result.page > 1 && <Link className="cage-button" href={membersHref("/members", { q, page: result.page - 1 })} rel="prev">Previous</Link>}
            <span>Page {result.page} of {result.pageCount}</span>
            {result.page < result.pageCount && <Link className="cage-button" href={membersHref("/members", { q, page: result.page + 1 })} rel="next">Next</Link>}
          </nav>
        )}
      </section>
    </>
  );
}
