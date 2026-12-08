"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabase";

const back = (fd: FormData) => String(fd.get("path") || "/");
const go = (path: string, key: "error" | "notice", msg: string) => redirect(`${path}${path.includes("?") ? "&" : "?"}${key}=${encodeURIComponent(msg)}`);

async function findUser(email: string) {
  const supabase = await supabaseServer();
  const { data } = await supabase.rpc("find_user_by_email", { e: email });
  return (data ?? [])[0] as { id: string; display_name: string | null } | undefined;
}

/** Commissioner or site admin names a team manager (up to 3 per team, enforced by the database). */
export async function addManager(fd: FormData) {
  const path = back(fd);
  const email = String(fd.get("email") || "").trim();
  const u = await findUser(email);
  if (!u) go(path, "error", `No Lacrosse HQ account uses ${email}. They need to create a profile first.`);
  const supabase = await supabaseServer();
  const { error } = await supabase.from("team_managers").insert({ team_id: Number(fd.get("team_id")), user_id: u!.id });
  if (error) go(path, "error", error.message.includes("at most 3") ? "That team already has 3 managers." : error.code === "23505" ? "They're already a manager of that team." : "Only the commissioner can add managers.");
  revalidatePath(path.split("?")[0]);
  go(path, "notice", `${u!.display_name ?? email} is now a manager.`);
}

export async function removeManager(fd: FormData) {
  const path = back(fd);
  const supabase = await supabaseServer();
  await supabase.from("team_managers").delete().eq("team_id", Number(fd.get("team_id"))).eq("user_id", String(fd.get("user_id")));
  revalidatePath(path.split("?")[0]);
  redirect(path);
}

/** A manager lets someone keep their team's book for today only. */
export async function grantPass(fd: FormData) {
  const path = back(fd);
  const email = String(fd.get("email") || "").trim();
  const u = await findUser(email);
  if (!u) go(path, "error", `No Lacrosse HQ account uses ${email}. They need to create a profile first.`);
  const supabase = await supabaseServer();
  const { error } = await supabase.from("book_passes").insert({ team_id: Number(fd.get("team_id")), user_id: u!.id });
  if (error) go(path, "error", error.code === "23505" ? "They already have a pass for today." : "Only that team's managers can give a day pass.");
  revalidatePath(path.split("?")[0]);
  go(path, "notice", `${u!.display_name ?? email} can keep the game sheet until midnight tonight.`);
}

export async function revokePass(fd: FormData) {
  const path = back(fd);
  const supabase = await supabaseServer();
  await supabase.from("book_passes").delete().eq("id", Number(fd.get("pass_id")));
  revalidatePath(path.split("?")[0]);
  redirect(path);
}

/** Site admins pick each league's commissioner. */
export async function setCommissioner(fd: FormData) {
  const path = back(fd);
  const email = String(fd.get("email") || "").trim();
  const u = await findUser(email);
  if (!u) go(path, "error", `No Lacrosse HQ account uses ${email}. They need to create a profile first.`);
  const supabase = await supabaseServer();
  const { error } = await supabase.from("leagues").update({ commissioner_id: u!.id }).eq("id", Number(fd.get("league_id")));
  if (error) go(path, "error", "Only a Lacrosse HQ admin can choose the commissioner.");
  revalidatePath(path.split("?")[0]);
  go(path, "notice", `${u!.display_name ?? email} is now the commissioner.`);
}

/** Site admins edit the homepage spotlight under the search bar. */
export async function saveSpotlight(fd: FormData) {
  const supabase = await supabaseServer();
  const t = (k: string, max: number) => String(fd.get(k) ?? "").trim().slice(0, max) || null;
  const url = (k: string) => { const v = t(k, 500); return v && /^(https:\/\/|\/)/i.test(v) ? v : null; };
  const accent = String(fd.get("accent") || "");
  const title = t("title", 90);
  if (!title) redirect(`/admin?error=${encodeURIComponent("The spotlight needs a title.")}#spotlight`);
  const { data, error } = await supabase.from("site_spotlight").update({
    enabled: fd.get("enabled") === "on", eyebrow: t("eyebrow", 40), title, body: t("body", 300), image_url: url("image_url"),
    primary_label: t("primary_label", 40), primary_url: url("primary_url"), secondary_label: t("secondary_label", 40), secondary_url: url("secondary_url"),
    accent: /^#[0-9a-f]{6}$/i.test(accent) ? accent : "#e8243c", updated_at: new Date().toISOString(),
  }).eq("id", 1).select("id");
  revalidatePath("/");
  redirect(`/admin?${error || !data?.length ? "error=" + encodeURIComponent("The spotlight couldn't be saved.") : "notice=" + encodeURIComponent("Homepage spotlight saved.")}#spotlight`);
}
