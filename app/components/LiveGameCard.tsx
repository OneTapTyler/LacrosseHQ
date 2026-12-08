import Link from "next/link";
import type { LiveGame } from "@/lib/live";
import { periodName, type Format } from "@/lib/lax";

/** Period pips: filled up to the current period, OT shown past regulation. */
export function PeriodPips({ period, format }: { period: number; format: Format }) {
  const reg = format === "field" ? 4 : 3;
  return (
    <div className="flex items-center gap-1.5" aria-hidden="true">
      {Array.from({ length: reg }, (_, i) => (
        <span key={i} className={`h-2 w-5 rounded-full ${i < Math.min(period, reg) ? (i === period - 1 ? "bg-cardinal" : "bg-white/60") : "bg-white/15"}`} />
      ))}
      {period > reg && <span className="ml-1 rounded-full bg-cardinal px-2 text-[10px] font-black text-white">OT</span>}
    </div>
  );
}

export default function LiveGameCard({ g }: { g: LiveGame }) {
  const path = `/${g.league?.slug ?? g.league_id}`;
  const color = g.league?.primary_color || "#0b1f4d";
  const format: Format = g.league?.format === "field" ? "field" : "box";
  const rows: [string, number | null][] = [[g.away?.name ?? "Away", g.away_score], [g.home?.name ?? "Home", g.home_score]];
  return (
    <Link href={`${path}/book/${g.id}`} className="group block rounded-3xl glass border border-white/10 hover:border-white/30 transition-colors overflow-hidden">
      <div className="h-1.5" style={{ background: color }} />
      <div className="p-5">
        <div className="flex items-center justify-between gap-3 text-xs font-semibold">
          <span className="inline-flex items-center gap-2 text-cardinal uppercase tracking-wider"><span className="size-2 rounded-full bg-cardinal animate-pulse" />Live</span>
          <span className="truncate text-white/55">{g.league?.name}</span>
        </div>
        <table className="mt-4 w-full">
          <caption className="sr-only">Score</caption>
          <tbody>
            {rows.map(([name, score]) => (
              <tr key={name}>
                <th scope="row" className="py-1 text-left font-display font-extrabold text-2xl text-white truncate max-w-0 w-full">{name}</th>
                <td className="py-1 pl-3 text-right font-display font-black text-4xl tabular-nums text-white">{score ?? 0}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="mt-3 flex items-center justify-between">
          <span className="text-sm font-bold text-white/85">{periodName(g.period, format)}</span>
          <PeriodPips period={g.period} format={format} />
        </div>
        {g.field && <p className="mt-2 text-xs text-white/45">{g.field}</p>}
      </div>
    </Link>
  );
}
