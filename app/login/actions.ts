"use server";
import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabase";
import { fullName, namesFrom } from "@/lib/names";

const back = (mode: string, next: string, key: "error" | "message", text: string) =>
  `/login?mode=${mode}&${key}=${encodeURIComponent(text)}&next=${encodeURIComponent(next)}`;

export async function signIn(formData: FormData) {
  const next = String(formData.get("next") || "/");
  const supabase = await supabaseServer();
  // Test accounts sign in with just a username ("1", "2"); those map to <name>@demo.lacrossehq.app
  const raw = String(formData.get("email") || "").trim();
  const email = raw.includes("@") ? raw : `${raw.toLowerCase()}@demo.lacrossehq.app`;
  const { error } = await supabase.auth.signInWithPassword({ email, password: String(formData.get("password")) });
  if (error) redirect(back("signin", next, "error", error.message));
  redirect(next);
}

export async function signUp(formData: FormData) {
  const next = String(formData.get("next") || "/");
  const supabase = await supabaseServer();
  const names = namesFrom(formData);
  if (!names.first_name || !names.last_name) redirect(back("signup", next, "error", "Type your first and last name."));
  // Names ride along with the account, so the profile is filled in even when the email has to be confirmed first
  const { data, error } = await supabase.auth.signUp({
    email: String(formData.get("email")), password: String(formData.get("password")),
    options: { data: names },
  });
  if (error) redirect(back("signup", next, "error", error.message));
  if (data.session && data.user) {
    await supabase.from("profiles").upsert({ id: data.user.id, ...names, display_name: fullName(names.first_name, names.nickname, names.last_name) });
  }
  if (!data.session) redirect(back("signin", next, "message", "Check your email to confirm your account, then sign in to finish your profile."));
  redirect(`/profile?next=${encodeURIComponent(next)}`);
}

export async function signOut() {
  const supabase = await supabaseServer();
  await supabase.auth.signOut();
  redirect("/");
}
