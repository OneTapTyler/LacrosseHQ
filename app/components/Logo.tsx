import Image from "next/image";

// The official Lacrosse HQ logo: chrome shield, stick head and ball, "LACROSSE HQ" in silver and red.
const RATIO = 800 / 551;

export function Crest({ height = 56, className = "", priority = false }: { height?: number; className?: string; priority?: boolean }) {
  const width = Math.round(height * RATIO);
  return <Image src="/lacrosse-hq-crest.png" alt="Lacrosse HQ" width={width} height={height} priority={priority} className={className} />;
}

export default function Logo() {
  return <Crest height={56} priority />;
}
