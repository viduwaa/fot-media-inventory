import Link from "next/link";

type TrailStep = {
  key: string;
  label: string;
  href?: "/issue" | `/issue/${"event" | "attendance" | "units" | "check"}` | "/receive" | `/receive/${string}`;
  current?: boolean;
};

function Trail({
  label,
  steps,
}: {
  label: string;
  steps: TrailStep[];
}) {
  return (
    <nav className="trail" aria-label={label}>
      {steps.map((step) =>
        step.current || !step.href ? (
          <span key={step.key} aria-current={step.current ? "step" : undefined}>
            {step.label}
          </span>
        ) : (
          <Link key={step.key} href={step.href}>
            {step.label}
          </Link>
        ),
      )}
    </nav>
  );
}

export function IssueTrail({
  current,
}: {
  current: "department" | "event" | "attendance" | "units" | "check";
}) {
  const steps: TrailStep[] = [
    { key: "department", label: "Department", href: "/issue" },
    { key: "event", label: "Event", href: "/issue/event" },
    { key: "attendance", label: "Attendance", href: "/issue/attendance" },
    { key: "units", label: "Units", href: "/issue/units" },
    { key: "check", label: "Review" },
  ];
  const position = steps.findIndex((step) => step.key === current);
  return (
    <Trail
      label="Issue"
      steps={steps.map((step, index) => ({
        ...step,
        href: index < position ? step.href : undefined,
        current: index === position,
      }))}
    />
  );
}

export function ReceiveTrail({
  current,
  slipId,
}: {
  current: "units" | "review";
  slipId: string;
}) {
  const steps: TrailStep[] = [
    { key: "slips", label: "Open issuances", href: "/receive" },
    {
      key: "units",
      label: "Inspect units",
      href: current === "review" ? `/receive/${slipId}` : undefined,
    },
    {
      key: "review",
      label: "Review return",
    },
  ];
  return (
    <Trail
      label="Receive"
      steps={steps.map((step) => ({ ...step, current: step.key === current }))}
    />
  );
}
