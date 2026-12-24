export interface MeditatorNote {
  content: string;
  updatedAt: string;
}

export interface MeditatorLibraryState {
  version: 1;
  favorites: Record<string, string>;
  notes: Record<string, MeditatorNote>;
  playlistOrder?: string[];
}

export const MEDITATOR_LIBRARY_STORAGE_KEY =
  "vipassana_bhavana_meditator_library_v1";

export function createEmptyMeditatorLibrary(): MeditatorLibraryState {
  return {
    version: 1,
    favorites: {},
    notes: {},
    playlistOrder: [],
  };
}

function normalizePlaylistOrder(
  rawOrder: unknown,
  favorites: Record<string, string>,
  notes: Record<string, MeditatorNote>
): string[] {
  const validIds = new Set<string>([
    ...Object.keys(favorites),
    ...Object.keys(notes),
  ]);
  const seen = new Set<string>();
  const ordered: string[] = [];

  if (Array.isArray(rawOrder)) {
    for (const item of rawOrder) {
      if (typeof item !== "string") continue;
      const clean = item.trim();
      if (!clean || !validIds.has(clean) || seen.has(clean)) continue;
      seen.add(clean);
      ordered.push(clean);
    }
  }

  // Append any remaining IDs sorted by most recent saved/updated time
  const remaining = Array.from(validIds)
    .filter((id) => !seen.has(id))
    .sort((a, b) => {
      const aTime = Math.max(
        favorites[a] ? Date.parse(favorites[a]) || 0 : 0,
        notes[a]?.updatedAt ? Date.parse(notes[a].updatedAt) || 0 : 0
      );
      const bTime = Math.max(
        favorites[b] ? Date.parse(favorites[b]) || 0 : 0,
        notes[b]?.updatedAt ? Date.parse(notes[b].updatedAt) || 0 : 0
      );
      return bTime - aTime;
    });

  return [...ordered, ...remaining];
}

function sanitizeMeditatorLibrary(raw: unknown): MeditatorLibraryState {
  const empty = createEmptyMeditatorLibrary();
  if (!raw || typeof raw !== "object") return empty;
  const obj = raw as Record<string, unknown>;

  const favorites: Record<string, string> = {};
  if (obj.favorites && typeof obj.favorites === "object") {
    for (const [id, savedAt] of Object.entries(
      obj.favorites as Record<string, unknown>
    )) {
      const cleanId = id.trim();
      if (!cleanId) continue;
      if (typeof savedAt === "string" && savedAt.trim()) {
        favorites[cleanId] = savedAt;
      } else if (savedAt === true) {
        favorites[cleanId] = new Date().toISOString();
      }
    }
  }

  const notes: Record<string, MeditatorNote> = {};
  if (obj.notes && typeof obj.notes === "object") {
    for (const [id, value] of Object.entries(
      obj.notes as Record<string, unknown>
    )) {
      const cleanId = id.trim();
      if (!cleanId || !value || typeof value !== "object") continue;
      const noteObj = value as Record<string, unknown>;
      if (typeof noteObj.content !== "string") continue;
      if (!noteObj.content.trim()) continue;
      notes[cleanId] = {
        content: noteObj.content.slice(0, 20_000),
        updatedAt:
          typeof noteObj.updatedAt === "string" && noteObj.updatedAt.trim()
            ? noteObj.updatedAt
            : new Date().toISOString(),
      };
    }
  }

  return {
    version: 1,
    favorites,
    notes,
    playlistOrder: normalizePlaylistOrder(obj.playlistOrder, favorites, notes),
  };
}

export function resolveOrderedLibraryIds(
  state: MeditatorLibraryState
): string[] {
  return normalizePlaylistOrder(state.playlistOrder, state.favorites, state.notes);
}

/** The playlist holds hearted talks only; a private note alone never adds a talk to it. */
export function resolvePlaylistIds(state: MeditatorLibraryState): string[] {
  return resolveOrderedLibraryIds(state).filter((id) => state.favorites[id]);
}

export function loadMeditatorLibrary(): MeditatorLibraryState {
  if (typeof window === "undefined") return createEmptyMeditatorLibrary();
  try {
    const raw = window.localStorage.getItem(MEDITATOR_LIBRARY_STORAGE_KEY);
    if (!raw) return createEmptyMeditatorLibrary();
    return sanitizeMeditatorLibrary(JSON.parse(raw));
  } catch {
    return createEmptyMeditatorLibrary();
  }
}

export function saveMeditatorLibrary(state: MeditatorLibraryState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      MEDITATOR_LIBRARY_STORAGE_KEY,
      JSON.stringify(state)
    );
  } catch {
    // Ignore storage quota or private-mode errors gracefully
  }
}

