import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { canCheckSlip, slipById } from "../../../../modules/db/lending.ts";
import { RoomIcon } from "../../../room-icon.tsx";
import { personAtDesk } from "../../../session.ts";
import { conditionInWords, ruleInWords } from "../../../words.ts";
import { confirmReturn } from "../../actions.ts";
import { readReturnDraft } from "../../draft.ts";
import { ReceiveTrail } from "../../../trail.tsx";

export const metadata = { title: "Review return" };

export default async function ReceiveCheckPage({
  params,
  searchParams,
}: {
  params: Promise<{ slipId: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const person = await personAtDesk();
  const { slipId } = await params;
  const { error } = await searchParams;
  const slip = await slipById(slipId);
  if (!slip) notFound();
  if (!canCheckSlip(person, slip)) redirect(`/receive/${slip.id}`);

  const draft = await readReturnDraft(person.id);
  if (draft.slipId !== slip.id) redirect(`/receive/${slip.id}`);

  const openLines = slip.lines.filter((line) => !line.returned);
  const openBySticker = new Map(openLines.map((line) => [line.sticker, line]));
  const comingBack = draft.marks.filter((mark) => openBySticker.has(mark.sticker));
  const comingBackStickers = new Set(comingBack.map((mark) => mark.sticker));
  const staying = openLines.filter((line) => !comingBackStickers.has(line.sticker));
  const hasMissingNote = comingBack.some((mark) => mark.condition === "has_issues" && !mark.note.trim());
  const hasChanged = comingBack.length !== draft.marks.length;
  const message = hasChanged ? "This issuance changed while you were reviewing. Edit the return to check the remaining units."
    : hasMissingNote ? ruleInWords("issue note is required")
    : comingBack.length === 0 ? ruleInWords("nothing marked")
    : error ? ruleInWords(error)
    : null;

  return (
    <>
      <header className="work-header receive-heading">
        <div>
          <h1>Review return</h1>
          <p className="lead">Issuance {slip.id} · {slip.department} · Issued by {slip.issuerName}</p>
        </div>
      </header>
      <ReceiveTrail current="review" slipId={slip.id} />
      <section className="receive-review" aria-labelledby="returning-title">
        <header className="receive-ledger-heading">
          <h2 id="returning-title">{comingBack.length} {comingBack.length === 1 ? "unit" : "units"} returning</h2>
          <Link href={`/receive/${slip.id}`}>Edit return</Link>
        </header>
        {comingBack.length > 0 && (
          <ul className="receive-lines" role="list">
            {comingBack.map((mark) => (
              <li className="receive-review-row" key={mark.sticker}>
                <div className="receive-unit">
                  <Link className="code" href={`/inventory/${mark.sticker}`}>{mark.sticker}</Link>
                  <strong>{openBySticker.get(mark.sticker)?.unitName ?? "Unit"}</strong>
                </div>
                <span className="status-label" data-state={mark.condition}>{conditionInWords(mark.condition)}</span>
                {mark.note && <p className="receive-review-note">{mark.note}</p>}
              </li>
            ))}
          </ul>
        )}
        {staying.length > 0 && (
          <details className="receive-staying">
            <summary>{staying.length} {staying.length === 1 ? "unit stays" : "units stay"} out</summary>
            <ul className="receive-stickers" role="list">
              {staying.map((line) => (
                <li key={line.sticker}><Link className="code" href={`/inventory/${line.sticker}`}>{line.sticker}</Link></li>
              ))}
            </ul>
          </details>
        )}
      </section>
      {message && <p className="note" role="alert">{message}</p>}
      {!hasChanged && !hasMissingNote && comingBack.length > 0 && (
        <form className="receive-confirm" action={confirmReturn.bind(null, slip.id, draft.id)}>
          <button className="primary" type="submit"><RoomIcon name="return" /> Confirm return</button>
        </form>
      )}
    </>
  );
}
