import type { ReactNode } from "react";
import "./issue.css";

export default function IssueLayout({ children }: { children: ReactNode }) {
  return <div className="issue-desk">{children}</div>;
}
