"use client";
import { useState } from "react";
import Link from "next/link";
import GameSheetPad, { type PadPlayer } from "@/app/components/GameSheetPad";
import BoxScore, { LineScore } from "@/app/components/BoxScore";
import { describe, periodName, regulation, scoreOf, type Event } from "@/lib/lax";

const STEPS = [
  "Pick the team that made the play: the away team or the home team.",
  "Tap what happened: Goal, Shot saved, Ground ball, Faceoff win and so on.",
  "Tap the player. On a goal, tap who assisted (or Unassisted), then the goalie who got scored on.",
  "When the period ends, tap Start 2nd period.",
  "Made a mistake? Tap Remove next to it in the play by play.",
];

/** A pretend game that runs the real game sheet pad. Everything lives on this screen and is gone when you leave. */
export default function PracticeBook({ home, away }: { home: { name: string; players: PadPlayer[] }; away: { name: string; players: PadPlayer[] } }) {
  const [events, setEvents] = useState<Event[]>([]);
  const [period, setPeriod] = useState(1);
  const score = scoreOf(events);
  const reg = regulation("box");
  const names = new Map([...home.players, ...away.players].map((p) => [p.id, p.name]));
  const nm = (id: number | null) => (id ? names.get(id) ?? "Unknown" : "Unknown");
  const lastGoalie = (s: "home" | "away") => [...events].reverse().find((e) => (e.kind === "goal" || e.kind === "save") && e.team_side !== s && e.other_id)?.other_id ?? undefined;

  return (
    <>
      <div className="mt-5 rounded-2xl border-2 border-dashed border-gold bg-gold/10 px-5 py-4">
        <p className="font-display font-extrabold text-xl text-gold">Practice game</p>
        <p className="mt-1 text-white/75">A pretend box game so you can learn the game sheet before game day. Nothing here is saved, nobody can see it, and it never touches anyone&apos;s stats.</p>
        <details className="mt-3">
          <summary className="cursor-pointer font-bold underline underline-offset-4">How to keep the game sheet</summary>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-white/75">{STEPS.map((s) => <li key={s}>{s}</li>)}</ol>
        </details>
      </div>

      <div className="mt-6"><LineScore events={events} away={away.name} home={home.name} format="box" current={period} /></div>

      <div className="mt-8">
        <GameSheetPad gameId={0} side="home" path="/book/practice" period={period} format="box" score={score}
          goalies={{ home: lastGoalie("home"), away: lastGoalie("away") }}
          away={{ id: 0, name: away.name, color: "#d7263d", players: away.players }}
          home={{ id: 0, name: home.name, color: "#1f4fbf", players: home.players }}
          onPractice={(e) => setEvents((list) => [...list, {
            id: (list.at(-1)?.id ?? 0) + 1, game_id: 0, book_side: "home", period: e.period, team_side: e.teamSide, kind: e.kind,
            player_id: e.playerId, assist_id: e.kind === "goal" ? e.assistId ?? null : null,
            other_id: ["goal", "save", "faceoff"].includes(e.kind) ? e.otherId ?? null : null,
            minutes: e.kind === "penalty" ? e.minutes ?? 0 : null, note: e.kind === "penalty" ? e.note ?? null : null,
          }])} />
        <div className="mt-5 grid grid-cols-2 gap-2">
          {period > 1 && <button type="button" onClick={() => setPeriod(period - 1)} className="rounded-xl bg-white/10 px-4 py-3 font-bold hover:bg-white/20">Back to {periodName(period - 1, "box", true)}</button>}
          {(period < reg || score.home === score.away) && <button type="button" onClick={() => setPeriod(period + 1)} className={`rounded-xl bg-white text-night px-4 py-3 font-bold hover:bg-gold hover:text-white ${period > 1 ? "" : "col-span-2"}`}>Start {periodName(period + 1, "box")}</button>}
        </div>
      </div>

      <h2 className="mt-12 font-display font-extrabold text-3xl">Box score</h2>
      <div className="mt-4"><BoxScore events={events} teams={[{ name: away.name, side: "away", players: away.players }, { name: home.name, side: "home", players: home.players }]} /></div>

      <h2 className="mt-12 font-display font-extrabold text-3xl">Play by play</h2>
      {events.length ? (
        <ol className="mt-4 divide-y divide-white/10 rounded-2xl border border-white/10">
          {[...events].reverse().map((e) => (
            <li key={e.id} className="flex items-center gap-3 px-4 py-3">
              <span className="w-10 shrink-0 text-xs font-bold text-white/50">{periodName(e.period, "box", true)}</span>
              <p className={`flex-1 ${e.kind === "goal" ? "font-bold" : ""}`}>{describe(e, nm)}</p>
              <button type="button" onClick={() => setEvents((l) => l.filter((x) => x.id !== e.id))} className="rounded-lg bg-white/10 px-3 py-1.5 text-sm font-bold hover:bg-white/20">Remove</button>
            </li>
          ))}
        </ol>
      ) : <p className="mt-4 text-white/55">Nothing yet. Start with the opening faceoff.</p>}

      <div className="mt-6 flex flex-wrap gap-3">
        {events.length > 0 && <button type="button" onClick={() => { setEvents([]); setPeriod(1); }} className="rounded-xl bg-white/10 px-4 py-2.5 text-sm font-bold hover:bg-white/20">Start over</button>}
      </div>
      <div className="mt-10 border-t border-white/10 pt-6">
        <Link href="/book" className="inline-block rounded-xl bg-gold px-5 py-3 font-bold text-white hover:brightness-110">I&apos;m ready, back to my games</Link>
      </div>
    </>
  );
}
