/** Lacrosse rules and stat math shared by the game sheet, stat pages and profiles. */

export type Format = "box" | "field";

export type Totals = {
  goals: number; assists: number; shots: number; ground_balls: number; caused_turnovers: number; turnovers: number;
  faceoffs_won: number; faceoffs_taken: number; penalty_minutes: number; saves: number; goals_against: number;
};

/** Columns to select wherever a player's totals are needed. */
export const TOTALS = "goals, assists, shots, ground_balls, caused_turnovers, turnovers, faceoffs_won, faceoffs_taken, penalty_minutes, saves, goals_against";

export const blank = (): Totals => ({ goals: 0, assists: 0, shots: 0, ground_balls: 0, caused_turnovers: 0, turnovers: 0, faceoffs_won: 0, faceoffs_taken: 0, penalty_minutes: 0, saves: 0, goals_against: 0 });

export function add(a: Totals, b: Partial<Totals>): Totals {
  const o = blank();
  for (const k of Object.keys(o) as (keyof Totals)[]) o[k] = (a[k] ?? 0) + (b[k] ?? 0);
  return o;
}

export const points = (t: Pick<Totals, "goals" | "assists">) => t.goals + t.assists;
const pctText = (num: number, den: number) => (den ? `${Math.round((num / den) * 1000) / 10}%` : "-");
export const shotPct = (t: Pick<Totals, "goals" | "shots">) => pctText(t.goals, t.shots);
export const foPct = (t: Pick<Totals, "faceoffs_won" | "faceoffs_taken">) => pctText(t.faceoffs_won, t.faceoffs_taken);
export const savePct = (t: Pick<Totals, "saves" | "goals_against">) => pctText(t.saves, t.saves + t.goals_against);
export const isGoalie = (t: Pick<Totals, "saves" | "goals_against">) => t.saves + t.goals_against > 0;

/** Box plays three 20-minute periods; field plays four 15-minute quarters. Anything past that is overtime. */
export const regulation = (f: Format) => (f === "field" ? 4 : 3);
const ord = (n: number) => n + (["th", "st", "nd", "rd"][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] ?? "th");
export function periodName(n: number, f: Format, short = false) {
  const reg = regulation(f);
  if (n > reg) return n === reg + 1 ? "OT" : `${n - reg}OT`;
  return short ? (f === "field" ? `Q${n}` : `P${n}`) : `${ord(n)} ${f === "field" ? "quarter" : "period"}`;
}
export const formatName = (f: Format | string | null | undefined) => (f === "field" ? "Field" : "Box");

export const POSITIONS: Record<Format, string[]> = {
  box: ["Forward", "Transition", "Defense", "Goalie"],
  field: ["Attack", "Midfield", "Faceoff", "LSM", "Defense", "Goalie"],
};
export const ALL_POSITIONS = ["Attack", "Midfield", "Faceoff", "LSM", "Defense", "Forward", "Transition", "Goalie"];

/** One line on the game sheet. */
export type Event = {
  id: number; game_id: number; book_side: string; period: number; team_side: "home" | "away";
  kind: Kind; player_id: number | null; assist_id: number | null; other_id: number | null; minutes: number | null; note?: string | null;
};
export const EVENT_COLS = "id, game_id, book_side, period, team_side, kind, player_id, assist_id, other_id, minutes, note";

export type Kind = "goal" | "shot" | "save" | "ground_ball" | "caused_turnover" | "turnover" | "faceoff" | "penalty";
export const KIND_LABEL: Record<Kind, string> = {
  goal: "Goal", shot: "Missed shot", save: "Shot saved", ground_ball: "Ground ball", caused_turnover: "Caused turnover",
  turnover: "Turnover", faceoff: "Faceoff win", penalty: "Penalty",
};

/** What one player did in a list of events. Use only the official sheet's events. */
export function lineFor(events: Event[], playerId: number): Totals {
  const t = blank();
  for (const e of events) {
    if (e.player_id === playerId) {
      if (e.kind === "goal") { t.goals++; t.shots++; }
      if (e.kind === "shot" || e.kind === "save") t.shots++;
      if (e.kind === "ground_ball") t.ground_balls++;
      if (e.kind === "caused_turnover") t.caused_turnovers++;
      if (e.kind === "turnover") t.turnovers++;
      if (e.kind === "faceoff") { t.faceoffs_won++; t.faceoffs_taken++; }
      if (e.kind === "penalty") t.penalty_minutes += e.minutes ?? 0;
    }
    if (e.kind === "goal" && e.assist_id === playerId) t.assists++;
    if (e.other_id === playerId) {
      if (e.kind === "goal") t.goals_against++;
      if (e.kind === "save") t.saves++;
      if (e.kind === "faceoff") t.faceoffs_taken++;
    }
  }
  return t;
}

/** Keeps only the official sheet for each game: home if it kept one, otherwise away. */
export function officialOnly<E extends { game_id: number; book_side: string }>(events: E[]): E[] {
  const homeKept = new Set(events.filter((e) => e.book_side === "home").map((e) => e.game_id));
  return events.filter((e) => (homeKept.has(e.game_id) ? e.book_side === "home" : e.book_side === "away"));
}

/** Score from a sheet. */
export const scoreOf = (events: Pick<Event, "kind" | "team_side">[]) => ({
  home: events.filter((e) => e.kind === "goal" && e.team_side === "home").length,
  away: events.filter((e) => e.kind === "goal" && e.team_side === "away").length,
});

/** A short line for the play-by-play: "Goal: Mike R. (Tom B.)". */
export function describe(e: Event, name: (id: number | null) => string) {
  switch (e.kind) {
    case "goal": return `Goal: ${name(e.player_id)}${e.assist_id ? ` (assist ${name(e.assist_id)})` : ", unassisted"}`;
    case "save": return `Save: ${name(e.other_id)} stops ${name(e.player_id)}`;
    case "shot": return `Missed shot: ${name(e.player_id)}`;
    case "faceoff": return `Faceoff win: ${name(e.player_id)}${e.other_id ? ` over ${name(e.other_id)}` : ""}`;
    case "penalty": return `Penalty: ${name(e.player_id)}, ${e.minutes ?? 0} min${e.note ? ` (${e.note})` : ""}`;
    default: return `${KIND_LABEL[e.kind]}: ${name(e.player_id)}`;
  }
}
