"use client";
import { useMemo, useState } from "react";

/**
 * League rules written as plain text, shown as a rulebook you can search.
 *   # Section title       -> section heading
 *   ## 3.01 Rule title    -> a rule: shows a one-line preview, tap to open the full rule
 *   - item                -> bullet
 * Anything else is a normal paragraph. Rules typed without any of these still show line by line.
 */
type Block = { kind: "p"; text: string } | { kind: "ul"; items: string[] };
type Rule = { num: string; title: string; body: Block[] };
type Section = { title: string; intro: Block[]; rules: Rule[] };

function pushLine(list: Block[], line: string) {
  if (/^[-•*] /.test(line)) {
    const last = list[list.length - 1];
    if (last?.kind === "ul") last.items.push(line.slice(2).trim());
    else list.push({ kind: "ul", items: [line.slice(2).trim()] });
  } else list.push({ kind: "p", text: line });
}

function parse(src: string): Section[] {
  const out: Section[] = [{ title: "", intro: [], rules: [] }];
  for (const raw of src.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const sec = out[out.length - 1];
    if (line.startsWith("## ")) {
      const t = line.slice(3).trim();
      const m = /^(\d+(?:\.\d+)*)\s+(.*)$/.exec(t);
      sec.rules.push({ num: m ? m[1] : "", title: m ? m[2] : t, body: [] });
    } else if (line.startsWith("# ")) out.push({ title: line.slice(2).trim(), intro: [], rules: [] });
    else if (sec.rules.length) pushLine(sec.rules[sec.rules.length - 1].body, line);
    else pushLine(sec.intro, line);
  }
  return out.filter((s) => s.title || s.intro.length || s.rules.length);
}

const plain = (blocks: Block[]) => blocks.map((b) => (b.kind === "p" ? b.text : b.items.join(" "))).join(" ");
/** First sentence, cut to a short line, for the closed view. */
function preview(blocks: Block[]) {
  const t = plain(blocks);
  const first = /^(.+?[.!?:])(\s|$)/.exec(t)?.[1] ?? t;
  return first.length > 110 ? `${first.slice(0, 107).trimEnd()}...` : first;
}

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** Shows the search word highlighted inside a piece of text. */
function Mark({ text, q }: { text: string; q: string }) {
  if (!q) return <>{text}</>;
  const parts = text.split(new RegExp(`(${esc(q)})`, "ig"));
  return <>{parts.map((p, i) => (p.toLowerCase() === q.toLowerCase() ? <mark key={i} className="rounded bg-gold/70 px-0.5 text-night">{p}</mark> : p))}</>;
}

/** Bold the part before a colon in a bullet ("Bats: Wood only") so quick lists scan fast. */
function Item({ text, q }: { text: string; q: string }) {
  const i = text.indexOf(": ");
  if (i > 0 && i < 28) return <><b><Mark text={text.slice(0, i)} q={q} />:</b> <Mark text={text.slice(i + 2)} q={q} /></>;
  return <Mark text={text} q={q} />;
}

function Blocks({ blocks, q }: { blocks: Block[]; q: string }) {
  return <>{blocks.map((b, i) => b.kind === "ul"
    ? <ul key={i} className="mt-2 ml-5 list-disc space-y-1 opacity-90">{b.items.map((t, j) => <li key={j}><Item text={t} q={q} /></li>)}</ul>
    : <p key={i} className="mt-2 opacity-85"><Mark text={b.text} q={q} /></p>)}</>;
}

