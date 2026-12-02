"use client";

import { motion } from "motion/react";
import Link from "next/link";
import { RoomIcon } from "../room-icon.tsx";
import { useStepMotion } from "../issue/use-step-motion.ts";

const rowStyle = { willChange: "transform, opacity" };
const listVariants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.06 } },
};
const rowVariants = {
  hidden: { opacity: 0, y: 14 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { type: "spring" as const, stiffness: 360, damping: 28 },
  },
};

const shownUnits = 3;

export type OpenIssuance = {
  id: string;
  department: string;
  accountable: string;
  issuer: string;
  eventName: string | null;
  stickers: { sticker: string; name: string; left: "good" | "has_issues" | null }[];
  canReturn: boolean;
};

export function OpenIssuances({ rows }: { rows: OpenIssuance[] }) {
  const { ready, reduce } = useStepMotion();
  const motionOn = ready && !reduce;
  const items = rows.map((slip) => <IssuanceItem key={slip.id} slip={slip} motionOn={motionOn} />);

  if (!motionOn) return <ul>{items}</ul>;

  return (
    <motion.ul initial="hidden" animate="visible" variants={listVariants}>
      {items}
    </motion.ul>
  );
}

function IssuanceItem({ slip, motionOn }: { slip: OpenIssuance; motionOn: boolean }) {
  const issues = slip.stickers.filter((line) => line.left === "has_issues").length;
  const preview = slip.stickers.slice(0, shownUnits);
  const out = slip.stickers.length;
  const body = (
    <>
      <div className="issuance-main">
        <div className="issuance-strip">
          <span className="issuance-id">Issuance {slip.id}</span>
          <span className="issuance-out">{out} {out === 1 ? "unit" : "units"} out</span>
        </div>
        <h3 className="issuance-event">
          <Link className="issuance-open" href={`/issuance/${slip.id}`}>
            <span className="vh">Issuance {slip.id}, </span>
            <span className="issuance-link-label">
              <span>{slip.eventName ?? "No event"}</span>
              <RoomIcon name="right" />
            </span>
          </Link>
        </h3>
        <ul className="issuance-items" aria-label="Units out preview" role="list">
          {preview.map((line) => (
            <li key={line.sticker}>
              <span className="code">{line.sticker}</span><span>{line.name}</span>
            </li>
          ))}
        </ul>
        {issues > 0 && (
          <p className="issuance-exception">
            {issues === out
              ? out === 1 ? "Left with issues" : "All left with issues"
              : `${issues} ${issues === 1 ? "unit left" : "units left"} with issues`}
          </p>
        )}
      </div>
      <div className="issuance-side">
        <dl className="issuance-details">
          <div><dt>Department</dt><dd>{slip.department}</dd></div>
          <div><dt>Accountable</dt><dd>{slip.accountable}</dd></div>
          <div><dt>Issued by</dt><dd>{slip.issuer}</dd></div>
        </dl>
        {slip.canReturn && (
          <Link className="cage-button cage-button-primary issuance-return" href={`/receive/${slip.id}`}>
            <RoomIcon name="return" /> Return<span className="vh"> issuance {slip.id}</span>
          </Link>
        )}
      </div>
    </>
  );

  if (!motionOn) return <li className="cage-slip issuance-row">{body}</li>;

  return (
    <motion.li className="cage-slip issuance-row" style={rowStyle} variants={rowVariants}>
      {body}
    </motion.li>
  );
}