export function toggleFavoriteRecord(
  state: MeditatorLibraryState,
  recordId: string,
  nowIso = new Date().toISOString()
): MeditatorLibraryState {
  const cleanId = recordId.trim();
  if (!cleanId) return state;

  const nextFavorites = { ...state.favorites };
  const currentOrder = resolveOrderedLibraryIds(state);
  let nextOrder: string[];

  if (nextFavorites[cleanId]) {
    delete nextFavorites[cleanId];
    nextOrder = state.notes[cleanId]
      ? currentOrder
      : currentOrder.filter((id) => id !== cleanId);
  } else {
    nextFavorites[cleanId] = nowIso;
    nextOrder = currentOrder.includes(cleanId)
      ? currentOrder
      : [...currentOrder, cleanId];
  }

  return {
    ...state,
    favorites: nextFavorites,
    playlistOrder: normalizePlaylistOrder(nextOrder, nextFavorites, state.notes),
  };
}

export function upsertMeditatorNote(
  state: MeditatorLibraryState,
  recordId: string,
  content: string,
  nowIso = new Date().toISOString()
): MeditatorLibraryState {
  const cleanId = recordId.trim();
  if (!cleanId) return state;

  const nextNotes = { ...state.notes };
  const currentOrder = resolveOrderedLibraryIds(state);
  let nextOrder = currentOrder;

  if (!content.trim()) {
    delete nextNotes[cleanId];
    if (!state.favorites[cleanId]) {
      nextOrder = currentOrder.filter((id) => id !== cleanId);
    }
  } else {
    nextNotes[cleanId] = {
      content: content.slice(0, 20_000),
      updatedAt: nowIso,
    };
    if (!currentOrder.includes(cleanId)) {
      nextOrder = [...currentOrder, cleanId];
    }
  }

  return {
    ...state,
    notes: nextNotes,
    playlistOrder: normalizePlaylistOrder(nextOrder, state.favorites, nextNotes),
  };
}

export function movePlaylistItem(
  state: MeditatorLibraryState,
  recordId: string,
  direction: "up" | "down"
): MeditatorLibraryState {
  const playlist = resolvePlaylistIds(state);
  const idx = playlist.indexOf(recordId);
  if (idx < 0) return state;

  const targetIdx = direction === "up" ? idx - 1 : idx + 1;
  if (targetIdx < 0 || targetIdx >= playlist.length) return state;

  [playlist[idx], playlist[targetIdx]] = [playlist[targetIdx], playlist[idx]];
  const noteOnlyIds = resolveOrderedLibraryIds(state).filter(
    (id) => !state.favorites[id]
  );

  return {
    ...state,
    playlistOrder: [...playlist, ...noteOnlyIds],
  };
}

export function exportMeditatorLibraryJson(
  state: MeditatorLibraryState
): string {
  return JSON.stringify(
    {
      version: 1,
      exportedAt: new Date().toISOString(),
      favorites: state.favorites,
      notes: state.notes,
      playlistOrder: resolveOrderedLibraryIds(state),
    },
    null,
    2
  );
}

export function mergeImportedMeditatorLibrary(
  current: MeditatorLibraryState,
  rawJson: string
): {
  ok: true;
  state: MeditatorLibraryState;
  addedFavorites: number;
  updatedNotes: number;
} | {
  ok: false;
} {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { ok: false };
  }

  if (
    !parsed ||
    typeof parsed !== "object" ||
    (!("favorites" in parsed) && !("notes" in parsed))
  ) {
    return { ok: false };
  }

  const imported = sanitizeMeditatorLibrary(parsed);
  const nextFavorites = { ...current.favorites };
  let addedFavorites = 0;
  for (const [id, savedAt] of Object.entries(imported.favorites)) {
    if (!nextFavorites[id]) {
      addedFavorites += 1;
      nextFavorites[id] = savedAt;
    }
  }

  const nextNotes = { ...current.notes };
  let updatedNotes = 0;
  for (const [id, note] of Object.entries(imported.notes)) {
    const existing = nextNotes[id];
    if (!existing) {
      nextNotes[id] = note;
      updatedNotes += 1;
    } else if (existing.content !== note.content) {
      const existingTs = Date.parse(existing.updatedAt) || 0;
      const incomingTs = Date.parse(note.updatedAt) || 0;
      if (incomingTs >= existingTs) {
        nextNotes[id] = note;
        updatedNotes += 1;
      }
    }
  }

  const mergedOrder = normalizePlaylistOrder(
    [
      ...resolveOrderedLibraryIds(current),
      ...resolveOrderedLibraryIds(imported),
    ],
    nextFavorites,
    nextNotes
  );

  return {
    ok: true,
    state: {
      version: 1,
      favorites: nextFavorites,
      notes: nextNotes,
      playlistOrder: mergedOrder,
    },
    addedFavorites,
    updatedNotes,
  };
}
