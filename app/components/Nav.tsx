import Link from "next/link";
import { supabaseServer } from "@/lib/supabase";
import { signOut } from "@/app/login/actions";
import Logo from "./Logo";
import AutoCloseMenu from "./AutoCloseMenu";

type MyLeague = { id: number; name: string; slug: string | null; logo_url: string | null; primary_color: string | null };
type MyTeam = { id: number; name: string; leagues: { id: number; name: string; slug: string | null; primary_color: string | null } | null };

export default async function Nav() {
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  let name: string | null = null;
  let admin = false;
  let pending = 0;
  let unread = 0;
  let leagues: MyLeague[] = [];
  let myTeams: MyTeam[] = [];
  if (user) {
    const [{ data }, { data: isAdmin }, { count }, { count: msgs }] = await Promise.all([
      supabase.from("profiles").select("display_name").eq("id", user.id).maybeSingle(),
      supabase.rpc("is_site_admin"),
      supabase.from("team_requests").select("id", { count: "exact", head: true }).eq("status", "pending").neq("user_id", user.id),
      supabase.from("direct_messages").select("id", { count: "exact", head: true }).eq("recipient_id", user.id).is("read_at", null),
    ]);
    name = data?.display_name ?? null; admin = !!isAdmin; pending = count ?? 0; unread = msgs ?? 0;
    // Every league this person is in (or runs), shown as logos in the bar
    const { data: member } = await supabase.from("league_members").select("league_id").eq("user_id", user.id);
    const ids = (member ?? []).map((m) => m.league_id as number);
    const { data: ls } = await supabase.from("leagues").select("id, name, slug, logo_url, primary_color")
      .or(`commissioner_id.eq.${user.id}${ids.length ? `,id.in.(${ids.join(",")})` : ""}`).order("name");
    leagues = (ls ?? []) as MyLeague[];
    // Every team this person plays for or manages, for the side panel in the account menu
    const [{ data: spots }, { data: runs }] = await Promise.all([
      supabase.from("roster_players").select("team_id").eq("profile_id", user.id).not("team_id", "is", null),
      supabase.from("team_managers").select("team_id").eq("user_id", user.id),
    ]);
    const teamIds = [...new Set([...(spots ?? []), ...(runs ?? [])].map((r) => r.team_id as number))];
    if (teamIds.length) {
      const { data: ts } = await supabase.from("league_teams").select("id, name, leagues(id, name, slug, primary_color)").in("id", teamIds).is("retired_at", null);
      myTeams = ((ts ?? []) as unknown as MyTeam[]).sort((a, b) => a.name.localeCompare(b.name) || (a.leagues?.name ?? "").localeCompare(b.leagues?.name ?? ""));
    }
  }
  const initials = (name ?? "?").replace(/"[^"]*"/g, " ").trim().split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
  const item = "flex items-center justify-between rounded-lg px-3 py-2 text-white/85 hover:bg-white/10 hover:text-white";
  return (
    <header className="fixed inset-x-0 top-0 z-40 bg-night/70 backdrop-blur-md border-b border-white/10">
      <div className="max-w-6xl mx-auto px-5 h-[72px] flex items-center justify-between">
        <Link href="/" aria-label="Lacrosse HQ home" className="shrink-0"><Logo /></Link>
        {leagues.length > 0 && (
          <nav aria-label="Your leagues" className="mx-2 sm:mx-4 flex min-w-0 flex-1 items-center gap-1 overflow-x-auto [scrollbar-width:none]">
            {leagues.map((l) => (
              <Link key={l.id} href={`/${l.slug ?? l.id}`} title={l.name}
                className="group flex w-16 shrink-0 flex-col items-center gap-0.5 rounded-xl px-1 py-1 hover:bg-white/10">
                {l.logo_url
                  // eslint-disable-next-line @next/next/no-img-element
                  ? <img src={l.logo_url} alt="" className="size-9 rounded-full bg-white/10 object-contain ring-1 ring-white/20 group-hover:ring-gold" />
                  : <span className="grid size-9 place-items-center rounded-full text-xs font-black text-white ring-1 ring-white/20 group-hover:ring-gold" style={{ background: l.primary_color || "#1f4fbf" }}>
                      {l.name.split(/\s+/).map((w) => w[0]).join("").slice(0, 3).toUpperCase()}</span>}
                <span className="w-full truncate text-center text-[10px] font-bold leading-tight text-white/80 group-hover:text-white">{l.name}</span>
              </Link>
            ))}
          </nav>
        )}
        <nav className="flex shrink-0 items-center gap-1 sm:gap-6 text-sm font-semibold text-white/85">
          <Link href="/#find" className="hidden md:inline hover:text-white">Find a league</Link>
          <Link href="/?kind=tournament#find" className="hidden md:inline hover:text-white">Tournaments</Link>
          <Link href={user ? "/live" : "/live?view=all"} className="hidden md:inline-flex items-center gap-2 hover:text-white"><span className="size-2 rounded-full bg-cardinal animate-pulse" aria-hidden="true" />Live</Link>
          <Link href="/about" className="hidden md:inline hover:text-white">About</Link>
          {user ? (
            <details className="relative">
              <AutoCloseMenu />
              <summary aria-label={`Account menu${pending + unread ? `, ${pending + unread} new ${pending + unread === 1 ? "notification" : "notifications"}` : ""}`}
                className="list-none cursor-pointer flex items-center gap-2 rounded-full bg-white/10 py-1 pl-1 pr-3 hover:bg-white/20 [&::-webkit-details-marker]:hidden">
                <span className="relative grid place-items-center size-8 rounded-full bg-gold text-white text-xs font-black">{initials}
                  {pending + unread > 0 && <span className="absolute -top-1 -right-1 grid place-items-center min-w-5 h-5 rounded-full bg-cardinal px-1 text-[11px] font-black text-white ring-2 ring-night">{pending + unread}</span>}
                </span>
                <span className="hidden sm:inline max-w-32 truncate">{name ?? "Your account"}</span>
                <span aria-hidden="true" className="text-white/50">▾</span>
              </summary>
              <div className="absolute right-0 mt-2 flex flex-col items-end gap-2 md:flex-row-reverse md:items-start">
              <div className="w-60 rounded-2xl bg-ink/95 backdrop-blur border border-white/10 shadow-2xl p-1.5 text-left text-sm">
                <Link href={name ? `/players/${user.id}` : "/profile"} className="block rounded-lg px-3 py-2.5 hover:bg-white/10">
                  <span className="block font-bold text-white">{name ?? "Finish your profile"}</span>
                  <span className="block text-xs font-normal text-white/50">{name ? "View profile and stats" : "Needed to join a league"}</span>
                </Link>
                <div className="my-1 border-t border-white/10" />
                <Link href="/notifications" className={item}>Notifications{pending + unread > 0 && <span className="rounded-full bg-cardinal px-2 text-xs font-black text-white">{pending + unread}</span>}</Link>
                <Link href="/messages" className={item}>Messages{unread > 0 && <span className="rounded-full bg-cardinal px-2 text-xs font-black text-white">{unread}</span>}</Link>
                <div className="my-1 border-t border-white/10" />
                <Link href="/schedule" className={item}>My schedule</Link>
                <Link href="/book" className={item}>Keep the game sheet</Link>
                <Link href="/live" className={item}>Live games<span className="size-2 rounded-full bg-cardinal" aria-hidden="true" /></Link>
                {admin && <Link href="/admin" className={item}>Admin</Link>}
                <div className="my-1 border-t border-white/10" />
                <form action={signOut}><button className={`${item} w-full text-left`}>Sign out</button></form>
              </div>
              {myTeams.length > 0 && (
                <div className="w-60 max-h-[70vh] overflow-y-auto rounded-2xl bg-ink/95 backdrop-blur border border-white/10 shadow-2xl p-1.5 text-left text-sm">
                  <p className="px-3 pt-2 pb-1 text-[11px] font-black uppercase tracking-[.2em] text-gold">My teams</p>
                  {myTeams.map((t) => t.leagues && (
                    <Link key={t.id} href={`/${t.leagues.slug ?? t.leagues.id}?tab=teams&team=${t.id}#team`} className="flex items-center gap-3 rounded-lg px-3 py-2 hover:bg-white/10">
                      <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full ring-1 ring-white/50" style={{ background: t.leagues.primary_color ?? "#1f4fbf" }} />
                      <span className="min-w-0">
                        <span className="block truncate font-bold text-white">{t.name}</span>
                        <span className="block truncate text-xs text-white/50">{t.leagues.name}</span>
                      </span>
                    </Link>
                  ))}
                </div>
              )}
              </div>
            </details>
          ) : (
            <>
              <Link href="/login" className="px-3 py-2 hover:text-white">Sign in</Link>
              <Link href="/login?mode=signup" className="rounded-full bg-gold text-white px-4 py-2 font-bold hover:brightness-110">Create profile</Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
