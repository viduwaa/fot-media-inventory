"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import { signIn } from "../desk.ts";
import { RoomIcon } from "../room-icon.tsx";

function SignInButton() {
  const { pending } = useFormStatus();
  return (
    <button className="auth-submit" type="submit" disabled={pending}>
      {pending ? "Signing in…" : "Sign in"} <RoomIcon name="arrow" />
    </button>
  );
}

export function SignInForm({ failed }: { failed: boolean }) {
  const [visible, setVisible] = useState(false);
  return (
    <form action={signIn} className="auth-form" onSubmit={() => setVisible(false)}>
      {failed && <p className="account-feedback" data-error role="alert">Sign-in failed. Check your login and password and try again.</p>}
      <label className="field">
        <span>Name, registration number, or email</span>
        <input name="login" required autoComplete="username" autoCapitalize="none" spellCheck={false} />
      </label>
      <div className="field">
        <label htmlFor="sign-in-password">Password</label>
        <div className="auth-password">
          <input id="sign-in-password" name="password" type={visible ? "text" : "password"} required autoComplete="current-password" />
          <button type="button" aria-label={visible ? "Hide password" : "Show password"}
            onClick={() => setVisible(!visible)}>
            <RoomIcon name={visible ? "eyeOff" : "eye"} />
          </button>
        </div>
      </div>
      <SignInButton />
    </form>
  );
}
