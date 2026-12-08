"use client";
import { useEffect, useRef } from "react";

/** Put inside a <details> menu: it closes when you tap anywhere else, scroll, pick a link, or press Escape. */
export default function AutoCloseMenu() {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const d = ref.current?.closest("details");
    if (!d) return;
    const close = () => { if (d.open) d.open = false; };
    const outside = (e: Event) => { if (d.open && !d.contains(e.target as Node)) close(); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    const pick = (e: MouseEvent) => { if ((e.target as HTMLElement).closest("a")) close(); };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("touchmove", outside, { passive: true });
    document.addEventListener("wheel", outside, { passive: true });
    window.addEventListener("scroll", close, { passive: true });
    window.addEventListener("keydown", key);
    d.addEventListener("click", pick);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("touchmove", outside);
      document.removeEventListener("wheel", outside);
      window.removeEventListener("scroll", close);
      window.removeEventListener("keydown", key);
      d.removeEventListener("click", pick);
    };
  }, []);
  return <span ref={ref} hidden />;
}
