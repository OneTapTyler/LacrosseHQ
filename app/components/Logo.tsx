// The Lacrosse HQ crest: navy shield, crossed sticks, three stars, red and white stripes.
// Drawn in SVG so it stays sharp at any size and uses the site's display font.

function Head({ x, y, flip }: { x: number; y: number; flip?: boolean }) {
  // A stick head: open scoop at the top, pinched at the throat, with mesh lines
  return (
    <g transform={`translate(${x} ${y}) rotate(${flip ? 34 : -34})${flip ? " scale(-1 1)" : ""}`}>
      <path d="M-17 -38 C-24 -22 -15 -6 -6 6 L-3 16 L3 16 L6 6 C15 -6 24 -22 17 -38 C8 -44 -8 -44 -17 -38 Z" fill="#0b1f4d" stroke="#fff" strokeWidth="4" strokeLinejoin="round" />
      <g stroke="#fff" strokeOpacity=".55" strokeWidth="1.6">
        <path d="M-15 -30 L13 -6 M-17 -18 L5 2 M-8 -38 L15 -20 M-13 -36 L17 -30" />
        <path d="M15 -30 L-13 -6 M17 -18 L-5 2 M8 -38 L-15 -20 M13 -36 L-17 -30" />
      </g>
    </g>
  );
}

export function Crest({ height = 56, className = "", title = "Lacrosse HQ" }: { height?: number; className?: string; priority?: boolean; title?: string }) {
  const width = Math.round(height * (240 / 280));
  return (
    <svg viewBox="0 0 240 280" width={width} height={height} className={className} role="img" aria-label={title}>
      <defs>
        <clipPath id="lhq-shield"><path d="M120 8 L222 40 L222 140 C222 206 176 248 120 272 C64 248 18 206 18 140 L18 40 Z" /></clipPath>
      </defs>
      <path d="M120 8 L222 40 L222 140 C222 206 176 248 120 272 C64 248 18 206 18 140 L18 40 Z" fill="#0b1f4d" />
      <g clipPath="url(#lhq-shield)">
        {/* Stripes along the bottom */}
        {[0, 1, 2, 3, 4].map((i) => <rect key={i} x="0" y={186 + i * 20} width="240" height="10" fill={i % 2 ? "#ffffff" : "#e8243c"} />)}
        <rect x="0" y="0" width="240" height="70" fill="#13306f" />
      </g>
      {/* Crossed sticks */}
      <g strokeLinecap="round">
        <line x1="56" y1="236" x2="170" y2="68" stroke="#fff" strokeWidth="9" />
        <line x1="184" y1="236" x2="70" y2="68" stroke="#fff" strokeWidth="9" />
        <line x1="56" y1="236" x2="170" y2="68" stroke="#e8243c" strokeWidth="3.5" />
        <line x1="184" y1="236" x2="70" y2="68" stroke="#e8243c" strokeWidth="3.5" />
      </g>
      <Head x={176} y={60} />
      <Head x={64} y={60} flip />
      {/* Stars */}
      {[98, 120, 142].map((cx, i) => (
        <path key={cx} transform={`translate(${cx} ${i === 1 ? 90 : 96}) scale(${i === 1 ? 1.1 : 0.85})`}
          d="M0 -10 L2.9 -3.1 L10 -3.1 L4.3 1.2 L6.5 8.1 L0 3.9 L-6.5 8.1 L-4.3 1.2 L-10 -3.1 L-2.9 -3.1 Z" fill="#fff" />
      ))}
      {/* Wordmark */}
      <rect x="14" y="118" width="212" height="44" rx="4" fill="#e8243c" stroke="#fff" strokeWidth="4" />
      <text x="120" y="153" textAnchor="middle" fill="#fff" fontFamily="var(--font-display), Oswald, Impact, sans-serif" fontWeight="700" fontSize="34" letterSpacing="2">LACROSSE</text>
      <rect x="78" y="170" width="84" height="66" rx="6" fill="#0b1f4d" stroke="#fff" strokeWidth="3" />
      <text x="120" y="224" textAnchor="middle" fill="#fff" stroke="#0b1f4d" strokeWidth="6" paintOrder="stroke" fontFamily="var(--font-display), Oswald, Impact, sans-serif" fontWeight="700" fontSize="54" letterSpacing="2">HQ</text>
      <path d="M120 8 L222 40 L222 140 C222 206 176 248 120 272 C64 248 18 206 18 140 L18 40 Z" fill="none" stroke="#fff" strokeWidth="6" strokeLinejoin="round" />
    </svg>
  );
}

export default function Logo() {
  return <Crest height={58} priority className="drop-shadow-[0_4px_14px_rgba(232,36,60,.3)]" />;
}
