import { notFound } from "next/navigation";
import { slipById } from "../../../modules/db/lending.ts";
import { canReceive } from "../../../modules/lending/rules.ts";
import { IssuanceFacts } from "../../issuance-facts.tsx";
import { personAtDesk } from "../../session.ts";
import { ruleInWords, whenInWords } from "../../words.ts";
import { saveReturn } from "../actions.ts";
import { readReturnDraft } from "../draft.ts";
import { ReturnInspection } from "../return-inspection.tsx";
import { ReceiveTrail } from "../../trail.tsx";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slipId: string }>;
}) {
  const { slipId } = await params;
  return { title: `Return issuance ${slipId}` };
}

export default async function ReceiveInspectPage({
  params,
}: {
  params: Promise<{ slipId: string }>;
}) {
  const person = await personAtDesk();
  const { slipId } = await params;
  const slip = await slipById(slipId);
  if (!slip) notFound();

  const decision = canReceive(slip.issuerId, person.id, person.office ?? "");
  const openLines = slip.lines.filter((line) => !line.returned);
  const draft = decision.ok ? await readReturnDraft(person.id) : null;
  const saved = new Map(draft?.slipId === slip.id
    ? draft.marks.map((mark) => [mark.sticker, mark])
    : []);

  return (
    <>
      <header className="work-header receive-heading">
        <h1>Return issuance {slip.id}</h1>
      </header>
      <ReceiveTrail current="units" slipId={slip.id} />
      <IssuanceFacts
        slipId={slip.id}
        department={slip.department}
        accountable={slip.accountable}
        issuer={slip.issuerName}
        issuedAt={slip.issuedAt}
        issuedLabel={whenInWords(slip.issuedAt)}
        eventName={slip.event}
        eventId={slip.eventId}
        attendance={slip.attendance.join(", ") || "None"}
        note={slip.note.trim()}
      />
      {!decision.ok ? (
        <p className="note">{ruleInWords(decision.reason)}</p>
      ) : openLines.length === 0 ? (
        <p className="note">Every unit on this issuance is already back.</p>
      ) : (
        <ReturnInspection action={saveReturn.bind(null, slip.id)}
          lines={openLines.map((line) => {
            const mark = saved.get(line.sticker);
            return {
              sticker: line.sticker,
              name: line.unitName,
              left: line.conditionAtIssue,
              choice: mark?.condition ?? "out",
              note: mark?.note ?? "",
            };
          })}
        />
      )}
    </>
  );
}
