"use client";

import { useEffect, useState } from "react";

export type Theme = "system" | "light" | "dark";

/** Class on <html> for a theme. The root layout sets it from the cookie, so the first paint is right. */
export const themeClass = (t: Theme) => (t === "dark" ? "dark" : t === "light" ? "light" : "system");

const prefersDark = () => window.matchMedia("(prefers-color-scheme: dark)").matches;

function apply(theme: Theme) {
  const el = document.documentElement;
  el.classList.remove("dark", "light", "system");
  el.classList.add(themeClass(theme));
  // the server reads this on the next request, so no script is needed to avoid a flash
  // biome-ignore lint/suspicious/noDocumentCookie: the Cookie Store API isn't in Firefox yet
  document.cookie = `theme=${theme}; path=/; max-age=31536000; samesite=lax`;
  return theme === "dark" || (theme === "system" && prefersDark()) ? "dark" : "light";
}

function storedTheme(): Theme {
  const m = document.cookie.match(/(?:^|; )theme=(light|dark|system)/);
  if (m) return m[1] as Theme;
  try {
    // carried over from the localStorage setting used before the cookie
    return (localStorage.getItem("theme") as Theme) || "system";
  } catch {
    return "system";
  }
}

/* ── Dark‑mode-first theme variables ─────────────────────────────────────── */
function setDarkThemeVariables() {
  const html = document.documentElement;
  if (html.classList.contains("dark")) return; // already set
  html.style.setProperty("--bg", "#0F172A");        /* slate-900 */
  html.style.setProperty("--bg-subtle", "#1E293B"); /* slate-800 */
  html.style.setProperty("--card", "#1E293B");      /* slate-800 */
  html.style.setProperty("--card-subtle", "#0F172A"); /* slate-900 */
  html.style.setProperty("--fg", "#F8FAFC");        /* slate-100 */
  html.style.setProperty("--muted", "#94A3B8");     /* slate-400 */
  html.style.setProperty("--primary", "#3B82F6");   /* sky-500 */
  html.style.setProperty("--primary-hover", "#2563EB"); /* sky-600 */
  html.style.setProperty("--accent", "#60A5FA");    /* sky-400 */
  html.style.setProperty("--border", "#334155");    /* slate-600 */
}

function removeDarkThemeVariables() {
  const html = document.documentElement;
  html.style.removeProperty("--bg");
  html.style.removeProperty("--bg-subtle");
  html.style.removeProperty("--card");
  html.style.removeProperty("--card-subtle");
  html.style.removeProperty("--fg");
  html.style.removeProperty("--muted");
  html.style.removeProperty("--primary");
  html.style.removeProperty("--primary-hover");
  html.style.removeProperty("--accent");
  html.style.removeProperty("--border");
}

function isSystemDark() {
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

export function useTheme() {
  const [theme, setThemeState] = useState<Theme>("system");
  const [resolvedTheme, setResolved] = useState<"light" | "dark">("light");
  useEffect(() => {
    const t = storedTheme();
    setThemeState(t);
    setResolved(apply(t));
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => {
      const newTheme = apply(storedTheme());
      setResolved(newTheme);
      // apply dynamic variables when entering/leaving dark
      if (newTheme === "dark") setDarkThemeVariables();
      else removeDarkThemeVariables();
    };
    mq.addEventListener("change", onChange);
    window.addEventListener("op-theme", onChange);
    return () => {
      mq.removeEventListener("change", onChange);
      window.removeEventListener("op-theme", onChange);
    };
  }, []);
  const setTheme = (t: Theme) => {
    try {
      localStorage.setItem("theme", t);
    } catch {}
    setThemeState(t);
    setResolved(apply(t));
    window.dispatchEvent(new Event("op-theme"));
  };
  return { theme, resolvedTheme, setTheme };
}