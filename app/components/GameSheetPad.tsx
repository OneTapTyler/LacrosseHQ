"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { recordEvent, addTestPlayer, type EventInput } from "@/app/book/actions";
import { periodName, type Format, type Kind } from "@/lib/lax";

export type PadPlayer = { id: number; name: string; number: string | null; position: string | null };
export type PadTeam = { id: number; name: string; color: string; players: PadPlayer[] };
type Side = "home" | "away";

export type PadProps = {
  gameId: number; side: Side; path: string; period: number; format: Format;
  away: PadTeam; home: PadTeam; score: { home: number; away: number };
  /** Last goalie seen in net for each team, so it's picked for you. */
  goalies: Partial<Record<Side, number>>;
  /** Practice mode: plays go here instead of the database. */
  onPractice?: (e: Omit<EventInput, "path">) => void;
};

const ACTIONS: [Kind, string, string][] = [
  ["goal", "Goal", "bg-cardinal text-white hover:brightness-110"],
  ["save", "Shot saved", "bg-royal hover:brightness-110"],
  ["shot", "Missed shot", "bg-royal hover:brightness-110"],
  ["ground_ball", "Ground ball", "bg-white/10 hover:bg-white/20"],
  ["faceoff", "Faceoff win", "bg-white/10 hover:bg-white/20"],
  ["caused_turnover", "Caused TO", "bg-white/10 hover:bg-white/20"],
  ["turnover", "Turnover", "bg-white/10 hover:bg-white/20"],
  ["penalty", "Penalty", "bg-gold text-white hover:brightness-110"],
];
const INFRACTIONS = ["Slashing", "Cross-check", "Holding", "Tripping", "Pushing", "Interference", "Unsportsmanlike", "Illegal body check", "Offsides", "Delay of game"];
const MINUTES = [1, 2, 3, 5];

type Step = "player" | "assist" | "goalie" | "loser" | "penalty";
type Draft = { kind: Kind; step: Step; player: number | null; assist: number | null; other: number | null; minutes: number; note: string | null };

const byNumber = (a: PadPlayer, b: PadPlayer) => (Number(a.number) || 999) - (Number(b.number) || 999) || a.name.localeCompare(b.name);
const shortName = (s: string) => (s.length > 16 ? s.split(" ").map((w, i) => (i === 0 ? w : w[0] + ".")).join(" ") : s);

