import type { ReactNode } from "react";
import "./event.css";

export default function EventLayout({ children }: { children: ReactNode }) {
  return <div className="event-desk">{children}</div>;
}
