import { useSyncExternalStore } from "react";

const key = "ddyidc-theme";
const eventName = "ddyidc:theme-change";
type Theme = "light" | "dark";

// The console, the admin and the sales desk offer a dark theme. The public site does not:
// its pages are light by design, so nothing here may run on import — otherwise a marketing
// or ordering page would inherit whatever the visitor last chose inside the user centre.
// Entries that want the theme call initTheme() once at bootstrap.
let initialized = false;

function preference(): Theme | null {
  try {
    const value = localStorage.getItem(key);
    return value === "dark" || value === "light" ? value : null;
  } catch { return null; }
}
function resolve(): Theme {
  return preference() ?? (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
}
function apply(theme: Theme) {
  document.documentElement.dataset.mode = theme;
  window.dispatchEvent(new Event(eventName));
}

export function initTheme() {
  if (initialized) return;
  initialized = true;
  apply(resolve());
  const system = window.matchMedia("(prefers-color-scheme: dark)");
  system.addEventListener("change", () => {
    if (!preference()) apply(resolve());
  });
  window.addEventListener("storage", (event) => {
    if (event.key === key || event.key === null) apply(resolve());
  });
}

function subscribe(listener: () => void) {
  window.addEventListener(eventName, listener);
  return () => window.removeEventListener(eventName, listener);
}

export function useTheme() {
  const theme = useSyncExternalStore(subscribe, () => (document.documentElement.dataset.mode as Theme) ?? "light");
  return {
    theme,
    toggleTheme: () => {
      const next = theme === "dark" ? "light" : "dark";
      try { localStorage.setItem(key, next); } catch { /* The current tab still works without storage. */ }
      apply(next);
    },
  };
}
