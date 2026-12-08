"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { supabaseServer } from "@/lib/supabase";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Sends one message. The database only accepts it as coming from the signed-in person. */
export async function sendMessage(fd: FormData) {
  const to = String(fd.get("to") || "");
  const body = String(fd.get("body") || "").trim().slice(0, 2000);
  if (!UUID.test(to)) redirect("/messages");
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(`/messages/${to}`)}`);
  if (!body) redirect(`/messages/${to}`);
  const { error } = await supabase.from("direct_messages").insert({ sender_id: user.id, recipient_id: to, body });
  if (error) redirect(`/messages/${to}?error=${encodeURIComponent("That message didn't send. Make sure you've finished your profile, then try again.")}`);
  revalidatePath(`/messages/${to}`);
  revalidatePath("/messages");
  redirect(`/messages/${to}#latest`);
}
