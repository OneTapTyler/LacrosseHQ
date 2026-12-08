import Link from "next/link";
import { lineFor, points, periodName, regulation, type Event, type Format } from "@/lib/lax";

type Pl = { id: number; name: string; number: string | null };
type Team = { name: string; side: "home" | "away"; players: Pl[] };

/** Goals by period, like the line score on a TV broadcast. */
export function LineScore({ events, away, home, format, current }: { events: Event[]; away: string; home: string; format: Format; current: number }) {
  const last = Math.max(regulation(format), current, ...events.map((e) => e.period));
  const periods = Array.from({ length: last }, (_, i) => i + 1);
  const g = (side: "home" | "away", per?: number) => events.filter((e) => e.kind === "goal" && e.team_side === side && (per === undefined || e.period === per)).length;
  return (
    <div className="overflow-x-auto rounded-2xl border border-white/10">
      <table className="w-full text-center tabular-nums">
        <caption className="sr-only">Goals by {format === "field" ? "quarter" : "period"}</caption>
        <thead className="text-xs text-white/50"><tr>
          <th scope="col" className="px-4 py-2 text-left font-semibold">Team</th>
          {periods.map((n) => <th key={n} scope="col" className={`px-3 py-2 font-semibold ${n === current ? "text-gold" : ""}`}>{periodName(n, format, true)}</th>)}
          <th scope="col" className="px-4 py-2 font-black text-white">T</th>
        </tr></thead>
        <tbody>
          {([["away", away], ["home", home]] as const).map(([side, name]) => (
            <tr key={side} className="border-t border-white/10">
              <th scope="row" className="px-4 py-2.5 text-left font-bold truncate max-w-40">{name}</th>
              {periods.map((n) => <td key={n} className="px-3 py-2.5 text-white/80">{n <= current || g(side, n) ? g(side, n) : ""}</td>)}
              <td className="px-4 py-2.5 font-display font-black text-2xl">{g(side)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Every player's line from a sheet. Goalies get their own table under the skaters. */
export default function BoxScore({ events, teams }: { events: Event[]; teams: Team[] }) {
  return (
    <div className="space-y-6">
      {teams.map((t) => {
        const lines = t.players.map((p) => ({ p, l: lineFor(events, p.id) }));
        const did = lines.filter(({ l }) => Object.values(l).some((v) => v > 0));
        const skaters = did.filter(({ l }) => points(l) + l.shots + l.ground_balls + l.caused_turnovers + l.turnovers + l.faceoffs_taken + l.penalty_minutes > 0)
          .sort((a, b) => points(b.l) - points(a.l) || b.l.goals - a.l.goals || b.l.ground_balls - a.l.ground_balls);
        const goalies = did.filter(({ l }) => l.saves + l.goals_against > 0);
        const tot = (f: (l: ReturnType<typeof lineFor>) => number) => skaters.reduce((s, x) => s + f(x.l), 0);
        return (
          <section key={t.side} aria-label={`${t.name} box score`}>
            <h3 className="font-display font-extrabold text-xl">{t.name}</h3>
            {skaters.length ? (
              <div className="mt-2 overflow-x-auto rounded-2xl border border-white/10">
                <table className="w-full min-w-[560px] text-sm tabular-nums">
                  <thead className="text-xs text-white/50"><tr>
                    <th scope="col" className="px-3 py-2 text-left font-semibold">Player</th>
                    {["G", "A", "PTS", "SH", "GB", "CT", "TO", "FO", "PIM"].map((h) => <th key={h} scope="col" className="px-2 py-2 text-right font-semibold">{h}</th>)}
                  </tr></thead>
                  <tbody>
                    {skaters.map(({ p, l }) => (
                      <tr key={p.id} className="border-t border-white/5">
                        <td className="px-3 py-2 font-semibold whitespace-nowrap"><Link href={`/players/${p.id}`} className="hover:underline">{p.number ? <span className="text-white/40">#{p.number} </span> : null}{p.name}</Link></td>
                        {[l.goals, l.assists, points(l), l.shots, l.ground_balls, l.caused_turnovers, l.turnovers].map((v, i) => <td key={i} className={`px-2 text-right ${v ? "" : "text-white/30"} ${i === 2 ? "font-bold text-gold" : ""}`}>{v}</td>)}
                        <td className={`px-2 text-right ${l.faceoffs_taken ? "" : "text-white/30"}`}>{l.faceoffs_taken ? `${l.faceoffs_won}-${l.faceoffs_taken}` : 0}</td>
                        <td className={`px-2 pr-3 text-right ${l.penalty_minutes ? "" : "text-white/30"}`}>{l.penalty_minutes}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot><tr className="border-t border-white/20 font-bold">
                    <td className="px-3 py-2">Team</td>
                    {[tot((l) => l.goals), tot((l) => l.assists), tot(points), tot((l) => l.shots), tot((l) => l.ground_balls), tot((l) => l.caused_turnovers), tot((l) => l.turnovers)].map((v, i) => <td key={i} className="px-2 text-right">{v}</td>)}
                    <td className="px-2 text-right">{tot((l) => l.faceoffs_won)}-{tot((l) => l.faceoffs_taken)}</td>
                    <td className="px-2 pr-3 text-right">{tot((l) => l.penalty_minutes)}</td>
                  </tr></tfoot>
                </table>
              </div>
            ) : <p className="mt-2 text-sm text-white/50">Nothing on the sheet yet.</p>}
            {goalies.length > 0 && (
              <div className="mt-3 overflow-x-auto rounded-2xl border border-white/10">
                <table className="w-full text-sm tabular-nums">
                  <thead className="text-xs text-white/50"><tr>
                    <th scope="col" className="px-3 py-2 text-left font-semibold">Goalie</th>
                    {["SV", "GA", "SV%"].map((h) => <th key={h} scope="col" className="px-3 py-2 text-right font-semibold">{h}</th>)}
                  </tr></thead>
                  <tbody>
                    {goalies.map(({ p, l }) => (
                      <tr key={p.id} className="border-t border-white/5">
                        <td className="px-3 py-2 font-semibold">{p.name}</td>
                        <td className="px-3 text-right">{l.saves}</td><td className="px-3 text-right">{l.goals_against}</td>
                        <td className="px-3 text-right font-bold">{l.saves + l.goals_against ? `${Math.round((l.saves / (l.saves + l.goals_against)) * 100)}%` : "-"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
