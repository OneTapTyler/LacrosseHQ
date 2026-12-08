import { Suspense } from "react";
import Link from "next/link";
import PageHero from "../components/PageHero";
import { signIn, signUp } from "./actions";

type SP = Promise<{ error?: string; message?: string; next?: string; mode?: string }>;
const input = "w-full rounded-xl bg-chalk px-4 py-3.5 text-lg outline-none ring-2 ring-transparent focus:ring-royal";

async function Forms({ searchParams }: { searchParams: SP }) {
  const { error, message, next = "/", mode = "signin" } = await searchParams;
  const signup = mode === "signup";
  return (
    <div className={`${signup ? "max-w-xl" : "max-w-md"} mx-auto px-5 -mt-8 pb-24 relative`}>
      <form action={signup ? signUp : signIn} className="rounded-3xl bg-white p-7 shadow-[0_25px_60px_-20px_rgba(10,18,56,.4)] space-y-4">
        {error && <p className="rounded-xl bg-cardinal/10 text-cardinal font-semibold px-4 py-3">{error}</p>}
        {message && <p className="rounded-xl bg-royal/10 text-royal font-semibold px-4 py-3">{message}</p>}
        <input type="hidden" name="next" value={next} />
        {signup && (
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="block"><span className="text-sm font-semibold text-ink/70">First name</span>
              <input name="first_name" required maxLength={40} autoComplete="given-name" placeholder="Mike" className={input} /></label>
            <label className="block"><span className="text-sm font-semibold text-ink/70">Nickname <span className="font-normal text-ink/45">(optional)</span></span>
              <input name="nickname" maxLength={40} autoComplete="nickname" placeholder="Big Mike" className={input} /></label>
            <label className="block"><span className="text-sm font-semibold text-ink/70">Last name</span>
              <input name="last_name" required maxLength={40} autoComplete="family-name" placeholder="Russo" className={input} /></label>
            <p className="sm:col-span-3 -mt-1 text-xs text-ink/50">Shows as Mike &quot;Big Mike&quot; Russo. You can change it later in your profile.</p>
          </div>
        )}
        <label className="block"><span className="text-sm font-semibold text-ink/70">Email</span>
          <input name="email" type={signup ? "email" : "text"} required autoComplete={signup ? "email" : "username"} autoCapitalize="none" className={input} /></label>
        <label className="block"><span className="text-sm font-semibold text-ink/70">Password</span>
          <input name="password" type="password" required minLength={signup ? 6 : undefined} autoComplete={signup ? "new-password" : "current-password"} className={input} /></label>
        <button className="w-full rounded-full bg-cardinal text-white py-4 text-lg font-bold hover:bg-[#c81d2e]">{signup ? "Create account" : "Sign in"}</button>
        <p className="text-center text-sm text-ink/60">
          {signup ? "Already have a profile? " : "New to Lacrosse HQ? "}
          <Link className="font-bold text-royal underline" href={`/login?mode=${signup ? "signin" : "signup"}&next=${encodeURIComponent(next)}`}>{signup ? "Sign in" : "Create a profile"}</Link>
        </p>
      </form>
    </div>
  );
}

export default function LoginPage({ searchParams }: { searchParams: SP }) {
  return (
    <>
      <PageHero title="Step up to the plate" sub="Sign in or create your player profile. You need one to join a league, and it's where your stats live." />
      <Suspense fallback={null}><Forms searchParams={searchParams} /></Suspense>
    </>
  );
}
