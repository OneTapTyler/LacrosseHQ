// The looks a commissioner can pick for their league's site.
// The styles for each live in globals.css under [data-lt="..."].
export const THEMES = [
  { key: "classic", name: "Team Colors", blurb: "The default league look, built in your league's own colors." },
  { key: "night", name: "Night Game", blurb: "Dark and bright, like a game under the lights. Gold numbers that glow." },
  { key: "scoreboard", name: "Scoreboard", blurb: "Old ballpark board. Green panels, yellow block numbers." },
  { key: "paper", name: "Sports Page", blurb: "Box scores like the morning paper. Cream pages, bold headlines." },
] as const;

export type ThemeKey = (typeof THEMES)[number]["key"];
export const themeKey = (v: unknown): ThemeKey => (THEMES.some((t) => t.key === v) ? (v as ThemeKey) : "classic");
