import Link from "next/link";
import { liveGames, myLeagueIds } from "@/lib/live";
import LiveGameCard from "./LiveGameCard";
import AutoRefresh from "./AutoRefresh";

/**
 * Homepage live games.
 * Signed out: every live game on Lacrosse HQ.
 * Signed in: only games in the player's own leagues, falling back to every live game when none of theirs is playing.
 */
export default async function LiveGames() {
  const { user, ids } = await myLeagueIds();
  const mine = user ? await liveGames(ids ?? []) : [];
  const showingMine = mine.length > 0;
  const games = showingMine ? mine : await liveGames();

  const title = showingMine ? "Your games, live" : "Live now";
  const sub = showingMine
    ? "Games happening right now in your leagues."
    : user ? "None of your leagues are playing right now. Here's everything live on Lacrosse HQ." : "Every game being played right now across Lacrosse HQ leagues.";

  return (
    <section id="live" className="border-t hairline scroll-mt-24">
      <AutoRefresh />
      <div className="max-w-6xl mx-auto px-5 py-16">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="flex items-center gap-3 font-display font-black italic text-4xl sm:text-5xl leading-none">
              <span className="size-3 rounded-full bg-cardinal animate-pulse" aria-hidden="true" />{title}
            </h2>
            <p className="mt-2 text-white/60">{sub}</p>
          </div>
          <div className="flex gap-4 text-sm font-semibold">
            {user && <Link href="/live" className="underline underline-offset-4 hover:text-gold">My live games</Link>}
            <Link href="/live?view=all" className="underline underline-offset-4 hover:text-gold">See all live games</Link>
          </div>
        </div>
        {games.length ? (
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{games.slice(0, 6).map((g) => <LiveGameCard key={g.id} g={g} />)}</div>
        ) : (
          <p className="mt-8 rounded-3xl border border-dashed border-white/20 p-8 text-center text-white/60">No games are being played right now. Check back on game night.</p>
        )}
        {games.length > 6 && <p className="mt-6 text-center"><Link href={showingMine ? "/live" : "/live?view=all"} className="font-bold underline underline-offset-4 hover:text-gold">See all {games.length} live games</Link></p>}
      </div>
    </section>
  );
}
