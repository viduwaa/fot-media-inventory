import type { ReactNode } from "react";
import "./accounts.css";

export default function AccountsLayout({ children }: { children: ReactNode }) {
  return <div className="accounts-desk">{children}</div>;
}
