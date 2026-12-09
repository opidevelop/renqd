import { redirect } from "next/navigation";

export default function LegacySoundcheckProfilePage() {
  redirect("/profile?section=soundcheck");
}
