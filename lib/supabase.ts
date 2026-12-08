import { cookies } from "next/headers";
import { createClient } from "@/utils/supabase/server";

export async function supabaseServer() {
  return createClient(await cookies());
}

export async function currentUser() {
  const supabase = await supabaseServer();
  const { data } = await supabase.auth.getUser();
  return data.user;
}
