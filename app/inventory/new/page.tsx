import Link from "next/link";
import { redirect } from "next/navigation";
import { deskActions } from "../../../modules/db/identity.ts";
import { listCategories, listUnits } from "../../../modules/db/inventory.ts";
import { nextSticker } from "../../../modules/inventory/rules.ts";
import { personAtDesk } from "../../session.ts";
import { ruleInWords } from "../../words.ts";
import { createUnit } from "../actions.ts";
import { ConditionPick } from "../condition-pick.tsx";

export const metadata = { title: "Add a unit" };

export default async function AddUnitPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const person = await personAtDesk();
  if (!deskActions(person.office).editInventory) redirect("/inventory");
  const { error } = await searchParams;
  const [units, categoryList] = await Promise.all([listUnits(), listCategories()]);
  const sticker = nextSticker(units.map((unit) => unit.sticker));

  return (
    <>
      <header className="work-header">
        <div>
          <h1>Add a unit</h1>
          <p className="lead">
            The sticker is assigned when you save. This one will be {sticker}. It
            starts in the room or withheld, never out.
          </p>
        </div>
      </header>
      {error ? <p className="note" role="alert">{ruleInWords(error)}</p> : null}
      <form action={createUnit}>
        <label className="field">
          <span>Name</span>
          <input name="name" required />
        </label>
        <label className="field">
          <span>Category</span>
          <select name="category" required defaultValue="">
            <option value="" disabled>Choose a category</option>
            {categoryList.map((category) => (
              <option key={category}>{category}</option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Manufacturer serial</span>
          <input name="manufacturerSerial" />
        </label>
        <fieldset className="choices">
          <legend className="vh">Where it starts</legend>
          <label className="choice">
            <input type="radio" name="availability" value="in_room" defaultChecked />
            <span>In the room</span>
          </label>
          <label className="choice">
            <input type="radio" name="availability" value="withheld" />
            <span>Withheld</span>
          </label>
        </fieldset>
        <ConditionPick defaultCondition="good" />
        <button className="primary" type="submit">
          Add this unit
        </button>
      </form>
      <p>
        <Link className="back" href="/inventory">
          Back to inventory
        </Link>
      </p>
    </>
  );
}
