import { redirect } from "next/navigation";
import { MediaLogo } from "../brand.tsx";
import { currentPerson } from "../session.ts";
import { SignInForm } from "./form.tsx";
import "./sign-in.css";

export const metadata = {
  title: "Sign in",
};

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const [person, { error }] = await Promise.all([currentPerson(), searchParams]);
  if (person) redirect("/board");

  return (
    <div className="auth-content">
      <header className="auth-brand">
        <div className="auth-brand-mark"><MediaLogo /></div>
        <h1>FOT Media <span>Inventory System</span></h1>
        <p>Faculty of Technology</p>
      </header>
      <section className="auth-signin" aria-labelledby="sign-in-heading">
        <div className="auth-signin-inner">
          <h2 id="sign-in-heading">Sign in</h2>
          <SignInForm key={error} failed={error === "sign-in failed"} />
          <p className="auth-help">Need a password? Ask the president or vice president.</p>
        </div>
      </section>
    </div>
  );
}
