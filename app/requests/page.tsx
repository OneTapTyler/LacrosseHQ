import { redirect } from "next/navigation";

// Join requests now live under Notifications
export default function RequestsPage() {
  redirect("/notifications?tab=requests");
}
