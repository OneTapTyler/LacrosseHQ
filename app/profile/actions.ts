"use server";
import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabase";
import { fullName, namesFrom } from "@/lib/names";

export async function saveProfile(formData: FormData) {
  const next = String(formData.get("next") || "");
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const val = (k: string) => String(formData.get(k) || "").trim() || null;
  const names = namesFrom(formData);
  if (!names.first_name || !names.last_name) redirect(`/profile?error=${encodeURIComponent("Type your first and last name.")}&next=${encodeURIComponent(next)}`);
  const { error } = await supabase.from("profiles").upsert({
    id: user.id, ...names, display_name: fullName(names.first_name, names.nickname, names.last_name), position: val("position"),
    shoots: ["L", "R"].includes(String(val("shoots"))) ? val("shoots") : null, hometown: val("hometown"), jersey_number: val("jersey_number"),
  });
  if (error) redirect(`/profile?error=${encodeURIComponent(error.message)}&next=${encodeURIComponent(next)}`);
  redirect(next || `/players/${user.id}`);
}
