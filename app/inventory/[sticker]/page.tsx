import Link from "next/link";
import { deskActions } from "../../../modules/db/identity.ts";
import { listCategories, listUnitNotes, unitBySticker } from "../../../modules/db/inventory.ts";
import { findOpenSlipIdForUnit } from "../../../modules/db/lending.ts";
import type { UnitNote } from "../../../modules/db/types.ts";
import { canChangeCondition } from "../../../modules/inventory/rules.ts";
import { personAtDesk } from "../../session.ts";
import { ruleInWords } from "../../words.ts";
import {
  releaseThisUnit,
  saveCategory,
  saveCondition,
  saveRecordNote,
  withholdThisUnit,
} from "../actions.ts";
import { ConditionPick } from "../condition-pick.tsx";
import { inventoryHref, readInventoryQuery, type InventorySearchParams } from "../query.ts";
import { availabilityLabels, UnitStatus } from "../unit-status.tsx";

function noteLine(note: UnitNote): string {
  if (note.kind === "repair") return `Repair. ${note.body}`;
  if (note.slipId) return `Issuance ${note.slipId}. ${note.body}`;
  return note.body;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ sticker: string }>;
}) {
  const { sticker } = await params;
  return { title: sticker };
}

export default async function UnitPage({
  params,
  searchParams,
}: {
  params: Promise<{ sticker: string }>;
  searchParams: Promise<InventorySearchParams>;
}) {
  const person = await personAtDesk();
  const { sticker } = await params;
  const context = await searchParams;
  const error = typeof context.error === "string" ? context.error : undefined;
  const filters = readInventoryQuery(context);
  const back = inventoryHref(filters);
  const unit = await unitBySticker(sticker);
  if (!unit) {
    return (
      <>
        <header className="work-header">
          <div>
            <h1>Not in the room</h1>
            <p className="lead">{sticker} is not in the room.</p>
          </div>
        </header>
        <p>
          <Link className="back" href={back}>
            Back to inventory
          </Link>
        </p>
      </>
    );
  }

  const canEdit = deskActions(person.office).editInventory;
  const [notes, openSlipId, categories] = await Promise.all([
    listUnitNotes(unit.sticker),
    unit.availability === "out" ? findOpenSlipIdForUnit(unit.sticker) : Promise.resolve(null),
    canEdit ? listCategories() : Promise.resolve([]),
  ]);
  const conditionOpen = canChangeCondition(unit.availability);

  return (
    <>
      <header className="work-header">
        <div>
          <h1>{unit.name}</h1>
          {unit.description && <p className="lead">{unit.description}</p>}
        </div>
        <Link className="back" href={back}>Back to inventory</Link>
      </header>
      {error ? <p className="note" role="alert">{ruleInWords(error)}</p> : null}
      <dl className="pairs">
        <dt>Sticker</dt>
        <dd className="code">{unit.sticker}</dd>
        <dt>Category</dt>
        <dd>{unit.category}</dd>
        <dt>Condition</dt>
        <dd><UnitStatus state={unit.condition} /></dd>
        <dt>Availability</dt>
        <dd><UnitStatus state={unit.availability} /></dd>
        <dt>Manufacturer serial</dt>
        <dd>{unit.manufacturerSerial ?? "No manufacturer serial"}</dd>
      </dl>

      {canEdit ? (
        <>
          <h2>Equipment category</h2>
          <form action={saveCategory.bind(null, unit.sticker, filters)}>
            <label className="field">
              <span>Category</span>
              <select name="category" required defaultValue={categories.includes(unit.category) ? unit.category : ""}>
                <option value="" disabled>Choose a category</option>
                {categories.map((category) => <option key={category}>{category}</option>)}
              </select>
            </label>
            <button className="primary" type="submit">Save category</button>
          </form>

          <h2>Condition</h2>
          {conditionOpen ? (
            <form action={saveCondition.bind(null, unit.sticker, filters)}>
              <ConditionPick defaultCondition={unit.condition} />
              <button className="primary" type="submit">
                Save condition
              </button>
            </form>
          ) : (
            <p className="note">{ruleInWords("condition cannot change while out")}</p>
          )}

          <h2>{availabilityLabels[unit.availability]}</h2>
          {unit.availability === "in_room" ? (
            <form action={withholdThisUnit.bind(null, unit.sticker, filters)}>
              <p className="lead">Withheld gear stays in our care and cannot be issued.</p>
              <button className="primary" type="submit">
                Withhold this unit
              </button>
            </form>
          ) : null}
          {unit.availability === "withheld" ? (
            <form action={releaseThisUnit.bind(null, unit.sticker, filters)}>
              <p className="lead">Release puts it back in the room.</p>
              <button className="primary" type="submit">
                Release this unit
              </button>
            </form>
          ) : null}
          {unit.availability === "out" && openSlipId ? (
            <p className="note">
              Out on <Link href={`/issuance/${openSlipId}`}>issuance {openSlipId}</Link>.
            </p>
          ) : null}

          <h2>A note for the record</h2>
          <form action={saveRecordNote.bind(null, unit.sticker, filters)}>
            <fieldset className="choices">
              <legend className="vh">Kind of note</legend>
              <label className="choice">
                <input type="radio" name="kind" value="repair" defaultChecked />
                <span>Repair</span>
              </label>
              <label className="choice">
                <input type="radio" name="kind" value="note" />
                <span>Note</span>
              </label>
            </fieldset>
            <label className="issue-note">
              <span>What should the record say</span>
              <textarea name="body" required rows={3} />
            </label>
            <button className="primary" type="submit">
              Save the note
            </button>
          </form>
        </>
      ) : null}

      <h2>Issue notes</h2>
      {notes.length === 0 ? (
        <p className="note">No issue notes yet.</p>
      ) : (
        <ul className="notes">
          {notes.map((note, index) => (
            <li key={`${note.kind}-${note.slipId ?? "room"}-${index}`}>
              {noteLine(note)}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
