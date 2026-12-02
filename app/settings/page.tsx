import { cookies } from "next/headers";
import { signOut } from "../desk.ts";
import { RoomIcon } from "../room-icon.tsx";
import { personAtDesk } from "../session.ts";
import { SignOutButton } from "../sign-out-button.tsx";
import { ACCENT_COOKIE, THEME_COOKIE, resolveAccent, resolveTheme } from "../theme.ts";
import { officeInWords, ruleInWords } from "../words.ts";
import { changePassword } from "./actions.ts";
import { AppearanceSettings } from "./appearance.tsx";
import "./settings.css";

export const metadata = { title: "Settings" };

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; saved?: string }>;
}) {
  const [person, jar, { error, saved }] = await Promise.all([personAtDesk(), cookies(), searchParams]);

  return (
    <div className="settings-desk">
      <header className="work-header"><h1>Settings</h1></header>
      <div className="settings-grid">
        <section className="settings-card settings-account" aria-labelledby="settings-account">
          <header>
            <span className="settings-icon"><RoomIcon name="people" /></span>
            <h2 id="settings-account">Your account</h2>
          </header>
          <dl>
            <div><dt>Name</dt><dd>{person.name}</dd></div>
            <div><dt>Role</dt><dd>{officeInWords(person.office)}</dd></div>
          </dl>
          <form action={signOut}><SignOutButton /></form>
        </section>
        <section className="settings-card settings-appearance" aria-labelledby="settings-appearance">
          <header>
            <span className="settings-icon"><RoomIcon name="settings" /></span>
            <div>
              <h2 id="settings-appearance">Appearance</h2>
              <p>Changes apply immediately and are saved on this browser.</p>
            </div>
          </header>
          <AppearanceSettings
            initialTheme={resolveTheme(jar.get(THEME_COOKIE)?.value)}
            initialAccent={resolveAccent(jar.get(ACCENT_COOKIE)?.value)}
          />
        </section>
        <section className="settings-card settings-password" aria-labelledby="change-password">
          <header>
            <span className="settings-icon"><RoomIcon name="lock" /></span>
            <h2 id="change-password">Change password</h2>
          </header>
          {saved === "1" && <p className="account-feedback" role="status">Password saved.</p>}
          {error && <p className="account-feedback" data-error role="alert">{ruleInWords(error)}</p>}
          <form action={changePassword}>
            <label className="field"><span>Current password</span>
              <input name="current" type="password" required autoComplete="current-password" />
            </label>
            <label className="field"><span>New password</span>
              <input name="password" type="password" required minLength={8} autoComplete="new-password" aria-describedby="password-length" />
            </label>
            <p id="password-length" className="settings-hint">Use at least 8 characters.</p>
            <label className="field"><span>Confirm new password</span>
              <input name="again" type="password" required autoComplete="new-password" />
            </label>
            <button className="primary" type="submit">Save password</button>
          </form>
        </section>
      </div>
    </div>
  );
}
