import Link from "next/link";
import { personById } from "../../../modules/db/identity.ts";
import { memberRoster } from "../gate.ts";
import { MemberForm } from "../member-form.tsx";
import { membersHref, memberText, type MemberParams } from "../query.ts";

export const metadata = { title: "Add member" };

export default async function AddMemberPage({ searchParams }: { searchParams: Promise<MemberParams> }) {
  const { department } = await memberRoster();
  const params = await searchParams;
  const q = memberText(params.q);
  const page = memberText(params.page);
  const addedId = memberText(params.added);
  const added = department.memberIds.includes(addedId) ? await personById(addedId) : undefined;

  return (
    <>
      <header className="work-header members-heading">
        <div><h1>Add member</h1><p className="lead">{department.name} roster</p></div>
        <Link className="back" href={membersHref("/members", { q, page })}>Back to roster</Link>
      </header>
      {added && <p className="note members-confirmation" role="status">Added <strong>{added.name}</strong> to {department.name}.</p>}
      <MemberForm key={added?.id} departmentId={department.id} q={q} page={page} />
    </>
  );
}
