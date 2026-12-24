import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  createEmptyMeditatorLibrary,
  exportMeditatorLibraryJson,
  mergeImportedMeditatorLibrary,
  movePlaylistItem,
  resolveOrderedLibraryIds,
  resolvePlaylistIds,
  toggleFavoriteRecord,
  upsertMeditatorNote,
} from "./meditatorLibrary.ts";

describe("meditatorLibrary favorites and personal notes", () => {
  it("toggles favorites on and off deterministically", () => {
    const initial = createEmptyMeditatorLibrary();
    const added = toggleFavoriteRecord(
      initial,
      "Aung Thu Kha::Aung Thu Kha::001",
      "2026-12-21T01:00:00.000Z"
    );
    assert.equal(
      added.favorites["Aung Thu Kha::Aung Thu Kha::001"],
      "2026-12-21T01:00:00.000Z"
    );

    const removed = toggleFavoriteRecord(
      added,
      "Aung Thu Kha::Aung Thu Kha::001",
      "2026-12-21T02:00:00.000Z"
    );
    assert.equal(
      removed.favorites["Aung Thu Kha::Aung Thu Kha::001"],
      undefined
    );
  });

  it("saves personal notes and removes the entry when cleared to whitespace", () => {
    const initial = createEmptyMeditatorLibrary();
    const withNote = upsertMeditatorNote(
      initial,
      "Aung Thu Kha::Aung Thu Kha::004",
      "Chú ý phần quán thọ khi hành thiền ngồi.",
      "2026-12-21T01:15:00.000Z"
    );
    assert.equal(
      withNote.notes["Aung Thu Kha::Aung Thu Kha::004"]?.content,
      "Chú ý phần quán thọ khi hành thiền ngồi."
    );

    const cleared = upsertMeditatorNote(
      withNote,
      "Aung Thu Kha::Aung Thu Kha::004",
      "   \n  "
    );
    assert.equal(cleared.notes["Aung Thu Kha::Aung Thu Kha::004"], undefined);
  });

  it("preserves explicit playlist order and supports moving tracks up and down", () => {
    let state = createEmptyMeditatorLibrary();
    state = toggleFavoriteRecord(state, "disc-1", "2026-12-21T01:00:00.000Z");
    state = toggleFavoriteRecord(state, "disc-2", "2026-12-21T02:00:00.000Z");
    state = toggleFavoriteRecord(state, "disc-3", "2026-12-21T03:00:00.000Z");
    assert.deepEqual(resolveOrderedLibraryIds(state), [
      "disc-1",
      "disc-2",
      "disc-3",
    ]);

    state = movePlaylistItem(state, "disc-3", "up");
    assert.deepEqual(resolveOrderedLibraryIds(state), [
      "disc-1",
      "disc-3",
      "disc-2",
    ]);

    state = movePlaylistItem(state, "disc-1", "down");
    assert.deepEqual(resolveOrderedLibraryIds(state), [
      "disc-3",
      "disc-1",
      "disc-2",
    ]);

    // Boundary moves are safe no-ops
    state = movePlaylistItem(state, "disc-3", "up");
    state = movePlaylistItem(state, "disc-2", "down");
    assert.deepEqual(resolveOrderedLibraryIds(state), [
      "disc-3",
      "disc-1",
      "disc-2",
    ]);
  });

  it("keeps talks that only have a note out of the playlist", () => {
    let state = createEmptyMeditatorLibrary();
    state = toggleFavoriteRecord(state, "a", "2026-12-21T01:00:00.000Z");
    state = toggleFavoriteRecord(state, "b", "2026-12-21T02:00:00.000Z");
    state = toggleFavoriteRecord(state, "c", "2026-12-21T03:00:00.000Z");
    state = upsertMeditatorNote(state, "b", "note", "2026-12-21T04:00:00.000Z");
    state = toggleFavoriteRecord(state, "b", "2026-12-21T05:00:00.000Z");
    assert.deepEqual(resolvePlaylistIds(state), ["a", "c"]);
    assert.ok(state.notes.b);

    // One press moves past the hidden note-only talk instead of appearing to do nothing.
    state = movePlaylistItem(state, "c", "up");
    assert.deepEqual(resolvePlaylistIds(state), ["c", "a"]);
    assert.ok(resolveOrderedLibraryIds(state).includes("b"));
  });

  it("exports and merges imported backups without losing newer local notes", () => {
    let base = createEmptyMeditatorLibrary();
    base = toggleFavoriteRecord(base, "disc-1", "2026-12-20T00:00:00.000Z");
    base = upsertMeditatorNote(
      base,
      "disc-1",
      "Newer local note",
      "2026-12-21T10:00:00.000Z"
    );

    let incoming = createEmptyMeditatorLibrary();
    incoming = toggleFavoriteRecord(
      incoming,
      "disc-1",
      "2026-12-19T00:00:00.000Z"
    );
    incoming = toggleFavoriteRecord(
      incoming,
      "disc-2",
      "2026-12-19T00:00:00.000Z"
    );
    incoming = upsertMeditatorNote(
      incoming,
      "disc-1",
      "Older backup note",
      "2026-12-19T10:00:00.000Z"
    );
    incoming = upsertMeditatorNote(
      incoming,
      "disc-2",
      "Imported note for disc-2",
      "2026-12-20T10:00:00.000Z"
    );

    const exported = exportMeditatorLibraryJson(incoming);
    const merged = mergeImportedMeditatorLibrary(base, exported);

    assert.equal(merged.ok, true);
    if (!merged.ok) return;
    assert.equal(merged.addedFavorites, 1);
    assert.equal(merged.updatedNotes, 1);
    assert.equal(merged.state.notes["disc-1"]?.content, "Newer local note");
    assert.equal(
      merged.state.notes["disc-2"]?.content,
      "Imported note for disc-2"
    );
    assert.ok(merged.state.favorites["disc-1"]);
    assert.ok(merged.state.favorites["disc-2"]);
    assert.deepEqual(merged.state.playlistOrder, ["disc-1", "disc-2"]);
  });

  it("rejects malformed or unrelated JSON on import", () => {
    const base = createEmptyMeditatorLibrary();
    assert.equal(mergeImportedMeditatorLibrary(base, "not-json").ok, false);
    assert.equal(
      mergeImportedMeditatorLibrary(base, JSON.stringify({ hello: "world" }))
        .ok,
      false
    );
  });
});
