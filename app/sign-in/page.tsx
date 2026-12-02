import { signIn } from "../desk.ts";
import { ruleInWords } from "../words.ts";

export const metadata = {
  title: "Sign in",
};

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;

  return (
    <div className="auth-content">
      <header className="work-header">
        <div>
          <h1>Who is at the desk</h1>
          <p className="lead">
            Sign in with your name, registration number, or email, then your password.
          </p>
        </div>
      </header>
      <section className="work-panel" aria-labelledby="sign-in-heading">
        <h2 id="sign-in-heading">Sign in</h2>
        {error && <p className="note" role="alert">{ruleInWords(error)}</p>}
        <form action={signIn}>
          <label className="field">
            <span>Name, registration number, or email</span>
            <input name="login" required autoComplete="username" />
          </label>
          <label className="field">
            <span>Password</span>
            <input name="password" type="password" required autoComplete="current-password" />
          </label>
          <button className="primary" type="submit">Sign in</button>
        </form>
        <p className="note">
          Ask the president or vice president if your account does not have a password yet.
        </p>
      </section>
    </div>
  );
}
