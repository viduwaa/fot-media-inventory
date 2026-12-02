import type { ReactNode } from "react";
import "./members.css";

export default function MembersLayout({ children }: { children: ReactNode }) {
  return <div className="members-desk">{children}</div>;
}
