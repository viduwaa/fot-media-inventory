"use client";

import { useState } from "react";
import Link from "next/link";
import { conditionInWords } from "../words.ts";

type Choice = "out" | "good" | "has_issues";

export type InspectionLine = {
  sticker: string;
  name: string;
  left: "good" | "has_issues" | null;
  choice: Choice;
  note: string;
};

const choices = [
  { value: "out", label: "Keep out" },
  { value: "good", label: "Good" },
  { value: "has_issues", label: "Has issues" },
] as const;

export function ReturnLine({
  line,
  choice,
  onChoice,
}: {
  line: InspectionLine;
  choice: Choice;
  onChoice: (choice: Choice) => void;
}) {
  const { sticker, name, left } = line;
  const [note, setNote] = useState(line.note);
  const conditionId = `left-${sticker}`;
  const noteId = `note-${sticker}`;

  return (
    <li className="receive-line">
      <div className="receive-unit">
        <Link className="code" href={`/inventory/${sticker}`}>{sticker}</Link>
        <strong>{name}</strong>
      </div>
      <p className="receive-prior" id={conditionId} data-issues={left === "has_issues" || undefined}>
        <span>At issue</span> {left ? conditionInWords(left) : "Not recorded"}
      </p>
      <fieldset className="receive-choices" aria-describedby={conditionId}>
        <legend className="vh">Return condition for {sticker} {name}</legend>
        {choices.map(({ value, label }) => (
          <label key={value}>
            <input
              type="radio"
              name={sticker}
              value={value}
              checked={choice === value}
              onChange={() => onChoice(value)}
              aria-describedby={value === "has_issues" ? `note-hint-${sticker}` : undefined}
            />
            {label}
          </label>
        ))}
        <span className="vh" id={`note-hint-${sticker}`}>Requires a condition note.</span>
      </fieldset>
      {choice === "has_issues" && (
        <label className="receive-note issue-note">
          <span>Condition note for {sticker}</span>
          <textarea id={noteId} name={noteId} required rows={2} value={note}
            onChange={(event) => setNote(event.target.value)} />
        </label>
      )}
    </li>
  );
}
