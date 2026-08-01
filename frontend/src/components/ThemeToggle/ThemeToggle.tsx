"use client";

import { useState } from "react";

import styles from "./ThemeToggle.module.css";

const STORAGE_KEY = "bp-color-mode";

function readInitialIsDark(): boolean | null {
  // `document` is unavailable during SSR — the inline flash-prevention
  // script in `app/layout.tsx` already sets `data-mode` before hydration,
  // so on the client this lazy initializer reads the real value directly
  // (no effect needed, avoiding an extra render pass / state-in-effect).
  if (typeof document === "undefined") return null;
  return document.documentElement.getAttribute("data-mode") === "dark";
}

/**
 * Toggles `[data-mode="dark"]` on `<html>` — the real dark-mode selector
 * confirmed by S3 (not `[data-theme]`). Mirrors the inline
 * theme-flash-prevention script in `app/layout.tsx`, which already sets the
 * attribute + reads `localStorage[STORAGE_KEY]` before first paint; this
 * component only needs to flip it on click and persist the choice.
 */
export function ThemeToggle() {
  // Start `null` (unknown) on the server render so the icon doesn't flash
  // the wrong glyph; resolved synchronously on the client via the lazy
  // initializer above.
  const [isDark, setIsDark] = useState<boolean | null>(readInitialIsDark);

  function toggle() {
    const next = !isDark;
    setIsDark(next);
    if (next) {
      document.documentElement.setAttribute("data-mode", "dark");
    } else {
      document.documentElement.removeAttribute("data-mode");
    }
    try {
      localStorage.setItem(STORAGE_KEY, next ? "dark" : "light");
    } catch {
      // Storage unavailable (private browsing, etc.) — toggle still works
      // for this page load, just doesn't persist.
    }
  }

  return (
    <button
      type="button"
      className={styles.toggle}
      onClick={toggle}
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      suppressHydrationWarning
    >
      <span className="bp-icon" aria-hidden="true" suppressHydrationWarning>
        {isDark ? "light_mode" : "dark_mode"}
      </span>
    </button>
  );
}

export default ThemeToggle;
