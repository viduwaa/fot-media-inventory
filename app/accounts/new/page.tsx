import Link from "next/link";
import { ruleInWords } from "../../words.ts";
import { AccountFeedback, PasswordFields } from "../account-ui.tsx";
import { invitePerson } from "../actions.ts";
import { accountManager } from "../gate.ts";
import { accountText, type AccountParams } from "../query.ts";

export const metadata = { title: "Create account" };

export default async function CreateAccountPage({ searchParams }: { searchParams: Promise<AccountParams> }) {
  await accountManager();
  const params = await searchParams;
  const error = accountText(params.error);

  return (
    <>
      <header className="work-header accounts-heading">
        <h1>Create account</h1><Link className="back" href="/accounts">Back to accounts</Link>
      </header>
      <AccountFeedback error={error ? ruleInWords(error) : undefined} />
      <form className="account-editor account-panel" action={invitePerson}>
        <label className="field"><span>Name</span><input name="name" required /></label>
        <label className="field"><span>Registration number</span><input name="registrationNumber" required /></label>
        <label className="field"><span>Role</span>
          <select name="kind" defaultValue="technical_officer">
            <option value="technical_officer">Technical officer</option><option value="board_member">Board member</option>
          </select>
        </label>
        <PasswordFields />
        <button className="primary" type="submit">Create account</button>
      </form>
    </>
  );
}
