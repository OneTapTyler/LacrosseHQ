// Shared royal header band for inner pages (keeps the nav readable)
export default function PageHero({ title, sub, color = "#1f4fbf", children }: { title: string; sub?: string; color?: string; children?: React.ReactNode }) {
  return (
    <section className="relative overflow-hidden text-white" style={{ background: `linear-gradient(150deg, ${color}, #0a1238 90%)` }}>
      <div className="max-w-6xl mx-auto px-5 pt-32 pb-14">
        {children}
        <h1 className="font-display font-black italic text-5xl sm:text-7xl leading-[.9]">{title}</h1>
        {sub && <p className="mt-4 text-lg text-white/75 max-w-xl">{sub}</p>}
      </div>
    </section>
  );
}
