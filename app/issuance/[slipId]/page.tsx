import { notFound } from "next/navigation";
import { canCheckSlip, slipById } from "../../../modules/db/lending.ts";
import { deriveIssuanceStatus } from "../../../modules/lending/rules.ts";
import { personAtDesk } from "../../session.ts";
import { statusInWords, whenInWords } from "../../words.ts";
import { IssuanceRecord } from "../record.tsx";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slipId: string }>;
}) {
  const { slipId } = await params;
  return { title: `Issuance ${slipId}` };
}

export default async function IssuancePage({
  params,
}: {
  params: Promise<{ slipId: string }>;
}) {
  const person = await personAtDesk();
  const { slipId } = await params;
  const slip = await slipById(slipId);
  if (!slip) notFound();

  const statusKey = deriveIssuanceStatus(slip.lines);
  const hasOpenLines = slip.lines.some((line) => !line.returned);
  const canCheck = hasOpenLines && canCheckSlip(person, slip);

  return (
    <IssuanceRecord
      id={slip.id}
      department={slip.department}
      accountable={slip.accountable}
      issuer={slip.issuerName}
      issuedAt={slip.issuedAt}
      issuedLabel={whenInWords(slip.issuedAt)}
      statusKey={statusKey}
      status={statusInWords(statusKey)}
      eventName={slip.event}
      eventId={slip.eventId}
      note={slip.note}
      attendance={slip.attendance.join(", ") || "None"}
      lines={slip.lines.map((line) => ({
        sticker: line.sticker,
        name: line.unitName,
        left: line.conditionAtIssue,
        addedAt: line.issuedAt,
        addedLabel: line.issuedAt ? whenInWords(line.issuedAt) : null,
        addedBy: line.issuedByName,
        returned: line.returned,
        back: line.conditionAtReturn,
        returnedAt: line.returnedAt,
        returnedLabel: line.returned ? whenInWords(line.returnedAt) : null,
        receiverName: line.receivedByName,
        note: line.returnNote,
      }))}
      canCheck={canCheck}
    />
  );
}
