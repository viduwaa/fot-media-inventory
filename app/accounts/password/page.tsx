import Link from "next/link";
import { personById } from "../../../modules/db/identity.ts";
import { officeInWords, ruleInWords } from "../../words.ts";
import { AccountFeedback, PasswordFields } from "../account-ui.tsx";
import { setPassword } from "../actions.ts";
import { accountManager } from "../gate.ts";
import { accountText, returnToAccounts, type AccountParams } from "../query.ts";

export const metadata = { title: "Set first password" };

export default async function FirstPasswordPage({ searchParams }: { searchParams: Promise<AccountParams> }) {
  await accountManager();
  const params = await searchParams;
  const person = await personById(accountText(params.person));
  const back = accountText(params.back);
  const error = accountText(params.error);

  return (
    <>
      <header className="work-header accounts-heading">
        <h1>Set first password</h1><Link className="back" href={returnToAccounts("/accounts", back)}>Back to accounts</Link>
      </header>
      <AccountFeedback error={error ? ruleInWords(error) : undefined} />
      {person?.office ? (
        <section className="account-editor account-panel">
          <h2>{person.name}</h2>
          <p className="account-subline">{officeInWords(person.office)}{person.registrationNumber ? ` · ${person.registrationNumber}` : ""}</p>
          {person.passwordHash ? <p className="note">This account already has a password.</p> : (
            <form action={setPassword.bind(null, person.id, back)}>
              <PasswordFields />
              <button className="primary" type="submit">Set first password</button>
            </form>
          )}
        </section>
      ) : <p className="note" role="alert">That account is unavailable.</p>}
    </>
  );
}
