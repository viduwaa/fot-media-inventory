import { redirect } from "next/navigation";

export default function PasswordPage() {
  redirect("/settings#change-password");
}
