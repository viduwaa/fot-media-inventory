import type { ReactNode } from "react";
import "./receive.css";

export default function ReceiveLayout({ children }: { children: ReactNode }) {
  return <div className="receive-desk">{children}</div>;
}
