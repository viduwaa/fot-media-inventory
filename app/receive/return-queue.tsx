import Link from "next/link";
import { RoomIcon } from "../room-icon.tsx";

type ReturnCard = {
  id: string;
  department: string;
  accountable: string;
  issuer: string;
  issuedAt: string;
  issuedLabel: string;
  eventName: string | null;
  outstanding: number;
  blocked: string | null;
};

export function ReturnQueue({ cards }: { cards: ReturnCard[] }) {
  return (
    <ul className="receive-queue-list" role="list">
      {cards.map((slip) => (
        <li className="receive-queue-row" key={slip.id}>
          <div className="receive-queue-slip">
            <div className="receive-slip-strip">
              <span className="receive-slip-id">Issuance {slip.id}</span>
              <span className="receive-count">{slip.outstanding} {slip.outstanding === 1 ? "unit" : "units"} out</span>
            </div>
            <h3>
              <Link href={`/issuance/${slip.id}`}>
                <span className="vh">Issuance {slip.id}, </span>{slip.eventName ?? "No event"}
              </Link>
            </h3>
            <time dateTime={slip.issuedAt}>{slip.issuedLabel}</time>
          </div>
          <div className="receive-queue-side">
            <dl className="receive-metadata">
              <div><dt>Department</dt><dd>{slip.department}</dd></div>
              <div><dt>Accountable</dt><dd>{slip.accountable}</dd></div>
              <div><dt>Issued by</dt><dd>{slip.issuer}</dd></div>
            </dl>
            {slip.blocked ? (
              <p className="receive-blocked">{slip.blocked}</p>
            ) : (
              <Link className="primary" href={`/receive/${slip.id}`}>
                <RoomIcon name="return" /> Return<span className="vh"> issuance {slip.id}</span>
              </Link>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}
