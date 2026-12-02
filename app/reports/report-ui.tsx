import type { ReactNode } from "react";
import Link from "next/link";
import { RoomIcon } from "../room-icon.tsx";
import { whenInWords } from "../words.ts";
import { reportHref, type ReportPath } from "./query.ts";

const reportSections = [
  { href: "/reports/event", label: "By event", icon: "calendar" },
  { href: "/reports/member", label: "By person", icon: "people" },
  { href: "/reports/outstanding", label: "Still out", icon: "box" },
] as const;

export function ReportHeader({ title, current }: { title: string; current: ReportPath }) {
  return (
    <>
      <header className="work-header report-heading"><h1>{title}</h1></header>
      <nav className="report-sections" aria-label="Report types">
        {reportSections.map(({ href, label, icon }) => (
          <Link key={href} href={href} aria-current={href === current ? "page" : undefined}>
            <RoomIcon name={icon} />{label}
          </Link>
        ))}
      </nav>
    </>
  );
}

export function ReportFilters({ path, title, clear, submit = "Apply filters", children }: {
  path: ReportPath; title: string; clear?: ReturnType<typeof reportHref>; submit?: string; children: ReactNode;
}) {
  return (
    <form className="report-filters" method="get" action={path} role="search" aria-label={title} key={clear ?? path}>
      <h2><RoomIcon name="search" />{title}</h2>
      <div className="report-filter-fields">
        {children}
        <div className="report-filter-actions">
          <button className="primary" type="submit">{submit}</button>
          {clear && <Link href={clear}>Clear filters</Link>}
        </div>
      </div>
    </form>
  );
}

export function ReportSearch({ value, placeholder }: { value: string; placeholder: string }) {
  return <label className="report-search-field">
    <span>Search</span><input type="search" name="q" defaultValue={value} placeholder={placeholder} />
  </label>;
}

export function ReportDates({ from, to, label }: { from: string; to: string; label: string }) {
  return <>
    <label><span>{label} from</span><input type="date" name="from" defaultValue={from} /></label>
    <label><span>{label} to</span><input type="date" name="to" defaultValue={to} /></label>
  </>;
}

export function ReportSelect({ name, label, value, options }: {
  name: string; label: string; value: string; options: readonly (readonly [string, string])[];
}) {
  return (
    <label>
      <span>{label}</span>
      <select name={name} defaultValue={value}>
        {options.map(([key, text]) => <option key={key} value={key}>{text}</option>)}
      </select>
    </label>
  );
}

export function ReportTime({ value }: { value?: string | null }) {
  return value && !Number.isNaN(Date.parse(value))
    ? <time dateTime={value}>{whenInWords(value)}</time>
    : <>{whenInWords(value)}</>;
}

export function ReportResults({ title, countLabel, empty, page, pageCount, href, children }: {
  title: string;
  countLabel: string;
  empty?: string;
  page: number;
  pageCount: number;
  href: (page: number) => ReturnType<typeof reportHref>;
  children: ReactNode;
}) {
  return (
    <section className="report-results" aria-label={title}>
      <header className="report-results-header"><h2>{title}</h2><p>{countLabel}</p></header>
      {empty ? <p className="report-empty">{empty}</p> : children}
      {pageCount > 1 && (
        <nav className="report-pagination" aria-label={`${title} pages`}>
          {page > 1 && <Link className="cage-button" href={href(page - 1)} rel="prev">Previous</Link>}
          <span>Page {page} of {pageCount}</span>
          {page < pageCount && <Link className="cage-button" href={href(page + 1)} rel="next">Next</Link>}
        </nav>
      )}
    </section>
  );
}
