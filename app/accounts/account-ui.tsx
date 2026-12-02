import Link from "next/link";
import type { ReactNode } from "react";
import { RoomIcon } from "../room-icon.tsx";
import type { accountsHref } from "./query.ts";

type AccountHref = ReturnType<typeof accountsHref>;

export function AccountsHeader({ area, action }: { area: "directory" | "appointments" | "departments"; action?: ReactNode }) {
  const title = area === "directory" ? "Accounts" : area === "appointments" ? "Head appointments" : "Departments";
  return (
    <>
      <header className="work-header accounts-heading"><h1>{title}</h1>{action}</header>
      <nav className="accounts-tabs" aria-label="Accounts sections">
        <Link href="/accounts" aria-current={area === "directory" ? "page" : undefined}>Account directory</Link>
        <Link href="/accounts/appointments" aria-current={area === "appointments" ? "page" : undefined}>Head appointments</Link>
        <Link href="/accounts/departments" aria-current={area === "departments" ? "page" : undefined}>Departments</Link>
      </nav>
    </>
  );
}

export function AccountFilters({ path, title, clear, children }: {
  path: AccountHref; title: string; clear?: AccountHref; children: ReactNode;
}) {
  return (
    <form className="account-panel account-filters" action={path} method="get" role="search" aria-label={title}>
      <h2><RoomIcon name="search" />{title}</h2>
      <div className="account-fields">
        {children}
        <div className="account-actions">
          <button className="primary" type="submit">Apply filters</button>
          {clear && <Link href={clear}>Clear filters</Link>}
        </div>
      </div>
    </form>
  );
}

export function AccountSearch({ value, label = "Search" }: { value: string; label?: string }) {
  return <label className="account-search"><span>{label}</span>
    <input type="search" name="q" defaultValue={value} placeholder="Name or registration number" />
  </label>;
}

export function AccountResults({ title, range, page, pageCount, href, empty, children }: {
  title: string; range: string; page: number; pageCount: number;
  href: (page: number) => AccountHref; empty?: string; children: ReactNode;
}) {
  return (
    <section className="account-panel account-results" aria-label={title}>
      <header className="account-results-head"><h2>{title}</h2><p>{range}</p></header>
      {empty ? <p className="account-empty">{empty}</p> : children}
      {pageCount > 1 && (
        <nav className="account-pager" aria-label={`${title} pages`}>
          {page > 1 && <Link className="cage-button" href={href(page - 1)} rel="prev">Previous</Link>}
          <span>Page {page} of {pageCount}</span>
          {page < pageCount && <Link className="cage-button" href={href(page + 1)} rel="next">Next</Link>}
        </nav>
      )}
    </section>
  );
}

export function AccountFeedback({ error, message }: { error?: string; message?: string }) {
  return <>
    {error && <p className="note" role="alert">{error}</p>}
    {message && <p className="note" role="status">{message}</p>}
  </>;
}

export function PasswordFields() {
  return <>
    <label className="field"><span>Password</span><input name="password" type="password" required minLength={8} autoComplete="new-password" /></label>
    <label className="field"><span>Confirm password</span><input name="again" type="password" required minLength={8} autoComplete="new-password" /></label>
  </>;
}
