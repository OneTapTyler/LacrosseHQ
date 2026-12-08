import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabase";
import { conversations, when } from "@/lib/inbox";
import JoinRequests from "@/app/components/JoinRequests";

export const metadata: Metadata = { title: "Notifications | Lacrosse HQ" };
type SP = Promise<{ tab?: string }>;

async function Notifications({ searchParams }: { searchParams: SP }) {
  const { tab } = await searchParams;
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/notifications");
  const [{ count: pending }, convos] = await Promise.all([
    supabase.from("team_requests").select("id", { count: "exact", head: true }).eq("status", "pending").neq("user_id", user.id),
    conversations(supabase, user.id),
  ]);
  const unread = convos.filter((c) => c.unread);
  const unreadCount = unread.reduce((n, c) => n + c.unread, 0);
  // Open on whichever tab has something new, join requests first
  const active = tab === "messages" || tab === "requests" ? tab : pending ? "requests" : unreadCount ? "messages" : "requests";
  const tabs: [string, string, number][] = [["requests", "Join requests", pending ?? 0], ["messages", "Messages", unreadCount]];

  return (
    <>
      <nav aria-label="Notification types" className="mt-8 flex gap-2 border-b border-white/10">
        {tabs.map(([k, label, n]) => (
          <Link key={k} href={`/notifications?tab=${k}`} aria-current={active === k ? "page" : undefined}
            className={`-mb-px flex items-center gap-2 border-b-[3px] px-4 py-3 font-bold ${active === k ? "border-gold text-white" : "border-transparent text-white/55 hover:text-white"}`}>
            {label}{n > 0 && <span className="grid min-w-5 h-5 place-items-center rounded-full bg-cardinal px-1.5 text-[11px] font-black">{n}</span>}
          </Link>
        ))}
      </nav>

      {active === "requests" ? <JoinRequests /> : (
        <section aria-labelledby="new-msg-h">
          <div className="mt-8 flex items-baseline justify-between gap-3">
            <h2 id="new-msg-h" className="font-display font-extrabold text-3xl">New messages</h2>
            <Link href="/messages" className="font-semibold text-white/70 underline underline-offset-4 hover:text-white">All messages</Link>
          </div>
          {unread.length ? (
            <ul className="mt-4 space-y-2">
              {unread.map((c) => (
                <li key={c.other}>
                  <Link href={`/messages/${c.other}#latest`} className="flex items-center gap-4 rounded-2xl glass border border-white/15 px-5 py-4 hover:border-gold">
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-3"><span className="truncate font-black">{c.name}</span><span className="shrink-0 text-xs text-white/45">{when(c.at)}</span></span>
                      <span className="block truncate text-sm text-white/75">{c.last}</span>
                    </span>
                    <span className="grid min-w-6 h-6 place-items-center rounded-full bg-cardinal px-1.5 text-xs font-black">{c.unread}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : <p className="mt-4 text-white/60">You&apos;re all caught up.</p>}
        </section>
      )}
    </>
  );
}

export default function NotificationsPage({ searchParams }: { searchParams: SP }) {
  return (
    <div className="bg-night text-white min-h-screen">
      <div className="max-w-4xl mx-auto px-5 pt-32 pb-24">
        <h1 className="font-display font-black italic text-5xl sm:text-6xl leading-none">Notifications</h1>
        <Suspense fallback={<div className="mt-8 h-64 rounded-3xl bg-white/5" />}><Notifications searchParams={searchParams} /></Suspense>
      </div>
    </div>
  );
}
