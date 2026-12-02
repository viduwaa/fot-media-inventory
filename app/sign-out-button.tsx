"use client";

import { useFormStatus } from "react-dom";
import { RoomIcon } from "./room-icon.tsx";

export function SignOutButton() {
  const { pending } = useFormStatus();
  return (
    <button className="account-action sign-out" type="submit" disabled={pending}>
      <RoomIcon name="signOut" /> {pending ? "Signing out…" : "Sign out"}
    </button>
  );
}
