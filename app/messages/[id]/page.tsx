import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabase";
import { when } from "@/lib/inbox";
import AutoRefresh from "@/app/components/AutoRefresh";
import { sendMessage } from "../actions";

export const metadata: Metadata = { title: "Messages | Lacrosse HQ" };
type P = Promise<{ id: string }>;
type SP = Promise<{ error?: string }>;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function Thread({ params, searchParams }: { params: P; searchParams: SP }) {
  const [{ id }, { error }] = await Promise.all([params, searchParams]);
  if (!UUID.test(id)) notFound();
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(`/messages/${id}`)}`);
  if (user.id === id) redirect("/messages");
  const [{ data: other }, { data: me }] = await Promise.all([
    supabase.from("profiles").select("id, display_name, jersey_number, position").eq("id", id).maybeSingle(),
    supabase.from("profiles").select("id").eq("id", user.id).maybeSingle(),
  ]);
  if (!other) notFound();
  await supabase.rpc("mark_messages_read", { other: id });
  const { data: rows } = await supabase.from("direct_messages").select("id, sender_id, body, created_at")
    .or(`and(sender_id.eq.${user.id},recipient_id.eq.${id}),and(sender_id.eq.${id},recipient_id.eq.${user.id})`)
    .order("created_at", { ascending: true }).limit(300);
  const msgs = rows ?? [];

  return (
    <>
      <AutoRefresh seconds={10} />
      <div className="flex items-center justify-between gap-4">
        <div>
          <Link href="/messages" className="text-sm font-semibold text-white/60 hover:text-white">‹ All messages</Link>
          <h1 className="mt-2 font-display font-black italic text-4xl sm:text-5xl leading-none">{other.display_name}</h1>
          <p className="mt-1 text-white/55">{[other.jersey_number && `#${other.jersey_number}`, other.position].filter(Boolean).join(" · ")}</p>
        </div>
        <Link href={`/players/${other.id}`} className="shrink-0 rounded-full border border-white/25 px-4 py-2 text-sm font-bold hover:border-gold">Player page</Link>
      </div>

      <ol className="mt-8 space-y-2" aria-label="Messages">
        {msgs.length === 0 && <li className="text-white/55">No messages yet. Say what&apos;s up.</li>}
        {msgs.map((m, i) => {
          const mine = m.sender_id === user.id;
          return (
            <li key={m.id} id={i === msgs.length - 1 ? "latest" : undefined} className={`flex scroll-mt-32 ${mine ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[80%] rounded-2xl px-4 py-2.5 ${mine ? "bg-royal rounded-br-md" : "bg-white/10 rounded-bl-md"}`}>
                <p className="whitespace-pre-wrap break-words">{m.body}</p>
                <p className={`mt-1 text-[11px] ${mine ? "text-white/60" : "text-white/45"}`}>{when(m.created_at)}</p>
              </div>
            </li>
          );
        })}
      </ol>

      {error && <p role="alert" className="mt-6 rounded-2xl bg-cardinal/20 border border-cardinal px-5 py-3 font-semibold">{error}</p>}
      {me ? (
        <form action={sendMessage} className="sticky bottom-3 mt-6 flex items-end gap-2 rounded-3xl border border-white/15 bg-night/95 p-2 backdrop-blur">
          <input type="hidden" name="to" value={other.id} />
          <label className="flex-1"><span className="sr-only">Message {other.display_name}</span>
            <textarea name="body" required maxLength={2000} rows={2} placeholder={`Message ${other.display_name}`}
              className="w-full resize-none rounded-2xl bg-white/5 px-4 py-3 outline-none placeholder:text-white/40 focus:bg-white/10" /></label>
          <button className="rounded-2xl bg-gold px-5 py-3.5 font-bold text-white hover:brightness-110">Send</button>
        </form>
      ) : (
        <p className="mt-6 rounded-2xl border border-white/15 p-5 text-white/70">Finish your <Link href={`/profile?next=${encodeURIComponent(`/messages/${id}`)}`} className="font-bold text-gold underline">player profile</Link> first, then you can send messages.</p>
      )}
    </>
  );
}

export default function ThreadPage({ params, searchParams }: { params: P; searchParams: SP }) {
  return (
    <div className="bg-night text-white min-h-screen">
      <div className="max-w-3xl mx-auto px-5 pt-32 pb-24">
        <Suspense fallback={<div className="h-64 rounded-3xl bg-white/5" />}><Thread params={params} searchParams={searchParams} /></Suspense>
      </div>
    </div>
  );
}
