import type { SupabaseClient } from "@supabase/supabase-js";

export type Convo = { other: string; name: string; last: string; at: string; fromMe: boolean; unread: number };

/** Everyone this person has messaged with, newest conversation first. */
export async function conversations(supabase: SupabaseClient, me: string): Promise<Convo[]> {
  const { data } = await supabase.from("direct_messages").select("sender_id, recipient_id, body, created_at, read_at")
    .or(`sender_id.eq.${me},recipient_id.eq.${me}`).order("created_at", { ascending: false }).limit(500);
  const map = new Map<string, Convo>();
  for (const m of data ?? []) {
    const other = m.sender_id === me ? m.recipient_id : m.sender_id;
    const c = map.get(other) ?? { other, name: "", last: m.body, at: m.created_at, fromMe: m.sender_id === me, unread: 0 };
    if (m.recipient_id === me && !m.read_at) c.unread++;
    map.set(other, c);
  }
  const ids = [...map.keys()];
  if (ids.length) {
    const { data: ps } = await supabase.from("profiles").select("id, display_name").in("id", ids);
    for (const p of ps ?? []) map.get(p.id)!.name = p.display_name;
  }
  return [...map.values()].map((c) => ({ ...c, name: c.name || "Player" }));
}

export const when = (iso: string) => {
  const d = new Date(iso), now = new Date();
  const sameDay = d.toLocaleDateString("en-US", { timeZone: "America/New_York" }) === now.toLocaleDateString("en-US", { timeZone: "America/New_York" });
  return sameDay
    ? d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "America/New_York" })
    : d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "America/New_York" });
};
