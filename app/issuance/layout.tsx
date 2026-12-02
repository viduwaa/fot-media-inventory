import type { ReactNode } from "react";
import "./issuance.css";

export default function IssuanceLayout({ children }: { children: ReactNode }) {
  return <div className="issuance-desk">{children}</div>;
}
