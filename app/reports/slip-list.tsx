import Link from "next/link";
import type { Slip } from "../../modules/db/types.ts";
import { deriveIssuanceStatus } from "../../modules/lending/rules.ts";
import { RoomIcon } from "../room-icon.tsx";
import { statusInWords } from "../words.ts";
import { UnitStatus } from "../inventory/unit-status.tsx";
import { ReportTime } from "./report-ui.tsx";

export const slipStatuses = ["issued", "partially_returned", "returned"] as const;

export function SlipSummary({
  slip, issuer, event, relation, children,
}: {
  slip: Slip;
  issuer?: string;
  event?: { id: string; name: string };
  relation?: string;
  children: React.ReactNode;
}) {
  const status = deriveIssuanceStatus(slip.lines);
  const showIssuer = issuer !== undefined;
  const trimmedNote = slip.note.trim();

  return (
    <li className="report-slip">
      <div className="report-slip-head">
        <h3><Link href={`/issuance/${slip.id}`}>Issuance {slip.id} <RoomIcon name="right" /></Link></h3>
        <span className="report-slip-status" data-state={status}>{statusInWords(status)}</span>
      </div>
      <dl className="report-meta">
        <div><dt>Department</dt><dd>{slip.department}</dd></div>
        {relation && <div><dt>Relationship</dt><dd>{relation}</dd></div>}
        {showIssuer && <div><dt>Issued by</dt><dd>{issuer || "Not recorded"}</dd></div>}
        {showIssuer && <div><dt>Accountable</dt><dd>{slip.accountable}</dd></div>}
        {!showIssuer && <div><dt>Event</dt><dd>{event
          ? <Link href={`/reports/event?event=${encodeURIComponent(event.id)}`}>{event.name}</Link>
          : slip.event ?? "No event"}</dd></div>}
        <div><dt>Issued</dt><dd><ReportTime value={slip.issuedAt} /></dd></div>
      </dl>
      {trimmedNote && <p className="report-slip-note"><strong>Note</strong> <span>{trimmedNote}</span></p>}
      {children}
    </li>
  );
}

export function EventUnitHistory({ slip, unitNames, open }: {
  slip: Slip; unitNames?: Map<string, string>; open: boolean;
}) {
  const count = slip.lines.length;
  return (
    <details className="report-slip-details" open={open}>
      <summary>{count} {count === 1 ? "unit" : "units"} and attendance</summary>
      <p className="report-attendance"><strong>Attendance</strong> {slip.attendance.join(", ") || "None"}</p>
      {count > 0 && (
        <table className="ledger report-ledger" role="table" aria-label={`Unit history for issuance ${slip.id}`}>
          <thead role="rowgroup"><tr role="row">
            <th scope="col" role="columnheader">Unit</th>
            <th scope="col" role="columnheader">Condition at issue</th>
            <th scope="col" role="columnheader">Return</th>
          </tr></thead>
          <tbody role="rowgroup">
            {slip.lines.map((line) => (
              <tr key={line.sticker} role="row">
                <td className="report-main-cell" role="cell">
                  <Link className="report-unit-link" href={`/inventory/${line.sticker}`}>
                    <span className="code">{line.sticker}</span> {line.unitName || unitNames?.get(line.sticker) || "Unit"}
                  </Link>
                </td>
                <td data-label="Condition at issue" role="cell">
                  {line.conditionAtIssue ? <UnitStatus state={line.conditionAtIssue} /> : "Not recorded"}
                  {line.issuedAt && (
                    <div className="report-return">
                      <span>Added by {line.issuedByName}</span>
                      <ReportTime value={line.issuedAt} />
                    </div>
                  )}
                </td>
                <td data-label="Return" role="cell">
                  {line.returned ? (
                    <div className="report-return">
                      <span>{line.conditionAtReturn ? <UnitStatus state={line.conditionAtReturn} /> : "Condition not recorded"}</span>
                      <ReportTime value={line.returnedAt} />
                      {line.returnNote && <p>{line.returnNote}</p>}
                    </div>
                  ) : <UnitStatus state="out" />}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </details>
  );
}
