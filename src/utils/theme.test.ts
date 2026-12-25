import fs from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import {
  DARK_THEME_COLOR,
  LIGHT_THEME_COLOR,
  normalizeThemeMode,
  resolveInitialTheme,
  toggleThemeMode,
} from "./theme";

test("normalizeThemeMode accepts only valid light/dark values", () => {
  assert.equal(normalizeThemeMode("dark"), "dark");
  assert.equal(normalizeThemeMode("light"), "light");
  assert.equal(normalizeThemeMode("sepia"), null);
  assert.equal(normalizeThemeMode(null), null);
});

test("resolveInitialTheme prefers saved preference over system media query", () => {
  assert.equal(
    resolveInitialTheme({ storedValue: "dark", systemPrefersDark: false }),
    "dark"
  );
  assert.equal(
    resolveInitialTheme({ storedValue: "light", systemPrefersDark: true }),
    "light"
  );
  assert.equal(
    resolveInitialTheme({ storedValue: null, systemPrefersDark: true }),
    "dark"
  );
  assert.equal(
    resolveInitialTheme({ storedValue: null, systemPrefersDark: false }),
    "light"
  );
});

test("toggleThemeMode switches cleanly between light and dark", () => {
  assert.equal(toggleThemeMode("light"), "dark");
  assert.equal(toggleThemeMode("dark"), "light");
});

test("theme-color constants match the light and dark canvas", () => {
  assert.equal(LIGHT_THEME_COLOR, "#ffffff");
  assert.equal(DARK_THEME_COLOR, "#f3f2ed");
  // The dark theme is the robe-brown version as it was live; its colours are not to be retouched.
  const css = fs.readFileSync(new URL("../index.css", import.meta.url), "utf8");
  const dark = css.slice(css.indexOf(".dark {"));
  assert.match(dark, /--bg-canvas: #f3f2ed;/);
  assert.match(dark, /--accent: #803c29;/);
});

test("public/theme-init.js stays synced with LIGHT_THEME_COLOR and DARK_THEME_COLOR", () => {
  const initSrc = fs.readFileSync(
    new URL("../../public/theme-init.js", import.meta.url),
    "utf8"
  );
  assert.ok(
    initSrc.includes(LIGHT_THEME_COLOR),
    `public/theme-init.js must include LIGHT_THEME_COLOR (${LIGHT_THEME_COLOR})`
  );
  assert.ok(
    initSrc.includes(DARK_THEME_COLOR),
    `public/theme-init.js must include DARK_THEME_COLOR (${DARK_THEME_COLOR})`
  );
});
