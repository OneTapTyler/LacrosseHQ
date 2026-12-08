// A box lacrosse rink in perspective, with lacrosse balls drifting under the lights.
const balls = [
  { left: "4%", top: "12%", size: 56, delay: "0s", cls: "hidden sm:block" },
  { left: "84%", top: "16%", size: 38, delay: "-2s", cls: "opacity-80 blur-[0.5px]" },
  { left: "86%", top: "62%", size: 96, delay: "-4s", cls: "hidden sm:block" },
  { left: "15%", top: "72%", size: 26, delay: "-1s", cls: "opacity-60 blur-[1px] hidden sm:block" },
  { left: "64%", top: "84%", size: 20, delay: "-3s", cls: "opacity-50 blur-[1.5px] hidden md:block" },
];

export default function FieldArt() {
  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
      <svg className="absolute left-1/2 top-[20%] w-[1500px] -translate-x-1/2 opacity-[.22]" viewBox="0 0 1500 700" fill="none">
        {/* Rink boards, center line, faceoff circle and both creases */}
        <rect x="140" y="140" width="1220" height="480" rx="150" stroke="url(#fa)" strokeWidth="2.5" />
        <path d="M750 140 L750 620" stroke="url(#fa)" strokeWidth="1.5" />
        <circle cx="750" cy="380" r="70" stroke="url(#fa)" strokeWidth="1.5" />
        <circle cx="290" cy="380" r="56" stroke="url(#fa)" strokeWidth="1.5" />
        <circle cx="1210" cy="380" r="56" stroke="url(#fa)" strokeWidth="1.5" />
        <path d="M520 140 L520 620 M980 140 L980 620" stroke="url(#fa)" strokeWidth="1" strokeDasharray="8 10" />
        <defs><linearGradient id="fa" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffffff" /><stop offset="1" stopColor="#e8243c" stopOpacity="0" /></linearGradient></defs>
      </svg>
      {balls.map((b, i) => (
        <div key={i} className={`absolute float-ball rounded-full ${b.cls}`}
          style={{ left: b.left, top: b.top, width: b.size, height: b.size, animationDelay: b.delay,
            background: "radial-gradient(circle at 32% 28%, #ffffff 0%, #f1f3f8 28%, #c9cfdc 62%, #7d869c 100%)" }} />
      ))}
    </div>
  );
}
