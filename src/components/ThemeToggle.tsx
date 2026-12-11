"use client";

import { useEffect } from "react";
import { Moon, Sun } from "lucide-react";

const KEY = "takrar:theme";

function apply(theme: string) {
  const h = new Date().getHours();
  const night = theme === "night" || (theme === "auto" && (h >= 18 || h < 6));
  if (night) document.documentElement.dataset.theme = "night";
  else delete document.documentElement.dataset.theme;
}

// Day or Ramadan-night colours for the app. Which icon shows is decided by
// CSS from the html attribute, so server and browser render the same thing.
export default function ThemeToggle() {
  useEffect(() => {
    apply(localStorage.getItem(KEY) ?? "auto");
    // Leaving the app (back to the landing page) returns to day colours.
    return () => {
      delete document.documentElement.dataset.theme;
    };
  }, []);

  const flip = () => {
    const next = document.documentElement.dataset.theme === "night" ? "day" : "night";
    localStorage.setItem(KEY, next);
    apply(next);
  };

  return (
    <button
      onClick={flip}
      aria-label="Switch between day and night colours"
      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-green ring-1 ring-green/15 hover:ring-gold"
    >
      <Moon className="theme-day-only h-4 w-4" />
      <Sun className="theme-night-only h-4 w-4" />
    </button>
  );
}
