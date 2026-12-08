import Link from "next/link";
import { Crest } from "./Logo";

export default function Footer() {
  return (
    <footer className="bg-night text-white/60 border-t border-white/10">
      
      <div className="max-w-6xl mx-auto px-5 py-12 flex flex-col md:flex-row gap-8 justify-between">
        <div className="max-w-xs">
          <Crest height={110} />
          <p className="mt-3 text-sm">The home for men&apos;s box and field lacrosse leagues, tournaments and pickup games.</p>
        </div>
        <div className="grid grid-cols-2 gap-x-12 gap-y-2 text-sm">
          <Link href="/#find" className="hover:text-white">Find a league</Link>
          <Link href="/leagues/new" className="hover:text-white">Register your league</Link>
          <Link href="/?kind=tournament#find" className="hover:text-white">Tournaments</Link>
          <Link href="/login?mode=signup" className="hover:text-white">Create a profile</Link>
          <Link href="/?kind=pickup#find" className="hover:text-white">Pickup games</Link>
          <Link href="/login" className="hover:text-white">Sign in</Link>
          <Link href="/about" className="hover:text-white">About Lacrosse HQ</Link>
        </div>
      </div>
      <p className="text-center text-xs pb-8">© Lacrosse HQ</p>
    </footer>
  );
}
