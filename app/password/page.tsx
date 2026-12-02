import Link from "next/link";
import { personAtDesk } from "../session.ts";
import { ruleInWords } from "../words.ts";
import { changePassword } from "./actions.ts";

export const metadata = { title: "Password" };

export default async function PasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; saved?: string }>;
}) {
  const person = await personAtDesk();
  const { error, saved } = await searchParams;

  return (
    <>
      <header className="work-header">
        <div>
          <h1>Password</h1>
          <p className="lead">
            Change the password for {person.name}. The desk keeps a hash and does not
            show the password again.
          </p>
        </div>
      </header>
      {saved ? <p className="note" role="status">Password saved.</p> : null}
      {error ? <p className="note" role="alert">{ruleInWords(error)}</p> : null}
      <form action={changePassword}>
        <label className="field">
          <span>Current password</span>
          <input name="current" type="password" required autoComplete="current-password" />
        </label>
        <label className="field">
          <span>New password</span>
          <input name="password" type="password" required autoComplete="new-password" />
        </label>
        <label className="field">
          <span>New password again</span>
          <input name="again" type="password" required autoComplete="new-password" />
        </label>
        <button className="primary" type="submit">
          Change password
        </button>
      </form>
      <p>
        <Link className="back" href="/board">
          Back to the board
        </Link>
      </p>
    </>
  );
}
