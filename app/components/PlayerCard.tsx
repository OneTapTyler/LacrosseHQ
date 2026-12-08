"use client";
import { useEffect, useRef } from "react";
import gsap from "gsap";

// The hero's one orchestrated moment: the card deals in and settles with a tilt.
export default function PlayerCard() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!ref.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = gsap.context(() => {
      gsap.from(ref.current, { y: 120, rotate: -18, opacity: 0, duration: 1.1, ease: "power4.out", delay: 0.15 });
      gsap.from(".stat-num", { textContent: 0, duration: 1.4, delay: 0.6, ease: "power2.out", snap: { textContent: 1 }, stagger: 0.08 });
    }, ref);
    return () => ctx.revert();
  }, []);

  const stats = [["AVG", ".438"], ["HR", "12"], ["RBI", "41"], ["GP", "18"]];
  return (
    <div ref={ref} className="relative w-[290px] sm:w-[330px] rotate-[5deg] select-none" aria-label="Example player card">
      <div className="rounded-[22px] p-[6px] bg-[conic-gradient(from_140deg,#e8243c,#fff3c4,#d99a00,#ffe27a,#e8243c)] shadow-[0_30px_60px_-15px_rgba(5,10,40,.7)]">
        <div className="rounded-[17px] bg-ink overflow-hidden">
          <div className="relative h-56 bg-[linear-gradient(160deg,#2a4cff,#0e1f7a)] overflow-hidden">
            <span className="absolute -right-3 -top-6 font-display font-black text-[11rem] leading-none text-white/15">24</span>
            <svg className="absolute left-5 bottom-5 size-36 drop-shadow-[0_12px_18px_rgba(0,0,0,.35)]" viewBox="0 0 100 100" aria-hidden="true">
              <defs><radialGradient id="ball" cx="35%" cy="30%" r="75%"><stop offset="0" stopColor="#fbff9a" /><stop offset=".55" stopColor="#e6f22c" /><stop offset="1" stopColor="#a9b70f" /></radialGradient></defs>
              <circle cx="50" cy="50" r="46" fill="url(#ball)" />
              <path d="M22 14c14 18 14 54 0 72M78 14c-14 18-14 54 0 72" fill="none" stroke="#d42b2b" strokeWidth="2.2" />
              <path d="M22 14c14 18 14 54 0 72M78 14c-14 18-14 54 0 72" fill="none" stroke="#d42b2b" strokeWidth="6" strokeDasharray="1.2 4.2" />
            </svg>
            <span className="absolute left-4 top-4 rounded-full bg-gold text-white text-xs font-bold px-3 py-1">Shortstop</span>
          </div>
          <div className="p-5">
            <p className="font-display font-extrabold text-3xl text-white leading-none">Mike Russo</p>
            <p className="text-white/60 text-sm mt-1">Neshaminy Valley League, 2026</p>
            <dl className="mt-4 grid grid-cols-4 gap-2 text-center">
              {stats.map(([k, v]) => (
                <div key={k} className="rounded-lg bg-white/5 py-2">
                  <dd className="font-display font-extrabold text-2xl text-gold">
                    {v.startsWith(".") ? v : <span className="stat-num">{v}</span>}
                  </dd>
                  <dt className="text-[11px] font-semibold text-white/50">{k}</dt>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </div>
    </div>
  );
}
