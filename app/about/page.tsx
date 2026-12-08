import type { Metadata } from "next";
import Link from "next/link";
import { Crest } from "../components/Logo";
import StadiumLights from "../components/StadiumLights";

export const metadata: Metadata = {
  title: "About Lacrosse HQ",
  description: "Lacrosse HQ is where men's box and field lacrosse players find a league, join a team and keep their stats for good.",
};

const steps = [
  ["Find your league", "Put in your zip code and slide the distance out as far as you're willing to drive. You'll see every Lacrosse HQ league near you, box or field, what night they play and how to get on a team."],
  ["Join with one profile", "Make your profile once: name, number, position, which hand you shoot. Pick your team, your manager approves you, and you're on the roster."],
  ["Your stats, saved for good", "Every goal, assist and ground ball goes on your record and stays there. Switch teams, switch leagues, sit out a season. Your career line is waiting when you come back."],
];

const book = [
  ["Kept live, one tap at a time", "Managers keep the game sheet on their phone: tap Goal, tap the scorer, tap the assist. The score and the period show up for everyone following along."],
  ["The home sheet is the official sheet", "Both teams can keep score. The home team's sheet counts, and the away sheet only counts if the home team didn't keep one."],
  ["Numbers you can trust", "Nobody pads their own point total. Stats only count when they come from the game sheet, so when a guy says he scored 40 goals, you can look it up."],
];

export default function About() {
  return (
    <div className="bg-night text-white">
      <section className="relative overflow-hidden grain">
        <div className="absolute inset-0 bg-[radial-gradient(80%_60%_at_50%_0%,#1f4fbf_0%,#0b1f4d_45%,#050c22_85%)]" aria-hidden="true" />
        <StadiumLights />
        <div className="relative max-w-6xl mx-auto px-5 pt-36 pb-24 grid gap-12 lg:grid-cols-[1.4fr_1fr] items-center">
          <div>
            <p className="font-bold uppercase tracking-[.2em] text-gold text-sm">About Lacrosse HQ</p>
            <h1 className="mt-4 font-display font-black italic text-6xl sm:text-8xl leading-[.88]">Built for the guys who never miss game day</h1>
            <p className="mt-6 text-xl text-white/70 max-w-xl leading-relaxed">Lacrosse HQ is the home for men&apos;s box and field lacrosse. Come here to find a league, join a team, and keep every goal you&apos;ve ever scored on your record.</p>
          </div>
          <Crest height={320} className="hidden lg:block w-auto h-[320px] justify-self-center drop-shadow-[0_20px_60px_rgba(232,36,60,.35)]" />
        </div>
      </section>

      <section className="border-t hairline">
        <div className="max-w-6xl mx-auto px-5 py-24 grid gap-10 lg:grid-cols-[1fr_1.2fr]">
          <h2 className="font-display font-black italic text-5xl sm:text-6xl leading-[.9]">Why we built it</h2>
          <div className="space-y-5 text-lg text-white/70 leading-relaxed">
            <p>Most men&apos;s leagues run on a group chat, a clipboard and one guy who keeps the stats in his head. Scores get lost, the stat sheet lives in somebody&apos;s gear bag, and by next spring nobody remembers who led the league in points.</p>
            <p>We wanted one place where a league actually lives. Where you can look up a league before you sign up, follow a game when you can&apos;t make it, and pull up your numbers from three seasons ago in two taps.</p>
          </div>
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-5 pb-24">
        <h2 className="font-display font-black italic text-5xl sm:text-7xl leading-[.9] max-w-3xl">How it works</h2>
        <ol className="mt-14 grid gap-12 md:grid-cols-3">
          {steps.map(([t, b], i) => (
            <li key={t}>
              <span className="font-display font-black text-8xl leading-none gold-metal">{i + 1}</span>
              <h3 className="mt-4 font-display font-extrabold text-3xl">{t}</h3>
              <p className="mt-3 text-white/60 leading-relaxed">{b}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="relative overflow-hidden border-y hairline bg-[radial-gradient(70%_80%_at_0%_50%,rgba(232,36,60,.22),transparent)]">
        <div className="max-w-6xl mx-auto px-5 py-24">
          <h2 className="font-display font-black italic text-5xl sm:text-7xl leading-[.9] max-w-3xl">The sheet is the sheet</h2>
          <p className="mt-6 text-lg text-white/65 max-w-2xl leading-relaxed">Every game on Lacrosse HQ is scored on a real game sheet, so the stats on your profile are the stats that happened.</p>
          <div className="mt-12 grid gap-5 md:grid-cols-3">
            {book.map(([t, b]) => (
              <div key={t} className="glass rounded-[28px] border border-white/10 p-7">
                <h3 className="font-display font-extrabold text-2xl">{t}</h3>
                <p className="mt-3 text-white/60 leading-relaxed">{b}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-5 py-24 grid gap-10 md:grid-cols-2">
        <div>
          <h2 className="font-display font-black italic text-4xl sm:text-5xl leading-[.9]">For players</h2>
          <ul className="mt-6 space-y-3 text-white/70 text-lg">
            <li>Find leagues and tournaments near you</li>
            <li>One profile for every league you play in</li>
            <li>Season and career stats that never get wiped</li>
            <li>Your schedule and live scores on your phone</li>
          </ul>
        </div>
        <div>
          <h2 className="font-display font-black italic text-4xl sm:text-5xl leading-[.9]">For commissioners</h2>
          <ul className="mt-6 space-y-3 text-white/70 text-lg">
            <li>Your own league page in your colors</li>
            <li>Build a full season schedule in a few minutes</li>
            <li>Managers keep the game sheet, stats update themselves</li>
            <li>Players near you can find you and sign up</li>
          </ul>
        </div>
      </section>

      <section className="border-t hairline">
        <div className="max-w-4xl mx-auto px-5 py-28 text-center">
          <h2 className="font-display font-black italic text-5xl sm:text-7xl leading-[.9]">Every goal counts. Now they all get counted.</h2>
          <div className="mt-10 flex flex-wrap justify-center gap-4">
            <Link href="/#find" className="rounded-full bg-gold text-white font-bold text-lg px-8 py-4 hover:brightness-110 transition-colors">Find a league</Link>
            <Link href="/login?mode=signup" className="rounded-full bg-white/10 font-bold text-lg px-8 py-4 hover:bg-white/20 transition-colors">Create your profile</Link>
          </div>
          <p className="mt-8 text-white/60">Run a league? <Link href="/leagues/new" className="font-semibold text-white underline underline-offset-4 hover:text-gold">Bring it to Lacrosse HQ</Link>.</p>
        </div>
      </section>
    </div>
  );
}
