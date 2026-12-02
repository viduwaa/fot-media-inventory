"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import { conditionInWords } from "../words.ts";
import { RoomIcon } from "../room-icon.tsx";

type Condition = "good" | "has_issues";
type PickableUnit = { sticker: string; name: string; category: string; condition: Condition };

function searchText(text: string) {
  return text.toLowerCase().replace(/\s+/g, "");
}

function ReviewButton({ disabled }: { disabled: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button className="primary" type="submit" disabled={disabled || pending}>
      {pending ? "Opening review…" : "Review issue"} <RoomIcon name="arrow" />
    </button>
  );
}

export function UnitPick({
  units,
  selected,
  startWithSelected,
  action,
}: {
  units: PickableUnit[];
  selected: { sticker: string; condition: Condition }[];
  startWithSelected: boolean;
  action: (formData: FormData) => Promise<void>;
}) {
  const [query, setQuery] = useState("");
  const [selectedOnly, setSelectedOnly] = useState(startWithSelected);
  const [picked, setPicked] = useState(() =>
    new Map(selected.map((line) => [line.sticker, line.condition])),
  );
  const needle = searchText(query);
  const shown = units.filter((unit) => selectedOnly
    ? picked.has(unit.sticker)
    : [unit.sticker, unit.name, unit.category].some((text) => searchText(text).includes(needle)));

  function setPick(sticker: string, condition?: Condition) {
    setPicked((current) => {
      const next = new Map(current);
      if (condition) next.set(sticker, condition);
      else next.delete(sticker);
      return next;
    });
  }

  return (
    <form className="issue-panel issue-picker" action={action} aria-labelledby="issue-picker-title">
      <div className="issue-picker-controls">
        <header className="issue-panel-head">
          <h2 id="issue-picker-title">Equipment in room</h2>
          <div className="issue-views" role="group" aria-label="Units to show">
            <button type="button" aria-pressed={!selectedOnly} onClick={() => setSelectedOnly(false)}>All units</button>
            <button type="button" aria-pressed={selectedOnly} onClick={() => setSelectedOnly(true)}>Selected</button>
          </div>
        </header>
        {!selectedOnly && (
          <div className="issue-search">
            <label htmlFor="issue-unit-search"><RoomIcon name="search" /> Find a unit</label>
            <input id="issue-unit-search" type="search" value={query} onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.nativeEvent.isComposing) event.preventDefault();
              }}
              placeholder="Sticker, name or category" autoComplete="off" />
            <span className="issue-result-count" role="status">
              {needle ? `${shown.length} ${shown.length === 1 ? "match" : "matches"}` : ""}
            </span>
          </div>
        )}
      </div>
      {[...picked].map(([sticker, condition]) => (
        <span key={sticker} hidden>
          <input type="hidden" name="take" value={sticker} />
          <input type="hidden" name={`condition-${sticker}`} value={condition} />
        </span>
      ))}
      {shown.length === 0 ? (
        <p className="issue-empty">{selectedOnly
          ? "No units selected. Choose equipment in All units."
          : units.length ? "No units match your search." : "No equipment is in the room right now."}</p>
      ) : (
        <ul className="issue-lines" role="list">
          {shown.map((unit) => {
            const condition = picked.get(unit.sticker);
            return (
              <li className="issue-pick-row" key={unit.sticker} data-selected={condition ? "" : undefined}>
                <label className="issue-unit-label">
                  <input type="checkbox" checked={Boolean(condition)}
                    onChange={(event) => setPick(unit.sticker, event.target.checked ? unit.condition : undefined)} />
                  <span className="code">{unit.sticker}</span>
                  <span className="issue-unit-name"><strong>{unit.name}</strong><span>{unit.category}</span></span>
                </label>
                {condition ? (
                  <label className="issue-condition">
                    <span>At issue<span className="vh"> for {unit.sticker} {unit.name}</span></span>
                    <select value={condition} data-state={condition}
                      onChange={(event) => setPick(unit.sticker, event.target.value === "has_issues" ? "has_issues" : "good")}>
                      <option value="good">Good</option>
                      <option value="has_issues">Has issues</option>
                    </select>
                  </label>
                ) : (
                  <p className="issue-condition">
                    <span>Current</span>
                    <span className="status-label" data-state={unit.condition}>{conditionInWords(unit.condition)}</span>
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <div className="issue-toolbar">
        <p role="status"><strong>{picked.size}</strong> {picked.size === 1 ? "unit" : "units"} selected</p>
        <ReviewButton disabled={picked.size === 0} />
      </div>
    </form>
  );
}
