"use client";

import { BadgeVerified, LogOut, TriangleAlert } from "kubai-icons-react";
import type { ComponentType } from "react";

const labels = {
  "left-good": "Left as good",
  "left-issues": "Left with issues",
  "still-out": "Still out",
  "back-good": "Good",
  "back-issues": "Has issues",
} as const;

export type MarkKind = keyof typeof labels;

type IconProps = {
  size?: number;
  color?: string;
  variant?: "soft";
  title?: string;
  trigger?: "hover" | "parent";
};

const specs: Record<MarkKind, { Icon: ComponentType<IconProps>; color: string }> = {
  "left-good": { Icon: BadgeVerified, color: "#27614d" },
  "back-good": { Icon: BadgeVerified, color: "#27614d" },
  "left-issues": { Icon: TriangleAlert, color: "#842f27" },
  "back-issues": { Icon: TriangleAlert, color: "#842f27" },
  "still-out": { Icon: LogOut, color: "#142922" },
};

export function Mark({ kind, compact = false }: { kind: MarkKind; compact?: boolean }) {
  const label = labels[kind];
  const { Icon, color } = specs[kind];
  return (
    <span className={`mark mark-${kind}${compact ? " mark-compact" : ""}`} data-kubai-trigger>
      <Icon size={compact ? 22 : 28} color={color} variant="soft" trigger="parent" title={compact ? undefined : label} />
      <span className={compact ? "vh" : undefined}>{label}</span>
    </span>
  );
}
