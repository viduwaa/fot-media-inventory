import { listOpenSlips } from "../../modules/db/lending.ts";
import { canReceive } from "../../modules/lending/rules.ts";
import { personAtDesk } from "../session.ts";
import { ruleInWords, whenInWords } from "../words.ts";
import { ReturnQueue } from "./return-queue.tsx";

export const metadata = { title: "Receive" };

export default async function ReceiveFindPage() {
  const person = await personAtDesk();
  const slips = await listOpenSlips();

  return (
    <>
      <header className="work-header receive-heading">
        <div>
          <h1>Receive gear</h1>
          <p className="lead">Choose an open issuance to start a return.</p>
        </div>
      </header>
      <section className="receive-queue" aria-labelledby="receive-queue-title">
        <div className="receive-ledger-heading"><h2 id="receive-queue-title">Open issuances</h2></div>
        {slips.length === 0 ? (
          <p className="receive-empty">All issued units are back.</p>
        ) : (
          <ReturnQueue cards={slips.map((slip) => {
            const decision = canReceive(slip.issuerId, person.id, person.office ?? "");
            return {
              id: slip.id,
              department: slip.department,
              accountable: slip.accountable,
              issuer: slip.issuerName,
              issuedAt: slip.issuedAt,
              issuedLabel: whenInWords(slip.issuedAt),
              eventName: slip.event,
              outstanding: slip.lines.filter((line) => !line.returned).length,
              blocked: decision.ok ? null : ruleInWords(decision.reason),
            };
          })} />
        )}
      </section>
    </>
  );
}
