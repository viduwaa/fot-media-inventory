import Link from "next/link";

export function IssuanceFacts({
  slipId,
  department,
  accountable,
  issuer,
  issuedAt,
  issuedLabel,
  eventName,
  eventId,
  attendance,
  note,
}: {
  slipId: string;
  department: string;
  accountable: string;
  issuer: string;
  issuedAt: string;
  issuedLabel: string;
  eventName: string | null;
  eventId: string | null;
  attendance: string;
  note: string;
}) {
  return (
    <section className="receive-facts" aria-label="Issuance details">
      <div className="receive-facts-head">
        <h2>{eventId && eventName
          ? <Link href={`/event/${eventId}`}>{eventName}</Link>
          : eventName ?? "No event"}</h2>
        <Link href={`/issuance/${slipId}`}>Issuance record</Link>
      </div>
      <dl className="receive-metadata">
        <div><dt>Department</dt><dd>{department}</dd></div>
        <div><dt>Accountable</dt><dd>{accountable}</dd></div>
        <div><dt>Issued by</dt><dd>{issuer}</dd></div>
        <div><dt>Issued</dt><dd><time dateTime={issuedAt}>{issuedLabel}</time></dd></div>
      </dl>
      {note && (
        <div className="receive-issuance-note">
          <strong>Issuance note</strong>
          <p>{note}</p>
        </div>
      )}
      <details className="receive-attendance">
        <summary>Attendance</summary>
        <p>{attendance}</p>
      </details>
    </section>
  );
}
