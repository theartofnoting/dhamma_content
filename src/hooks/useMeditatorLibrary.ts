import { useCallback, useEffect, useState } from "react";
import type { DeletedNote } from "../components/NoteUndoToast";
import {
  loadMeditatorLibrary,
  movePlaylistItem,
  saveMeditatorLibrary,
  toggleFavoriteRecord,
  upsertMeditatorNote,
  type MeditatorLibraryState,
} from "../utils/meditatorLibrary";

/** Favorites and private notes, stored in this browser only. */
export function useMeditatorLibrary() {
  const [meditatorLibrary, setMeditatorLibrary] =
    useState<MeditatorLibraryState>(() => loadMeditatorLibrary());
  const [deletedNote, setDeletedNote] = useState<DeletedNote | null>(null);

  useEffect(() => {
    saveMeditatorLibrary(meditatorLibrary);
  }, [meditatorLibrary]);

  const handleToggleFavorite = useCallback((recordId: string) => {
    setMeditatorLibrary((prev) => toggleFavoriteRecord(prev, recordId));
  }, []);

  const handleMovePlaylistItem = useCallback(
    (recordId: string, direction: "up" | "down") => {
      setMeditatorLibrary((prev) =>
        movePlaylistItem(prev, recordId, direction)
      );
    },
    []
  );

  const handleSavePersonalNote = useCallback(
    (recordId: string, content: string) => {
      setMeditatorLibrary((prev) =>
        upsertMeditatorNote(prev, recordId, content)
      );
    },
    []
  );

  const handleClearPersonalNote = useCallback(
    (recordId: string) => {
      const note = meditatorLibrary.notes[recordId];
      if (!note) return;
      setDeletedNote({ recordId, content: note.content, at: Date.now() });
      setMeditatorLibrary((prev) => upsertMeditatorNote(prev, recordId, ""));
    },
    [meditatorLibrary.notes]
  );

  const handleUndoClearNote = useCallback(() => {
    if (!deletedNote) return;
    setMeditatorLibrary((prev) => {
      // Keep anything written since the deletion.
      const written = prev.notes[deletedNote.recordId]?.content;
      return upsertMeditatorNote(
        prev,
        deletedNote.recordId,
        written ? `${deletedNote.content}\n${written}` : deletedNote.content
      );
    });
    setDeletedNote(null);
  }, [deletedNote]);

  const dismissDeletedNote = useCallback(() => setDeletedNote(null), []);

  return {
    meditatorLibrary,
    setMeditatorLibrary,
    deletedNote,
    handleToggleFavorite,
    handleMovePlaylistItem,
    handleSavePersonalNote,
    handleClearPersonalNote,
    handleUndoClearNote,
    dismissDeletedNote,
  };
}
