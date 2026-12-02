import Link from "next/link";
import { slipById } from "../../../modules/db/lending.ts";
import { personAtDesk } from "../../session.ts";

export const metadata = { title: "Issued" };

export default async function IssueDonePage({
  searchParams,
}: {
  searchParams: Promise<{ slip?: string }>;
}) {
  await personAtDesk();
  const { slip: slipId } = await searchParams;
  const slip = slipId ? await slipById(slipId) : undefined;

  if (!slip) {
    return (
      <>
        <header className="work-header">
          <div>
            <h1>No issuance</h1>
            <p className="lead">That issue is not on the desk.</p>
          </div>
        </header>
        <p>
          <Link className="primary" href="/board">
            Back to the board
          </Link>
        </p>
      </>
    );
  }

  return (
    <>
      <header className="work-header issue-heading">
        <div>
          <h1>Issuance {slip.id} confirmed</h1>
          <p className="lead">
            {slip.lines.length} {slip.lines.length === 1 ? "unit issued" : "units issued"} to {slip.department}.
            {" "}{slip.accountable} is accountable.
          </p>
        </div>
      </header>
      <p className="issue-done-actions">
        <Link className="primary" href={`/issuance/${slip.id}`}>View issuance</Link>
        <Link className="back" href="/board">Back to the board</Link>
      </p>
    </>
  );
}
