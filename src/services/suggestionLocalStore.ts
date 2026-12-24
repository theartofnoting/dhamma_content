import {
  recoverLegacySuggestions,
  sanitizeSuggestionList,
  type TextSuggestion,
} from "../shared/burmeseSuggestions";
import type { DraftSegment } from "../shared/burmeseEditingPortal";

/** Browser storage for `/burmese_editing`: unsent drafts and a cache of the shared list. */
const DRAFT_PREFIX = "vb-burmese-editing-v2::";
const LEGACY_PREFIX = "vb-burmese-editing-v1::";
const CACHE_PREFIX = "vb-burmese-suggestions::";
const AUTHOR_KEY = "vb-editing-author";
const DEVICE_KEY = "vb-editing-device";

function read(key: string): unknown {
  try {
    return JSON.parse(window.localStorage.getItem(key) ?? "null");
  } catch {
    return null;
  }
}

function write(key: string, value: unknown): boolean {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function loadDrafts(path: string): TextSuggestion[] {
  return sanitizeSuggestionList(read(DRAFT_PREFIX + path));
}

export function saveDrafts(path: string, drafts: readonly TextSuggestion[]): boolean {
  if (drafts.length > 0) return write(DRAFT_PREFIX + path, drafts);
  try {
    window.localStorage.removeItem(DRAFT_PREFIX + path);
  } catch {
    // Storage disabled: nothing was saved either.
  }
  return true;
}

/** Moves suggestions saved by the first version of the page into the unsent drafts. */
export function migrateLegacyDrafts(
  path: string,
  legacyKey: string,
  segments: readonly DraftSegment[]
): TextSuggestion[] {
  const drafts = loadDrafts(path);
  const legacy = read(LEGACY_PREFIX + legacyKey);
  if (!legacy) return drafts;
  const known = new Set(drafts.map((d) => d.id));
  const merged = [
    ...drafts,
    ...recoverLegacySuggestions(segments, legacy).filter((s) => !known.has(s.id)),
  ];
  if (saveDrafts(path, merged)) window.localStorage.removeItem(LEGACY_PREFIX + legacyKey);
  return merged;
}

export interface SuggestionCache {
  /** Newest server timestamp received; the next visit only asks for what came later. */
  syncedMs: number;
  items: TextSuggestion[];
}

const cacheKey = (uid: string, path: string) => `${CACHE_PREFIX}${uid}::${path}`;

export function loadCache(uid: string, path: string): SuggestionCache {
  const raw = read(cacheKey(uid, path)) as { syncedMs?: unknown; items?: unknown } | null;
  const items = sanitizeSuggestionList(raw?.items);
  const syncedMs = typeof raw?.syncedMs === "number" && items.length > 0 ? raw.syncedMs : 0;
  return { syncedMs, items: syncedMs ? items : [] };
}

export function saveCache(uid: string, path: string, cache: SuggestionCache): void {
  write(cacheKey(uid, path), cache);
}

/** Other people's names must not stay on a shared phone after signing out. */
export function clearCaches(): void {
  try {
    for (const key of Object.keys(window.localStorage)) {
      if (key.startsWith(CACHE_PREFIX)) window.localStorage.removeItem(key);
    }
  } catch {
    // Storage disabled.
  }
}

export function loadAuthorName(): string {
  try {
    const name = window.localStorage.getItem(AUTHOR_KEY)?.trim() ?? "";
    return name === "Yogi Demo" ? "" : name;
  } catch {
    return "";
  }
}

export function saveAuthorName(name: string): void {
  try {
    window.localStorage.setItem(AUTHOR_KEY, name);
  } catch {
    // Storage disabled.
  }
}

export function getDeviceId(): string {
  try {
    const known = window.localStorage.getItem(DEVICE_KEY);
    if (known && /^file-[a-z0-9]+$/.test(known)) return known;
    const next = `file-${Math.random().toString(36).slice(2, 12)}`;
    window.localStorage.setItem(DEVICE_KEY, next);
    return next;
  } catch {
    return "file-unknown";
  }
}