function PlayerGrid({ players, onPick, picked, extra }: { players: PadPlayer[]; onPick: (id: number | null) => void; picked?: number | null; extra?: { label: string; value: null } }) {
  return (
    <ul className="mt-3 grid grid-cols-2 gap-2 max-h-[46vh] overflow-y-auto pr-1">
      {extra && (
        <li><button type="button" onClick={() => onPick(null)} className="w-full min-h-14 rounded-xl border border-dashed border-white/40 px-3 py-2 text-left font-bold hover:bg-white/10">{extra.label}</button></li>
      )}
      {players.map((p) => (
        <li key={p.id}>
          <button type="button" onClick={() => onPick(p.id)} aria-pressed={picked === p.id}
            className={`flex w-full min-h-14 items-center gap-3 rounded-xl px-3 py-2 text-left font-bold ${picked === p.id ? "bg-white text-night" : "bg-white/10 hover:bg-white/20"}`}>
            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-black/25 font-display font-black">{p.number ?? "-"}</span>
            <span className="min-w-0"><span className="block truncate">{shortName(p.name)}</span>{p.position && <span className="block text-xs font-semibold opacity-60">{p.position}</span>}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

export default function GameSheetPad(p: PadProps) {
  const router = useRouter();
  const [team, setTeam] = useState<Side>("away");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [flash, setFlash] = useState<string | null>(null);
  const [saving, start] = useTransition();
  const us = team === "home" ? p.home : p.away;
  const them = team === "home" ? p.away : p.home;
  const themSide: Side = team === "home" ? "away" : "home";
  const goaliesFirst = (list: PadPlayer[], pick?: number) => [...list].sort((a, b) =>
    Number(b.id === pick) - Number(a.id === pick) || Number(b.position === "Goalie") - Number(a.position === "Goalie") || byNumber(a, b));
  const name = (id: number | null) => [...p.home.players, ...p.away.players].find((x) => x.id === id)?.name ?? "Unknown";

  function begin(kind: Kind) {
    setError(null);
    setDraft({ kind, step: "player", player: null, assist: null, other: kind === "goal" || kind === "save" ? p.goalies[themSide] ?? null : null, minutes: 2, note: null });
  }

  function save(d: Draft) {
    const input: Omit<EventInput, "path"> = {
      gameId: p.gameId, side: p.side, period: p.period, teamSide: team, kind: d.kind,
      playerId: d.player, assistId: d.assist, otherId: d.other, minutes: d.minutes, note: d.note,
    };
    const done = () => {
      setDraft(null);
      setFlash(d.kind === "goal" ? `Goal ${us.name}: ${name(d.player)}` : `${ACTIONS.find((a) => a[0] === d.kind)?.[1]}: ${d.player ? name(d.player) : us.name}`);
      setTimeout(() => setFlash(null), 2500);
    };
    if (p.onPractice) { p.onPractice(input); done(); return; }
    start(async () => {
      const r = await recordEvent({ ...input, path: p.path });
      if (r?.error) { setError(r.error); return; }
      done();
      router.refresh();
    });
  }

  function pickPlayer(id: number | null) {
    if (!draft) return;
    const d = { ...draft, player: id };
    if (d.kind === "goal") return setDraft({ ...d, step: "assist" });
    if (d.kind === "save") return setDraft({ ...d, step: "goalie" });
    if (d.kind === "faceoff") return setDraft({ ...d, step: "loser" });
    if (d.kind === "penalty") return setDraft({ ...d, step: "penalty" });
    save(d);
  }

  const title = draft && ({
    player: draft.kind === "save" ? `Who took the shot for ${us.name}?` : draft.kind === "faceoff" ? `Who won the faceoff for ${us.name}?` : draft.kind === "penalty" ? `Who took the penalty on ${us.name}?` : `Who for ${us.name}?`,
    assist: `Assist on ${shortName(name(draft.player))}'s goal?`,
    goalie: `Which ${them.name} goalie ${draft.kind === "goal" ? "got scored on" : "made the save"}?`,
    loser: `Who lost the faceoff for ${them.name}?`,
    penalty: `${shortName(name(draft.player))}: how long, and what for?`,
  } as Record<Step, string>)[draft.step];

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 rounded-2xl bg-white/5 border border-white/10 px-4 py-3">
        <p className="min-w-0 truncate font-display font-extrabold text-lg">{p.away.name} <span className="font-black text-3xl tabular-nums">{p.score.away}</span></p>
        <p className="text-center text-sm font-bold text-white/70">{periodName(p.period, p.format)}</p>
        <p className="min-w-0 truncate text-right font-display font-extrabold text-lg"><span className="font-black text-3xl tabular-nums">{p.score.home}</span> {p.home.name}</p>
      </div>

      <div role="radiogroup" aria-label="Which team made the play" className="grid grid-cols-2 gap-2">
        {(["away", "home"] as const).map((s) => {
          const t = s === "home" ? p.home : p.away;
          const on = team === s;
          return (
            <button key={s} type="button" role="radio" aria-checked={on} onClick={() => setTeam(s)}
              className={`min-h-16 rounded-2xl px-3 py-3 text-left font-display font-extrabold text-xl border-2 transition-colors ${on ? "text-white" : "border-white/15 text-white/60 hover:text-white"}`}
              style={on ? { background: t.color, borderColor: "#fff" } : undefined}>
              <span className="block text-[11px] font-sans font-bold uppercase tracking-widest opacity-75">{s === "home" ? "Home" : "Away"}</span>
              <span className="block truncate">{t.name}</span>
            </button>
          );
        })}
      </div>

      {flash && <p role="status" className="rounded-xl bg-green-600/25 border border-green-500 px-4 py-2.5 font-semibold">{flash}</p>}
      {error && <p role="alert" className="rounded-xl bg-cardinal/20 border border-cardinal px-4 py-3 font-semibold">{error}</p>}

      <div className="grid grid-cols-2 gap-2.5" aria-busy={saving}>
        {ACTIONS.map(([kind, label, tone]) => (
          <button key={kind} type="button" disabled={saving || !us.players.length} onClick={() => begin(kind)}
            className={`${kind === "goal" ? "col-span-2 min-h-20 text-2xl" : "min-h-16 text-lg"} rounded-2xl px-3 py-4 font-extrabold disabled:opacity-50 ${tone}`}>{label}</button>
        ))}
      </div>
      {!us.players.length && <p className="text-sm text-gold">{us.name} has no roster yet. Add players to the team, or add a test player below.</p>}

      {!p.onPractice && (
        <button type="button" disabled={saving} onClick={() => start(async () => {
          const r = await addTestPlayer(us.id, p.path);
          if (r?.error) { setError(r.error); return; }
          router.refresh();
        })} className="w-full rounded-xl border border-dashed border-white/30 px-4 py-3 font-bold text-white/80 hover:bg-white/10 disabled:opacity-50">
          + Add test player to {us.name} <span className="font-normal text-white/50">(deleted after 1 day)</span>
        </button>
      )}

      {draft && (
        <div role="dialog" aria-modal="true" aria-labelledby="pad-title" className="fixed inset-0 z-50 grid place-items-end sm:place-items-center bg-black/70 p-4">
          <div className="w-full max-w-lg rounded-3xl bg-ink border border-white/15 p-5 sm:p-6">
            <p className="text-xs font-bold uppercase tracking-widest" style={{ color: draft.step === "goalie" || draft.step === "loser" ? them.color : us.color, filter: "brightness(1.8)" }}>
              {ACTIONS.find((a) => a[0] === draft.kind)?.[1]} · {periodName(p.period, p.format, true)}
            </p>
            <h2 id="pad-title" className="mt-1 font-display font-black italic text-2xl sm:text-3xl">{title}</h2>

            {draft.step === "player" && (
              <PlayerGrid players={[...us.players].sort(byNumber)} onPick={pickPlayer}
                extra={draft.kind === "save" ? { label: "Not sure who shot", value: null } : undefined} />
            )}
            {draft.step === "assist" && (
              <PlayerGrid players={us.players.filter((x) => x.id !== draft.player).sort(byNumber)} picked={draft.assist}
                onPick={(id) => setDraft({ ...draft, assist: id, step: "goalie" })} extra={{ label: "Unassisted", value: null }} />
            )}
            {draft.step === "goalie" && (
              <>
                <PlayerGrid players={goaliesFirst(them.players, p.goalies[themSide])} picked={draft.other}
                  onPick={(id) => save({ ...draft, other: id })} extra={{ label: "Skip (no goalie tracked)", value: null }} />
                {draft.other && <button type="button" onClick={() => save(draft)} className="mt-3 w-full rounded-2xl bg-gold text-white font-extrabold text-lg px-5 py-4 hover:brightness-110">Save with {shortName(name(draft.other))} in net</button>}
              </>
            )}
            {draft.step === "loser" && (
              <PlayerGrid players={[...them.players].sort(byNumber)} onPick={(id) => save({ ...draft, other: id })} extra={{ label: "Skip", value: null }} />
            )}
            {draft.step === "penalty" && (
              <div className="mt-4 space-y-4">
                <div role="radiogroup" aria-label="Penalty minutes" className="grid grid-cols-4 gap-2">
                  {MINUTES.map((m) => (
                    <button key={m} type="button" role="radio" aria-checked={draft.minutes === m} onClick={() => setDraft({ ...draft, minutes: m })}
                      className={`rounded-xl py-3 font-extrabold ${draft.minutes === m ? "bg-gold text-white" : "bg-white/10 hover:bg-white/20"}`}>{m} min</button>
                  ))}
                </div>
                <div className="flex flex-wrap gap-2">
                  {INFRACTIONS.map((n) => (
                    <button key={n} type="button" aria-pressed={draft.note === n} onClick={() => setDraft({ ...draft, note: draft.note === n ? null : n })}
                      className={`rounded-full px-3 py-1.5 text-sm font-bold ${draft.note === n ? "bg-white text-night" : "bg-white/10 hover:bg-white/20"}`}>{n}</button>
                  ))}
                </div>
                <button type="button" disabled={saving} onClick={() => save(draft)} className="w-full rounded-2xl bg-gold text-white font-extrabold text-lg px-5 py-4 hover:brightness-110 disabled:opacity-50">
                  Save {draft.minutes}-minute penalty{draft.note ? ` (${draft.note.toLowerCase()})` : ""}
                </button>
              </div>
            )}
            <button type="button" onClick={() => setDraft(null)} className="mt-4 w-full rounded-2xl bg-white/10 px-5 py-3 font-bold">Cancel</button>
          </div>
        </div>
      )}
    </div>
  );
}
