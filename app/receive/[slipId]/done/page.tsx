import Link from "next/link";
import { notFound } from "next/navigation";
import { slipById } from "../../../../modules/db/lending.ts";
import { deriveIssuanceStatus } from "../../../../modules/lending/rules.ts";
import { personAtDesk } from "../../../session.ts";
import { conditionInWords, whenInWords } from "../../../words.ts";

export const metadata = { title: "Return summary" };

export default async function ReceiveDonePage({
  params,
}: {
  params: Promise<{ slipId: string }>;
}) {
  await personAtDesk();
  const { slipId } = await params;
  const slip = await slipById(slipId);
  if (!slip) notFound();

  const status = deriveIssuanceStatus(slip.lines);
  const returned = slip.lines.filter((line) => line.returned);
  const stillOut = slip.lines.filter((line) => !line.returned);

  return (
    <>
      <header className="work-header receive-heading">
        <div>
          <h1>{status === "returned" ? "Issuance returned" : status === "partially_returned" ? "Partial return" : "Issuance still out"}</h1>
          <p className="lead">Issuance {slip.id} · {slip.department}</p>
        </div>
      </header>
      <section className="receive-review" aria-labelledby="returned-title">
        <header className="receive-ledger-heading">
          <h2 id="returned-title">{returned.length} {returned.length === 1 ? "unit" : "units"} returned</h2>
          <Link href={`/issuance/${slip.id}`}>Issuance record</Link>
        </header>
        {returned.length > 0 && (
          <ul className="receive-lines" role="list">
            {returned.map((line) => (
              <li className="receive-review-row" key={line.sticker}>
                <div className="receive-unit">
                  <Link className="code" href={`/inventory/${line.sticker}`}>{line.sticker}</Link>
                  <span>{whenInWords(line.returnedAt)}</span>
                </div>
                {line.conditionAtReturn && (
                  <span className="status-label" data-state={line.conditionAtReturn}>{conditionInWords(line.conditionAtReturn)}</span>
                )}
                {line.returnNote && <p className="receive-review-note">{line.returnNote}</p>}
              </li>
            ))}
          </ul>
        )}
        {stillOut.length > 0 && (
          <details className="receive-staying">
            <summary>{stillOut.length} {stillOut.length === 1 ? "unit" : "units"} still out</summary>
            <ul className="receive-stickers" role="list">
              {stillOut.map((line) => (
                <li key={line.sticker}><Link className="code" href={`/inventory/${line.sticker}`}>{line.sticker}</Link></li>
              ))}
            </ul>
          </details>
        )}
      </section>
      <div className="receive-done-actions">
        <Link className="primary" href="/receive">Open issuances</Link>
        <Link className="back" href="/board">Back to the board</Link>
      </div>
    </>
  );
}
