import Link from "next/link";
import { ruleInWords } from "../../../words.ts";
import { AccountFeedback } from "../../account-ui.tsx";
import { createDepartment } from "../../actions.ts";
import { departmentCreator } from "../../gate.ts";
import { accountText, type AccountParams } from "../../query.ts";

export const metadata = { title: "Add department" };

export default async function AddDepartmentPage({ searchParams }: { searchParams: Promise<AccountParams> }) {
  await departmentCreator();
  const params = await searchParams;
  const error = accountText(params.error);
  const name = accountText(params.name);

  return (
    <>
      <header className="work-header accounts-heading">
        <h1>Add department</h1>
        <Link className="back" href="/accounts/departments">Back to departments</Link>
      </header>
      <AccountFeedback error={error ? ruleInWords(error) : undefined} />
      <form className="account-editor account-panel" action={createDepartment} key={name}>
        <label className="field">
          <span>Department name</span>
          <input name="name" required defaultValue={name} placeholder="e.g. Drone Operations" />
        </label>
        <p className="account-helper">
          A new department starts with an empty roster and no current head. Appoint a head for the current year before issuing gear to it.
        </p>
        <button className="primary" type="submit">Add department</button>
      </form>
    </>
  );
}
