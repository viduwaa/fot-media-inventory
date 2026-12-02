"use client";

import { useState } from "react";
import { RoomIcon } from "../room-icon.tsx";
import { ReturnLine, type InspectionLine } from "./return-line.tsx";

export function ReturnInspection({
  lines,
  action,
}: {
  lines: InspectionLine[];
  action: (formData: FormData) => Promise<void>;
}) {
  const [choices, setChoices] = useState(() =>
    Object.fromEntries(lines.map(({ sticker, choice }) => [sticker, choice])),
  );
  const returning = lines.filter(({ sticker }) => choices[sticker] !== "out").length;

  return (
    <form className="receive-inspection" action={action} aria-labelledby="return-units">
      <header className="receive-ledger-heading">
        <h2 id="return-units">Inspect units</h2>
        <p>Select the condition you find on each unit that comes back.</p>
      </header>
      <ul className="receive-lines" role="list">
        {lines.map((line) => (
          <ReturnLine key={line.sticker} line={line} choice={choices[line.sticker]}
            onChoice={(choice) => setChoices((current) => ({ ...current, [line.sticker]: choice }))} />
        ))}
      </ul>
      <div className="receive-toolbar">
        <p role="status"><strong>{returning} of {lines.length}</strong> marked for return</p>
        <button className="primary" type="submit" disabled={returning === 0}>
          Review return <RoomIcon name="arrow" />
        </button>
      </div>
    </form>
  );
}
