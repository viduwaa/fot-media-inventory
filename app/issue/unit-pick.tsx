"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { canIssue } from "../../modules/inventory/rules.ts";
import { conditionInWords } from "../words.ts";
import { RoomIcon } from "../room-icon.tsx";
import type { issuePickerUnits } from "./selection.ts";

type Condition = "good" | "has_issues";
type PickerUnit = Awaited<ReturnType<typeof issuePickerUnits>>[number];

function searchText(text: string) {
  return text.toLowerCase().replace(/\s+/g, "");
}

function SubmitButton({ disabled, confirming }: { disabled: boolean; confirming: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button className="primary" type="submit" disabled={disabled || pending}>
      {pending ? (confirming ? "Adding units…" : "Opening review…") : (confirming ? "Confirm added units" : "Review issue")}
      <RoomIcon name="arrow" />
    </button>
  );
}

export function UnitPick({
  units,
  selected,
  startWithSelected,
  initialNote,
  reviewBeforeSubmit = false,
  action,
}: {
  units: PickerUnit[];
  selected: { sticker: string; condition: Condition }[];
  startWithSelected: boolean;
  initialNote?: string;
  reviewBeforeSubmit?: boolean;
  action: (formData: FormData) => Promise<void | string>;
}) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [note, setNote] = useState(initialNote ?? "");
  const [reviewing, setReviewing] = useState(false);
  const [selectedOnly, setSelectedOnly] = useState(startWithSelected);
  const [picked, setPicked] = useState(() =>
    new Map(selected.map((line) => [line.sticker, line.condition])),
  );
  const [error, submit, pending] = useActionState(async (_error: string, data: FormData) =>
    (await action(data)) ?? "", "");
  const categories = [...new Set(units.map((unit) => unit.category))].sort((a, b) => a.localeCompare(b));
  const needle = searchText(query);
  const shown = units.filter((unit) => selectedOnly || reviewing
    ? picked.has(unit.sticker)
    : (!category || unit.category === category)
      && [unit.sticker, unit.name, unit.category].some((text) => searchText(text).includes(needle)));

  function setPick(sticker: string, condition?: Condition) {
    setPicked((current) => {
      const next = new Map(current);
      if (condition) next.set(sticker, condition);
      else next.delete(sticker);
      return next;
    });
  }

  return (
    <form className="issue-panel issue-picker" action={submit} aria-labelledby="issue-picker-title">
      <div className="issue-picker-controls">
        <header className="issue-panel-head">
          <h2 id="issue-picker-title">{reviewing ? "Review added units" : "Equipment"}</h2>
          {!reviewing && (
            <div className="issue-views" role="group" aria-label="Units to show">
              <button type="button" aria-pressed={!selectedOnly} onClick={() => setSelectedOnly(false)}>All units</button>
              <button type="button" aria-pressed={selectedOnly} onClick={() => setSelectedOnly(true)}>Selected</button>
            </div>
          )}
        </header>
        {!reviewing && !selectedOnly && (
          <div className="issue-unit-filters">
            <label className="field">
              <span><RoomIcon name="search" /> Find a unit</span>
              <input type="search" value={query} onChange={(event) => setQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.nativeEvent.isComposing) event.preventDefault();
                }}
                placeholder="Sticker, name or category" autoComplete="off" />
            </label>
            <label className="field">
              <span>Category</span>
              <select value={category} onChange={(event) => setCategory(event.target.value)}>
                <option value="">All categories</option>
                {categories.map((name) => <option key={name}>{name}</option>)}
              </select>
            </label>
            <span className="issue-result-count" role="status">{shown.length} {shown.length === 1 ? "unit" : "units"}</span>
          </div>
        )}
      </div>
      {initialNote !== undefined && (
        <label className="issue-note issue-picker-note">
          <span>Issuance note (optional)</span>
          <textarea name="note" value={note} onChange={(event) => setNote(event.target.value)} rows={3} />
        </label>
      )}
      {[...picked].map(([sticker, condition]) => (
        <span key={sticker} hidden>
          <input type="hidden" name="take" value={sticker} />
          <input type="hidden" name={`condition-${sticker}`} value={condition} />
        </span>
      ))}
      {shown.length === 0 ? (
        <p className="issue-empty">{selectedOnly
          ? "No units selected. Choose equipment in All units."
          : units.length ? "No units match these filters." : "No equipment to show."}</p>
      ) : (
        <ul className="issue-lines" role="list">
          {shown.map((unit) => {
            const condition = picked.get(unit.sticker);
            const pickable = canIssue(unit.availability);
            return (
              <li className="issue-pick-row" key={unit.sticker} data-selected={condition ? "" : undefined}>
                <label className="issue-unit-label" data-unavailable={!pickable ? "" : undefined}>
                  {!reviewing && <input type="checkbox" checked={Boolean(condition)} disabled={!pickable && !condition}
                    onChange={(event) => setPick(unit.sticker, event.target.checked ? unit.condition : undefined)} />}
                  <span className="code">{unit.sticker}</span>
                  <span className="issue-unit-name"><strong>{unit.name}</strong><span>{unit.category}</span></span>
                </label>
                {!pickable ? (
                  <div className="issue-condition issue-open-slip">
                    <strong>Still out</strong>
                    {unit.openIssuance && (
                      <>
                        <Link href={`/issuance/${unit.openIssuance.slipId}`}>Issuance {unit.openIssuance.slipId}</Link>
                        <span>{unit.openIssuance.accountable} · {unit.openIssuance.department}</span>
                      </>
                    )}
                  </div>
                ) : condition && !reviewing ? (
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
                    <span>{reviewing ? "At issue" : "Current"}</span>
                    <span className="status-label" data-state={condition ?? unit.condition}>{conditionInWords(condition ?? unit.condition)}</span>
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {error && reviewing && <p className="issue-alert" role="alert">{error}</p>}
      <div className="issue-toolbar">
        <p role="status"><strong>{picked.size}</strong> {picked.size === 1 ? "unit" : "units"} selected</p>
        {reviewing && <button className="cage-button" type="button" disabled={pending} onClick={() => {
          setSelectedOnly(true);
          setReviewing(false);
        }}>Change selection</button>}
        {reviewBeforeSubmit && !reviewing ? (
          <button className="primary" type="button" disabled={picked.size === 0} onClick={() => setReviewing(true)}>
            Review added units <RoomIcon name="arrow" />
          </button>
        ) : (
          <SubmitButton confirming={reviewing} disabled={picked.size === 0} />
        )}
      </div>
    </form>
  );
}
