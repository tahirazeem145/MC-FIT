"use client";

import { useEffect, useRef } from "react";

/**
 * Tracks the cursor and exposes it as CSS variables on the element:
 * --x / --y (px inside the element) and --px / --py (-1..1 from centre).
 * Sets data-active while the cursor is moving over the page/element.
 * Does nothing on touch devices or when the user prefers reduced motion.
 */
export function useSpotlight<T extends HTMLElement>(global = false) {
  const ref = useRef<T>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!fine || calm) return;

    let raf = 0;
    const move = (e: PointerEvent) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const r = el.getBoundingClientRect();
        const x = e.clientX - r.left;
        const y = e.clientY - r.top;
        el.style.setProperty("--x", `${x}px`);
        el.style.setProperty("--y", `${y}px`);
        el.style.setProperty(
          "--px",
          String(Math.max(-1, Math.min(1, (x / r.width - 0.5) * 2)))
        );
        el.style.setProperty(
          "--py",
          String(Math.max(-1, Math.min(1, (y / r.height - 0.5) * 2)))
        );
        el.dataset.active = "1";
      });
    };

    const leave = () => {
      delete el.dataset.active;
    };

    const src: HTMLElement | Window = global ? window : el;
    const out: HTMLElement = global ? document.documentElement : el;
    src.addEventListener("pointermove", move as EventListener);
    out.addEventListener("pointerleave", leave);
    return () => {
      cancelAnimationFrame(raf);
      src.removeEventListener("pointermove", move as EventListener);
      out.removeEventListener("pointerleave", leave);
    };
  }, [global]);

  return ref;
}
