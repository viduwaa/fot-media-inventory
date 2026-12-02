"use client";

import Link from "next/link";
import type { IssuanceStatus } from "../../modules/lending/rules.ts";
import { UnitStatus } from "../inventory/unit-status.tsx";
import { RoomIcon } from "../room-icon.tsx";

export type IssuanceLine = {
  addedAt: string | null;
  addedLabel: string | null;
  addedBy: string;
  sticker: string;
  name: string;
  left: "good" | "has_issues" | null;
  returned: boolean;
  back: "good" | "has_issues" | null;
  returnedAt: string | null;
  returnedLabel: string | null;
  receiverName: string | null;
  note: string | null;
};

export function IssuanceRecord({
  id,
  department,
  accountable,
  issuer,
  issuedAt,
  issuedLabel,
  statusKey,
  status,
  eventName,
  eventId,
  note,
  attendance,
  lines,
  canCheck,
}: {
  id: string;
  department: string;
  accountable: string;
  issuer: string;
  issuedAt: string;
  issuedLabel: string;
  statusKey: IssuanceStatus;
  status: string;
  eventName: string | null;
  eventId: string | null;
  note: string;
  attendance: string;
  lines: IssuanceLine[];
  canCheck: boolean;
}) {
  const openCount = lines.filter((line) => !line.returned).length;
  const trimmedNote = note.trim();

  return (
    <>
      <header className="work-header issuance-heading">
        <div>
          <h1>Issuance {id}</h1>
          <p className="lead">
            {eventName ? `${department} for ${eventName}.` : `${department}, no event.`}
          </p>
        </div>
        <div className="issuance-actions no-print">
          {canCheck ? (
            <>
              <button className="cage-button" type="button" onClick={() => window.print()}>
                <RoomIcon name="report" /> Export report
              </button>
              <Link className="cage-button cage-button-primary" href={`/receive/${id}`}>
                <RoomIcon name="return" /> Return
              </Link>
            </>
          ) : (
            <button
              className="cage-button cage-button-primary"
              type="button"
              onClick={() => window.print()}
            >
              <RoomIcon name="report" /> Export report
            </button>
          )}
        </div>
      </header>

      <section className="issuance-panel issuance-summary" aria-labelledby="issuance-summary-title">
        <header className="issuance-panel-head issuance-panel-head-dark">
          <h2 id="issuance-summary-title">
            <RoomIcon name="report" /> Slip details
          </h2>
          <span className="issuance-status" data-state={statusKey}>
            {status}
          </span>
        </header>
        <dl className="issuance-meta">
          <div>
            <dt>Department</dt>
            <dd>{department}</dd>
          </div>
          <div>
            <dt>Accountable</dt>
            <dd>{accountable}</dd>
          </div>
          <div>
            <dt>Issued by</dt>
            <dd>{issuer}</dd>
          </div>
          <div>
            <dt>Issued</dt>
            <dd>
              <time dateTime={issuedAt}>{issuedLabel}</time>
            </dd>
          </div>
          <div>
            <dt>Event</dt>
            <dd>
              {eventId && eventName ? (
                <Link className="issuance-event-link" href={`/event/${eventId}`}>
                  {eventName} <RoomIcon name="right" />
                </Link>
              ) : (
                eventName ?? "No event"
              )}
            </dd>
          </div>
        </dl>
        <div className="issuance-attendance">
          <span className="issuance-attendance-label">Attendance</span>
          <p>{attendance}</p>
        </div>
        {trimmedNote ? (
          <div className="issuance-note">
            <span className="issuance-attendance-label">Note</span>
            <p>{trimmedNote}</p>
          </div>
        ) : null}
      </section>


      <section className="issuance-panel issuance-units" aria-labelledby="issuance-units-title">
        <header className="issuance-panel-head">
          <h2 id="issuance-units-title">Units</h2>
          {openCount > 0 ? (
            <span className="issuance-out-tag">
              {openCount === lines.length
                ? `${openCount} ${openCount === 1 ? "unit" : "units"} out`
                : `${openCount} of ${lines.length} still out`}
            </span>
          ) : (
            <p className="issuance-count-pill">
              {lines.length} {lines.length === 1 ? "unit" : "units"} back
            </p>
          )}
        </header>
        <table className="ledger issuance-ledger" role="table" aria-labelledby="issuance-units-title">
          <thead role="rowgroup">
            <tr role="row">
              <th scope="col" role="columnheader">Unit</th>
              <th scope="col" role="columnheader">Condition at issue</th>
              <th scope="col" role="columnheader">Return</th>
            </tr>
          </thead>
          <tbody role="rowgroup">
            {lines.map((line) => (
              <tr key={line.sticker} role="row">
                <td className="issuance-unit-cell" role="cell">
                  <Link className="issuance-unit-link" href={`/inventory/${line.sticker}`}>
                    <span className="code">{line.sticker}</span>
                    <strong>{line.name}</strong>
                    <RoomIcon name="right" />
                  </Link>
                </td>
                <td data-label="Condition at issue" role="cell">
                  {line.left ? (
                    <UnitStatus state={line.left} />
                  ) : (
                    <span className="issuance-muted">Not recorded</span>
                  )}
                  {line.addedAt && (
                    <div className="issuance-return-meta">
                      <span>Added by {line.addedBy}</span>
                      <time dateTime={line.addedAt}>{line.addedLabel}</time>
                    </div>
                  )}
                </td>
                <td data-label="Return" role="cell">
                  {line.returned ? (
                    <div className="issuance-return-cell">
                      {line.back ? (
                        <UnitStatus state={line.back} />
                      ) : (
                        <span className="issuance-muted">Condition not recorded</span>
                      )}
                      {(line.returnedLabel || line.receiverName) && (
                        <div className="issuance-return-meta">
                          {line.returnedLabel ? (
                            line.returnedAt ? (
                              <time dateTime={line.returnedAt}>{line.returnedLabel}</time>
                            ) : (
                              <span>{line.returnedLabel}</span>
                            )
                          ) : null}
                          {line.receiverName ? (
                            <span>Received by {line.receiverName}</span>
                          ) : null}
                        </div>
                      )}
                      {line.note ? <p className="issuance-return-note">{line.note}</p> : null}
                    </div>
                  ) : (
                    <UnitStatus state="out" />
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <p className="no-print">
        <Link className="back" href="/board">
          Back to the board
        </Link>
      </p>
    </>
  );
}
