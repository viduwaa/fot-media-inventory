import type { ReactNode } from "react";
import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans } from "next/font/google";
import { cookies } from "next/headers";
import Link from "next/link";
import { deskActions } from "../modules/db/identity.ts";
import { can, mayAddMember } from "../modules/identity/permissions.ts";
import { signOut } from "./desk.ts";
import { RoomLocation, RoomNav, RoomPasswordLink } from "./nav.tsx";
import { RoomIcon } from "./room-icon.tsx";
import { currentPerson } from "./session.ts";
import { ACCENT_COOKIE, THEME_COOKIE, resolveAccent, resolveTheme } from "./theme.ts";
import { ThemeSwitcher } from "./theme-switcher.tsx";
import { officeInWords } from "./words.ts";
import "./globals.css";

const sans = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
  variable: "--font-sans",
});

export const metadata: Metadata = {
  title: {
    default: "FOT Media",
    template: "%s · FOT Media",
  },
  description: "The Faculty of Technology media equipment cage.",
};

export const viewport: Viewport = {
  themeColor: "#102b24",
};

export default async function RootLayout({
  children,
}: {
  children: ReactNode;
}) {
  const jar = await cookies();
  const person = await currentPerson();
  const actions = deskActions(person?.office ?? null);
  const canMembers = person
    ? mayAddMember(person.office, person.id, person.isCurrentHead ? person.id : null)
    : false;
  const theme = resolveTheme(jar.get(THEME_COOKIE)?.value);
  const accent = resolveAccent(jar.get(ACCENT_COOKIE)?.value);

  return (
    <html lang="en" className={sans.variable} data-theme={theme} data-accent={accent}>
      <body>
        <a className="skip" href="#ledger">
          Skip to the work
        </a>
        <div className="desk-shell" data-signed-in={person ? "" : undefined}>
          <header className="bar">
            <Link className="wordmark" href={person ? "/board" : "/sign-in"}>
              <RoomIcon name="case" />
              <span>FOT Media<span className="wordmark-subtitle">Equipment desk</span></span>
            </Link>
            {!person && <ThemeSwitcher initialTheme={theme} initialAccent={accent} placement="bar" />}
            {person && (
              <RoomNav
                canIssue={actions.issue}
                canReceive={person.office ? can(person.office, "receive") : false}
                canReport={actions.report}
                canAccounts={actions.manageAccounts}
                canMembers={canMembers}
              />
            )}
            {person && (
              <div className="who">
                <p>
                  <span className="who-name">{person.name}</span>
                  <span className="who-role">{officeInWords(person.office)}</span>
                </p>
                <RoomPasswordLink />
                <form action={signOut}>
                  <button type="submit">Sign out</button>
                </form>
              </div>
            )}
          </header>
          <div className="workspace">
            {person && <RoomLocation initialTheme={theme} initialAccent={accent} />}
            <main className="bench" id="ledger" tabIndex={-1}>
              {children}
            </main>
          </div>
        </div>
      </body>
    </html>
  );
}
