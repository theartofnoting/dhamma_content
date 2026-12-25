/**
 * Dual-theme ("Sương Trúc" Light / "Áo Y Nâu" Robe Brown Dark) manager.
 * Zero-server, persisted cleanly in localStorage with prefers-color-scheme fallback.
 */

export type ThemeMode = "light" | "dark";

export const THEME_STORAGE_KEY = "vipassana_theme_v1";
export const LIGHT_THEME_COLOR = "#ffffff";
export const DARK_THEME_COLOR = "#271913";

export function normalizeThemeMode(raw: unknown): ThemeMode | null {
  if (raw === "dark" || raw === "light") return raw;
  return null;
}

export function resolveInitialTheme(params: {
  storedValue: string | null;
  systemPrefersDark: boolean;
}): ThemeMode {
  const saved = normalizeThemeMode(params.storedValue);
  if (saved) return saved;
  return params.systemPrefersDark ? "dark" : "light";
}

export function toggleThemeMode(current: ThemeMode): ThemeMode {
  return current === "dark" ? "light" : "dark";
}

export function loadInitialTheme(): ThemeMode {
  if (typeof window === "undefined") return "light";
  let storedValue: string | null = null;
  try {
    storedValue = window.localStorage.getItem(THEME_STORAGE_KEY);
  } catch {
    storedValue = null;
  }
  const systemPrefersDark =
    typeof window.matchMedia === "function"
      ? window.matchMedia("(prefers-color-scheme: dark)").matches
      : false;
  return resolveInitialTheme({ storedValue, systemPrefersDark });
}

export function applyThemeToDocument(theme: ThemeMode): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  if (theme === "dark") {
    root.classList.add("dark");
    root.style.colorScheme = "dark";
  } else {
    root.classList.remove("dark");
    root.style.colorScheme = "light";
  }

  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute(
      "content",
      theme === "dark" ? DARK_THEME_COLOR : LIGHT_THEME_COLOR
    );
  }
}

export function saveThemeMode(theme: ThemeMode): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore storage quota errors
  }
}
