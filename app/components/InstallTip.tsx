"use client";
import { useEffect, useState } from "react";

type InstallEvent = Event & { prompt: () => Promise<void> };

/** Shows how to put the game sheet on your home screen. Android gets a one-tap button; iPhone gets the Share steps. Hidden once installed. */
export default function InstallTip() {
  const [prompt, setPrompt] = useState<InstallEvent | null>(null);
  const [mode, setMode] = useState<"none" | "ios" | "other">("none");
  useEffect(() => {
    const installed = window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone;
    const onPrompt = (e: Event) => { e.preventDefault(); setPrompt(e as InstallEvent); };
    window.addEventListener("beforeinstallprompt", onPrompt);
    const t = setTimeout(() => { if (!installed) setMode(/iphone|ipad|ipod/i.test(navigator.userAgent) ? "ios" : "other"); }, 0);
    return () => { window.removeEventListener("beforeinstallprompt", onPrompt); clearTimeout(t); };
  }, []);
  if (mode === "none") return null;
  return (
    <div className="mt-6 flex items-center gap-4 rounded-2xl border border-gold/40 bg-gold/10 px-4 py-3">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/app-icon-192.png" alt="" className="size-11 rounded-xl" />
      <div className="flex-1 text-sm">
        <p className="font-bold">Put the game sheet on your home screen</p>
        {mode === "ios"
          ? <p className="text-white/65">In Safari, tap the Share button, then &quot;&quot;&quot;Add to Home Screen&quot;&quot;&quot;.</p>
          : prompt ? <p className="text-white/65">Opens full screen like an app, right to your games.</p>
          : <p className="text-white/65">In your browser menu, tap &quot;&quot;&quot;Install app&quot;&quot;&quot; or &quot;&quot;&quot;Add to Home screen&quot;&quot;&quot;.</p>}
      </div>
      {mode === "other" && prompt && <button type="button" onClick={() => prompt.prompt()} className="shrink-0 rounded-full bg-gold px-4 py-2 text-sm font-black text-white">Install</button>}
    </div>
  );
}