export default function RulesText({ text, accent }: { text: string; accent: string }) {
  const sections = useMemo(() => parse(text), [text]);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<Set<string>>(new Set());
  const query = q.trim();
  const hit = (s: string) => !query || s.toLowerCase().includes(query.toLowerCase());

  // While searching, show only the rules that match, already opened
  const shown = sections.map((s, si) => {
    const secHit = query && hit(s.title);
    const rules = s.rules.map((r, ri) => ({ r, key: `${si}-${ri}` }))
      .filter(({ r }) => !query || secHit || hit(`${r.num} ${r.title} ${plain(r.body)}`));
    const intro = !query || secHit || hit(plain(s.intro)) ? s.intro : [];
    return { s, si, rules, intro };
  }).filter((x) => !query || x.rules.length || x.intro.length);
  const count = shown.reduce((n, x) => n + x.rules.length, 0);
  const allKeys = sections.flatMap((s, si) => s.rules.map((_, ri) => `${si}-${ri}`));
  const toggle = (k: string) => setOpen((o) => { const n = new Set(o); if (n.has(k)) n.delete(k); else n.add(k); return n; });
  const allOpen = allKeys.length > 0 && allKeys.every((k) => open.has(k));

  return (
    <div>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <label className="relative min-w-0 flex-1">
          <span className="sr-only">Search the rules</span>
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 opacity-50"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search the rules, like shot clock, penalties or overtime"
            className="w-full rounded-full border border-current/20 bg-transparent py-3 pl-11 pr-4 font-semibold outline-none focus:border-current/60" />
        </label>
        {!query && allKeys.length > 0 && (
          <button type="button" onClick={() => setOpen(allOpen ? new Set() : new Set(allKeys))} className="rounded-full border border-current/20 px-4 py-3 text-sm font-bold hover:border-current/60">
            {allOpen ? "Close all" : "Open all"}
          </button>
        )}
      </div>
      {query && <p role="status" className="mt-2 text-sm font-semibold opacity-70">{count ? `${count} rule${count === 1 ? "" : "s"} mention "${query}"` : `Nothing in the rules mentions "${query}". Try another word.`}</p>}

      {!query && sections.filter((s) => s.title).length > 2 && (
        <nav aria-label="Rule sections" className="mt-4 flex flex-wrap gap-2">
          {sections.map((s, i) => s.title && (
            <a key={i} href={`#rule-sec-${i}`} className="rounded-full border border-current/20 px-3 py-1 text-sm font-semibold opacity-80 hover:opacity-100">{s.title}</a>
          ))}
        </nav>
      )}

      <div className="mt-4 leading-relaxed">
        {shown.map(({ s, si, rules, intro }) => (
          <section key={si} aria-labelledby={s.title ? `rule-sec-${si}` : undefined}>
            {s.title && <h3 id={`rule-sec-${si}`} className="lt-h scroll-mt-28 mt-8 border-b-2 pb-2 font-display font-black uppercase text-2xl sm:text-3xl tracking-tight" style={{ borderColor: accent }}><Mark text={s.title} q={query} /></h3>}
            <Blocks blocks={intro} q={query} />
            {rules.length > 0 && (
              <ul className="mt-3 divide-y divide-current/10 border-y border-current/10">
                {rules.map(({ r, key }) => {
                  const isOpen = !!query || open.has(key);
                  return (
                    <li key={key}>
                      <button type="button" onClick={() => toggle(key)} aria-expanded={isOpen} disabled={!!query}
                        className="group flex w-full items-start gap-3 py-3.5 text-left disabled:cursor-default">
                        {r.num && <span className="mt-0.5 shrink-0 rounded px-1.5 py-0.5 text-xs font-black tabular-nums text-white" style={{ background: accent }}>{r.num}</span>}
                        <span className="min-w-0 flex-1">
                          <span className="block font-bold text-lg leading-snug group-hover:underline"><Mark text={r.title} q={query} /></span>
                          {!isOpen && r.body.length > 0 && <span className="mt-0.5 block text-sm opacity-60">{preview(r.body)}</span>}
                        </span>
                        {!query && <span aria-hidden="true" className={`mt-1 shrink-0 text-xl leading-none opacity-50 transition-transform ${isOpen ? "rotate-45" : ""}`}>+</span>}
                      </button>
                      {isOpen && <div className="pb-4 pl-0 sm:pl-12 -mt-1"><Blocks blocks={r.body} q={query} /></div>}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        ))}
      </div>
    </div>
  );
}
