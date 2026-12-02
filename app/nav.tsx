"use client";

import type { Route } from "next";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { RoomIcon } from "./room-icon.tsx";
import type { CaseThemeId, TapeAccentId } from "./theme.ts";
import { ThemeSwitcher } from "./theme-switcher.tsx";

const destinations = {
  board: { href: "/board", label: "Board", icon: "board" },
  inventory: { href: "/inventory", label: "Inventory", icon: "box" },
  issue: { href: "/issue", label: "Issue", icon: "plus" },
  receive: { href: "/receive", label: "Receive", icon: "return" },
  reports: { href: "/reports/event", section: "/reports", label: "Reports", icon: "report" },
  accounts: { href: "/accounts", label: "Accounts", icon: "people" },
  members: { href: "/members", label: "Members", icon: "people" },
} as const;

const pageLabels: Partial<Record<string, string>> = {
  "/inventory/new": "Add unit",
  "/issue/event": "Event",
  "/issue/attendance": "Attendance",
  "/issue/units": "Pick units",
  "/issue/check": "Review issue",
  "/issue/done": "Issued",
  "/reports/outstanding": "Still out",
  "/reports/event": "By event",
  "/reports/member": "By person",
  "/accounts/new": "Create account",
  "/accounts/password": "Set first password",
  "/accounts/appointments": "Head appointments",
  "/accounts/departments": "Departments",
  "/members/new": "Add member",
};

type Crumb = { label: string; href: Route<`/receive/${string}`> };

function within(path: string, href: string) {
  return path === href || path.startsWith(`${href}/`);
}

function isInDestination(path: string, destination: (typeof destinations)[keyof typeof destinations]) {
  return within(path, "section" in destination ? destination.section : destination.href);
}

function roomBreadcrumbs(path: string): { parents: Crumb[]; current: string } | undefined {
  const [section, id, step] = path.slice(1).split("/");
  const board = destinations.board;

  if (path === board.href) return { parents: [], current: board.label };
  if (path === "/password") return { parents: [board], current: "Password" };
  if (section === "event" && id) return { parents: [board], current: "Event" };
  if (section === "issuance" && id) {
    return { parents: [board], current: `Issuance ${id}` };
  }

  const destination = Object.values(destinations).find((item) => isInDestination(path, item));
  if (!destination) return;
  if (path === destination.href) return { parents: [board], current: destination.label };

  const parents = [board, destination];
  if (path === "/accounts/appointments/edit") {
    return { parents: [...parents, { href: "/accounts/appointments", label: "Head appointments" }], current: "Appoint head" };
  }
  if (path === "/accounts/departments/new") {
    return { parents: [...parents, { href: "/accounts/departments", label: "Departments" }], current: "Add department" };
  }
  const pageLabel = pageLabels[path];
  if (pageLabel) return { parents, current: pageLabel };
  if (section === "inventory" && id) return { parents, current: id };
  if (section === "receive" && id) {
    const inspection = { href: `/receive/${id}`, label: `Issuance ${id}` } as const;
    if (step === "check") return { parents: [...parents, inspection], current: "Review return" };
    if (step === "done") return { parents, current: "Return summary" };
    return { parents, current: inspection.label };
  }
}

export function RoomNav({
  canIssue,
  canReceive,
  canReport,
  canAccounts,
  canMembers,
}: {
  canIssue: boolean;
  canReceive: boolean;
  canReport: boolean;
  canAccounts: boolean;
  canMembers: boolean;
}) {
  const path = usePathname();
  const [openFor, setOpenFor] = useState<string | null>(null);
  const expanded = openFor === path;
  const links = [
    destinations.board,
    destinations.inventory,
    ...(canIssue ? [destinations.issue] : []),
    ...(canReceive ? [destinations.receive] : []),
    ...(canReport ? [destinations.reports] : []),
    ...(canAccounts ? [destinations.accounts] : []),
    ...(canMembers ? [destinations.members] : []),
  ];

  return (
    <>
      <button className="room-nav-toggle" type="button" aria-expanded={expanded} aria-controls="room-nav"
        onClick={() => setOpenFor(expanded ? null : path)}>
        <RoomIcon name="menu" /> Menu
      </button>
      <nav className="room-nav" id="room-nav" aria-label="Room" data-open={expanded ? "" : undefined}>
        {links.map((link) => (
          <Link key={link.href} href={link.href} aria-current={isInDestination(path, link) ? "page" : undefined}
            onClick={() => setOpenFor(null)}>
            <RoomIcon name={link.icon} />{link.label}
          </Link>
        ))}
      </nav>
    </>
  );
}

export function RoomLocation({
  initialTheme,
  initialAccent,
}: {
  initialTheme: CaseThemeId;
  initialAccent: TapeAccentId;
}) {
  const path = usePathname();
  const breadcrumbs = roomBreadcrumbs(path);

  return (
    <div className="cage-topbar">
      {breadcrumbs ? (
        <nav aria-label="Breadcrumb">
          <ol className="cage-breadcrumbs" role="list">
            {breadcrumbs.parents.map(({ href, label }) => (
              <li key={href}>
                <Link href={href}>{label}</Link>
                <RoomIcon name="right" />
              </li>
            ))}
            <li><strong aria-current="page">{breadcrumbs.current}</strong></li>
          </ol>
        </nav>
      ) : (
        <span />
      )}
      <div className="cage-topbar-tools">
        {path === "/board" && <span className="cage-topbar-clock">Sri Lanka time</span>}
        <ThemeSwitcher initialTheme={initialTheme} initialAccent={initialAccent} placement="topbar" />
      </div>
    </div>
  );
}

export function RoomPasswordLink() {
  const path = usePathname();
  return <Link href="/password" aria-current={path === "/password" ? "page" : undefined}>Password</Link>;
}
