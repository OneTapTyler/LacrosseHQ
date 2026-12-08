"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { supabaseServer } from "@/lib/supabase";

// The database decides who can do each of these (see can_manage_club / is_club_member).

const mediaPrefix = (clubId: number) => `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/team-media/${clubId}/`;
const page = (clubId: number) => `/teams/${clubId}`;

export async function createTeamPost(clubId: number, url: string, mediaType: "image" | "video", kind: "highlight" | "trophy", caption: string) {
  if (!url.startsWith(mediaPrefix(clubId))) return { error: "That upload couldn't be found." };
  const supabase = await supabaseServer();
  const { error } = await supabase.from("club_posts").insert({
    club_id: clubId, media_url: url, media_type: mediaType === "video" ? "video" : "image",
    kind: kind === "trophy" ? "trophy" : "highlight", caption: caption.trim().slice(0, 500) || null,
  });
  if (error) return { error: "Only players on this team can post here." };
  revalidatePath(page(clubId));
  return {};
}

export async function deleteTeamPost(fd: FormData) {
  const clubId = Number(fd.get("club_id"));
  const supabase = await supabaseServer();
  await supabase.from("club_posts").delete().eq("id", Number(fd.get("post_id")));
  revalidatePath(page(clubId));
  redirect(`${page(clubId)}#highlights`);
}

export async function saveTeamInfo(fd: FormData) {
  const clubId = Number(fd.get("club_id"));
  const name = String(fd.get("name") || "").trim().slice(0, 60);
  const color = String(fd.get("color") || "");
  const supabase = await supabaseServer();
  const { data } = await supabase.from("clubs").update({
    name: name || undefined,
    hometown: String(fd.get("hometown") || "").trim().slice(0, 60) || null,
    bio: String(fd.get("bio") || "").trim().slice(0, 1000) || null,
    color: /^#[0-9a-f]{6}$/i.test(color) ? color : null,
  }).eq("id", clubId).select("id");
  revalidatePath(page(clubId));
  redirect(`${page(clubId)}?${data?.length ? "saved=1" : "error=" + encodeURIComponent("Only the team's managers can edit this.")}`);
}

export async function setTeamLogo(clubId: number, url: string | null) {
  if (url && !url.startsWith(mediaPrefix(clubId))) return { error: "That logo couldn't be saved." };
  const supabase = await supabaseServer();
  const { data } = await supabase.from("clubs").update({ logo_url: url }).eq("id", clubId).select("id");
  if (!data?.length) return { error: "Only the team's managers can change the logo." };
  revalidatePath(page(clubId));
  return {};
}

/** "This is the same team": point another league team at this team page. */
export async function linkTeam(fd: FormData) {
  const clubId = Number(fd.get("club_id"));
  const supabase = await supabaseServer();
  const { error } = await supabase.rpc("link_team_to_club", { tid: Number(fd.get("team_id")), cid: clubId });
  revalidatePath(page(clubId));
  redirect(`${page(clubId)}?${error ? "error=" + encodeURIComponent("You need to manage both teams to link them.") : "linked=1"}#record`);
}
