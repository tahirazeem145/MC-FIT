"use client";

import { useSyncExternalStore } from "react";
import { Moon, Sun } from "lucide-react";

const STORAGE_KEY = "mcfit-theme";
const THEME_EVENT = "mcfit-theme-change";

function subscribe(callback: () => void) {
  window.addEventListener(THEME_EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(THEME_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

function getSnapshot(): "dark" | "light" {
  if (typeof document === "undefined") return "dark";
  return document.documentElement.dataset.theme === "light" ? "light" : "dark";
}

function getServerSnapshot(): "dark" | "light" {
  return "dark";
}

export function ThemeToggle() {
  const theme = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const isLight = theme === "light";

  function handleToggle() {
    const next = isLight ? "dark" : "light";
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
    window.dispatchEvent(new Event(THEME_EVENT));
  }

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-label={isLight ? "Switch to Dark mode" : "Switch to Bright mode"}
      title={isLight ? "Switch to Dark mode" : "Switch to Bright mode"}
      className="flex h-9 items-center gap-1.5 rounded-full border border-[#262B3D] bg-[#161923] px-3 text-xs font-semibold text-[#F8FAFC] transition-colors hover:border-[#F97316]/60 hover:text-[#F97316]"
    >
      {isLight ? (
        <>
          <Moon className="h-3.5 w-3.5 text-[#8B5CF6]" />
          <span className="hidden sm:inline">Dark</span>
        </>
      ) : (
        <>
          <Sun className="h-3.5 w-3.5 text-[#F97316]" />
          <span className="hidden sm:inline">Bright</span>
        </>
      )}
    </button>
  );
}
