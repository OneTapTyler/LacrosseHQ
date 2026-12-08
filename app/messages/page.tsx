import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabase";
import { conversations, when } from "@/lib/inbox";

export const metadata: Metadata = { title: "Messages | Lacrosse HQ" };
type SP = Promise<{ q?: string }>;

async function Inbox({ searchParams }: { searchParams: SP }) {
  const { q = "" } = await searchParams;
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/messages");
  const list = await conversations(supabase, user.id);
  const term = q.trim().replace(/[%_,()]/g, "");
  const { data: found } = term.length >= 2
    ? await supabase.from("profiles").select("id, display_name, jersey_number").ilike("display_name", `%${term}%`).neq("id", user.id).limit(12)
    : { data: [] };

  return (
    <>
      <form className="mt-8 flex gap-2" role="search">
        <label className="flex-1"><span className="sr-only">Find a player to message</span>
          <input name="q" defaultValue={q} placeholder="Find a player to message" className="w-full rounded-full bg-white/10 border border-white/15 px-5 py-3 font-semibold placeholder:text-white/40 outline-none focus:border-gold" /></label>
        <button className="rounded-full bg-gold px-5 py-3 font-bold text-white hover:brightness-110">Search</button>
      </form>
      {term.length >= 2 && (
        <div className="mt-3 rounded-2xl border border-white/15 p-2">
          {found?.length ? found.map((p) => (
            <Link key={p.id} href={`/messages/${p.id}`} className="flex items-center justify-between rounded-xl px-3 py-2.5 hover:bg-white/10">
              <span className="font-semibold">{p.display_name}{p.jersey_number && <span className="text-white/45"> #{p.jersey_number}</span>}</span>
              <span className="text-sm font-bold text-gold">Message</span>
            </Link>
          )) : <p className="px-3 py-2.5 text-white/60">No players with a Lacrosse HQ profile match &quot;{term}&quot;.</p>}
        </div>
      )}

      <h2 className="mt-10 font-display font-extrabold text-3xl">Conversations</h2>
      {list.length ? (
        <ul className="mt-4 divide-y divide-white/10 rounded-2xl border border-white/10 overflow-hidden">
          {list.map((c) => (
            <li key={c.other}>
              <Link href={`/messages/${c.other}#latest`} className={`flex items-center gap-4 px-5 py-4 hover:bg-white/5 ${c.unread ? "bg-white/[.04]" : ""}`}>
                <span className="grid size-11 shrink-0 place-items-center rounded-full bg-royal font-black">{c.name.replace(/"[^"]*"/, "").split(/\s+/).filter(Boolean).map((w) => w[0]).join("").slice(0, 2).toUpperCase()}</span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-3">
                    <span className={`truncate ${c.unread ? "font-black" : "font-semibold"}`}>{c.name}</span>
                    <span className="shrink-0 text-xs text-white/45">{when(c.at)}</span>
                  </span>
                  <span className={`block truncate text-sm ${c.unread ? "text-white" : "text-white/55"}`}>{c.fromMe ? "You: " : ""}{c.last}</span>
                </span>
                {c.unread > 0 && <span className="grid min-w-6 h-6 place-items-center rounded-full bg-cardinal px-1.5 text-xs font-black">{c.unread}</span>}
              </Link>
            </li>
          ))}
        </ul>
      ) : <p className="mt-4 text-white/60">No messages yet. Search for a player above, or tap Message on anyone&apos;s player page.</p>}
    </>
  );
}

export default function MessagesPage({ searchParams }: { searchParams: SP }) {
  return (
    <div className="bg-night text-white min-h-screen">
      <div className="max-w-3xl mx-auto px-5 pt-32 pb-24">
        <h1 className="font-display font-black italic text-5xl sm:text-6xl leading-none">Messages</h1>
        <Suspense fallback={<div className="mt-8 h-64 rounded-3xl bg-white/5" />}><Inbox searchParams={searchParams} /></Suspense>
      </div>
    </div>
  );
}
