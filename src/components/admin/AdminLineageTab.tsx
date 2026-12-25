import {
  BookMarked,
  Edit3,
  Loader2,
  Plus,
  Save,
  Trash2,
  X,
} from "lucide-react";
import { useState, type FormEvent } from "react";
import type { DiscourseRecord } from "../../data/lectures";
import { cascadeTaxonomyRenameInArchive } from "../../shared/taxonomy";
import { isSafeHttpUrl } from "../../shared/validation";
import type {
  ArchiveStoreData,
  BookResource,
  LineageProfile,
  SayadawProfile,
} from "../../types/archive";
import { createId } from "../../utils/helpers";

interface AdminLineageTabProps {
  archive: ArchiveStoreData;
  allDiscourses: DiscourseRecord[];
  allPracticeGuides: DiscourseRecord[];
  onPersistArchive: (
    nextArchive: ArchiveStoreData,
    commitMessage: string
  ) => Promise<void>;
  onNotify: (kind: "success" | "error", message: string) => void;
}

export function AdminLineageTab({
  archive,
  allDiscourses,
  allPracticeGuides,
  onPersistArchive,
  onNotify,
}: AdminLineageTabProps) {
  const [isSaving, setIsSaving] = useState(false);

  // Lineage editor state
  const [editingLineageId, setEditingLineageId] = useState<string | null>(null);
  const [lineageForm, setLineageForm] = useState({
    name: "",
    descVi: "",
    descEn: "",
    descMy: "",
    coverImage: "",
  });
  const [confirmDeleteLineage, setConfirmDeleteLineage] =
    useState<LineageProfile | null>(null);

  // Sayadaw editor state
  const [editingSayadawId, setEditingSayadawId] = useState<string | null>(null);
  const [sayadawForm, setSayadawForm] = useState({
    lineageId: "",
    name: "",
    honorific: "",
    monastery: "",
    bioVi: "",
    bioEn: "",
    bioMy: "",
    portraitImage: "",
    books: [] as BookResource[],
  });
  const [newBook, setNewBook] = useState({
    title: "",
    url: "",
    language: "viet" as "burm" | "eng" | "viet" | "pali",
  });
  const [bookError, setBookError] = useState<string | null>(null);
  const [confirmDeleteSayadaw, setConfirmDeleteSayadaw] =
    useState<SayadawProfile | null>(null);

  const openNewLineage = () => {
    setEditingLineageId("new");
    setLineageForm({
      name: "",
      descVi: "",
      descEn: "",
      descMy: "",
      coverImage: "",
    });
  };

  const openEditLineage = (lin: LineageProfile) => {
    setEditingLineageId(lin.id);
    setLineageForm({
      name: lin.name,
      descVi: lin.description.vi || "",
      descEn: lin.description.en || "",
      descMy: lin.description.my || "",
      coverImage: lin.coverImage || "",
    });
  };

  const handleSaveLineage = async (e: FormEvent) => {
    e.preventDefault();
    const cleanName = lineageForm.name.trim();
    if (!cleanName) {
      onNotify("error", "Please enter a lineage name.");
      return;
    }

    setIsSaving(true);
    try {
      const existing = archive.lineages.find((l) => l.id === editingLineageId);
      const nextItem: LineageProfile = {
        id: existing ? existing.id : createId("lineage"),
        name: cleanName,
        description: {
          vi: lineageForm.descVi.trim() || undefined,
          en: lineageForm.descEn.trim() || undefined,
          my: lineageForm.descMy.trim() || undefined,
        },
        coverImage: lineageForm.coverImage.trim() || existing?.coverImage,
      };

      const nextLineages = existing
        ? archive.lineages.map((l) => (l.id === existing.id ? nextItem : l))
        : [...archive.lineages, nextItem];

      const cascaded =
        existing &&
        existing.name.trim().toLowerCase() !== cleanName.toLowerCase()
          ? cascadeTaxonomyRenameInArchive({
              archive,
              kind: "lineage",
              entityId: existing.id,
              oldName: existing.name,
              newName: cleanName,
              allDiscourses,
              allPracticeGuides,
            })
          : {
              discourseMeta: archive.discourseMeta,
              practiceMeta: archive.practiceMeta ?? {},
              events: archive.events,
            };

      await onPersistArchive(
        {
          ...archive,
          lineages: nextLineages,
          discourseMeta: cascaded.discourseMeta,
          practiceMeta: cascaded.practiceMeta,
          events: cascaded.events,
        },
        `${existing ? "Update" : "Add"} lineage: ${cleanName}`
      );
      setEditingLineageId(null);
      onNotify("success", `Lineage "${cleanName}" saved.`);
    } catch (err) {
      onNotify(
        "error",
        err instanceof Error ? err.message : "Failed to save lineage."
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteLineage = async () => {
    if (!confirmDeleteLineage) return;
    setIsSaving(true);
    try {
      const nextLineages = archive.lineages.filter(
        (l) => l.id !== confirmDeleteLineage.id
      );
      await onPersistArchive(
        { ...archive, lineages: nextLineages },
        `Remove lineage: ${confirmDeleteLineage.name}`
      );
      setConfirmDeleteLineage(null);
      onNotify("success", `Lineage "${confirmDeleteLineage.name}" removed.`);
    } catch (err) {
      onNotify(
        "error",
        err instanceof Error ? err.message : "Failed to delete lineage."
      );
    } finally {
      setIsSaving(false);
    }
  };

  const openNewSayadaw = () => {
    setEditingSayadawId("new");
    setBookError(null);
    setNewBook({ title: "", url: "", language: "viet" });
    setSayadawForm({
      lineageId: archive.lineages[0]?.id || "",
      name: "",
      honorific: "",
      monastery: "",
      bioVi: "",
      bioEn: "",
      bioMy: "",
      portraitImage: "",
      books: [],
    });
  };

  const openEditSayadaw = (s: SayadawProfile) => {
    setEditingSayadawId(s.id);
    setBookError(null);
    setNewBook({ title: "", url: "", language: "viet" });
    setSayadawForm({
      lineageId: s.lineageId || archive.lineages[0]?.id || "",
      name: s.name,
      honorific: s.honorific || "",
      monastery: s.monastery || "",
      bioVi: s.bio.vi || "",
      bioEn: s.bio.en || "",
      bioMy: s.bio.my || "",
      portraitImage: s.portraitImage || "",
      books: [...s.books],
    });
  };

  const handleAddBook = () => {
    setBookError(null);
    const title = newBook.title.trim();
    const url = newBook.url.trim();
    if (!title) {
      setBookError("Please enter a book title.");
      return;
    }
    if (url && !isSafeHttpUrl(url)) {
      setBookError("Book link must start with https:// or http://.");
      return;
    }
    setSayadawForm((prev) => ({
      ...prev,
      books: [
        ...prev.books,
        {
          id: createId("book"),
          title,
          url,
          language: newBook.language,
        },
      ],
    }));
    setNewBook({ title: "", url: "", language: "viet" });
  };

  const handleSaveSayadaw = async (e: FormEvent) => {
    e.preventDefault();
    const cleanName = sayadawForm.name.trim();
    if (!cleanName) {
      onNotify("error", "Please enter a Sayadaw or teacher name.");
      return;
    }

    setIsSaving(true);
    try {
      const existing = archive.sayadaws.find((s) => s.id === editingSayadawId);
      const nextItem: SayadawProfile = {
        id: existing ? existing.id : createId("sayadaw"),
        lineageId: sayadawForm.lineageId || archive.lineages[0]?.id || "",
        name: cleanName,
        honorific: sayadawForm.honorific.trim() || undefined,
        monastery: sayadawForm.monastery.trim() || undefined,
        bio: {
          vi: sayadawForm.bioVi.trim() || undefined,
          en: sayadawForm.bioEn.trim() || undefined,
          my: sayadawForm.bioMy.trim() || undefined,
        },
        portraitImage:
          sayadawForm.portraitImage.trim() || existing?.portraitImage,
        books: sayadawForm.books,
      };

      const nextSayadaws = existing
        ? archive.sayadaws.map((s) => (s.id === existing.id ? nextItem : s))
        : [...archive.sayadaws, nextItem];

      const cascaded =
        existing &&
        existing.name.trim().toLowerCase() !== cleanName.toLowerCase()
          ? cascadeTaxonomyRenameInArchive({
              archive,
              kind: "sayadaw",
              entityId: existing.id,
              oldName: existing.name,
              newName: cleanName,
              allDiscourses,
              allPracticeGuides,
            })
          : {
              discourseMeta: archive.discourseMeta,
              practiceMeta: archive.practiceMeta ?? {},
              events: archive.events,
            };

      await onPersistArchive(
        {
          ...archive,
          sayadaws: nextSayadaws,
          discourseMeta: cascaded.discourseMeta,
          practiceMeta: cascaded.practiceMeta,
          events: cascaded.events,
        },
        `${existing ? "Update" : "Add"} Sayadaw: ${cleanName}`
      );
      setEditingSayadawId(null);
      onNotify("success", `Sayadaw profile "${cleanName}" saved.`);
    } catch (err) {
      onNotify(
        "error",
        err instanceof Error ? err.message : "Failed to save Sayadaw profile."
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteSayadaw = async () => {
    if (!confirmDeleteSayadaw) return;
    setIsSaving(true);
    try {
      const nextSayadaws = archive.sayadaws.filter(
        (s) => s.id !== confirmDeleteSayadaw.id
      );
      await onPersistArchive(
        { ...archive, sayadaws: nextSayadaws },
        `Remove Sayadaw: ${confirmDeleteSayadaw.name}`
      );
      setConfirmDeleteSayadaw(null);
      onNotify("success", `Sayadaw "${confirmDeleteSayadaw.name}" removed.`);
    } catch (err) {
      onNotify(
        "error",
        err instanceof Error ? err.message : "Failed to delete Sayadaw."
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Section 1: Lineages */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-serif text-2xl font-semibold text-[var(--text-primary)]">
              Lineages ({archive.lineages.length})
            </h2>
            <p className="mt-0.5 text-sm text-[var(--text-secondary)]">
              Shared master catalog across Discourses, Practice Guides, Visual
              Guides, Activities, and Forms. Renaming cascades automatically.
            </p>
          </div>
          <button
            type="button"
            onClick={openNewLineage}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[var(--accent-fill)] px-4 py-2 text-sm font-semibold text-[var(--on-accent)] hover:bg-[var(--accent-fill-hover)]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add Lineage</span>
          </button>
        </div>

        {editingLineageId && (
          <form
            onSubmit={handleSaveLineage}
            className="rounded-xl border border-[var(--accent)]/30 bg-[var(--bg-canvas)] p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-xl font-semibold text-[var(--text-primary)]">
                {editingLineageId === "new" ? "New Lineage" : "Edit Lineage"}
              </h3>
              <button
                type="button"
                onClick={() => setEditingLineageId(null)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]"
                aria-label="Close lineage form"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="lineage-name"
                  className="block text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]"
                >
                  Lineage Name *
                </label>
                <input
                  id="lineage-name"
                  type="text"
                  value={lineageForm.name}
                  onChange={(e) =>
                    setLineageForm((p) => ({ ...p, name: e.target.value }))
                  }
                  placeholder="Enter meditation lineage name"
                  className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="lineage-cover"
                  className="block text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]"
                >
                  Cover Image Path (optional)
                </label>
                <input
                  id="lineage-cover"
                  type="text"
                  value={lineageForm.coverImage}
                  onChange={(e) =>
                    setLineageForm((p) => ({
                      ...p,
                      coverImage: e.target.value,
                    }))
                  }
                  placeholder="/assets/images/..."
                  className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="lineage-desc-vi"
                  className="block text-xs font-medium text-[var(--text-secondary)]"
                >
                  Description (Tiếng Việt)
                </label>
                <textarea
                  id="lineage-desc-vi"
                  rows={3}
                  value={lineageForm.descVi}
                  onChange={(e) =>
                    setLineageForm((p) => ({ ...p, descVi: e.target.value }))
                  }
                  className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="lineage-desc-en"
                  className="block text-xs font-medium text-[var(--text-secondary)]"
                >
                  Description (English)
                </label>
                <textarea
                  id="lineage-desc-en"
                  rows={3}
                  value={lineageForm.descEn}
                  onChange={(e) =>
                    setLineageForm((p) => ({ ...p, descEn: e.target.value }))
                  }
                  className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="lineage-desc-my"
                  className="block text-xs font-medium text-[var(--text-secondary)]"
                >
                  Description (မြန်မာ)
                </label>
                <textarea
                  id="lineage-desc-my"
                  rows={3}
                  value={lineageForm.descMy}
                  onChange={(e) =>
                    setLineageForm((p) => ({ ...p, descMy: e.target.value }))
                  }
                  className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setEditingLineageId(null)}
                className="min-h-[42px] rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 py-2 text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-surface)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[var(--accent-fill)] px-5 py-2 text-sm font-semibold text-[var(--on-accent)] hover:bg-[var(--accent-fill-hover)] disabled:opacity-60"
              >
                {isSaving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                <span>Save Lineage</span>
              </button>
            </div>
          </form>
        )}

        {confirmDeleteLineage && (
          <div
            role="alertdialog"
            className="rounded-xl border border-[#DC2626]/30 bg-red-50 p-4"
          >
            <p className="text-sm font-semibold text-red-800">
              Remove lineage "{confirmDeleteLineage.name}"?
            </p>
            <div className="mt-3 flex items-center gap-2.5">
              <button
                type="button"
                disabled={isSaving}
                onClick={() => void handleDeleteLineage()}
                className="min-h-[38px] rounded-lg bg-[#DC2626] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#B91C1C]"
              >
                Confirm Delete
              </button>
              <button
                type="button"
                onClick={() => setConfirmDeleteLineage(null)}
                className="min-h-[38px] rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 py-1.5 text-xs font-medium text-[var(--text-primary)]"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        <div className="divide-y divide-[var(--border-subtle)] overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]">
          {archive.lineages.length === 0 ? (
            <p className="p-6 text-sm text-[var(--text-secondary)]">
              No lineages configured yet.
            </p>
          ) : (
            archive.lineages.map((lin) => (
              <div
                key={lin.id}
                className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5"
              >
                <div>
                  <p className="font-serif text-lg font-semibold text-[var(--text-primary)]">
                    {lin.name}
                  </p>
                  {(lin.description.vi || lin.description.en) && (
                    <p className="mt-0.5 line-clamp-1 text-xs text-[var(--text-secondary)]">
                      {lin.description.vi || lin.description.en}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEditLineage(lin)}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] hover:text-[var(--accent)]"
                  >
                    <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteLineage(lin)}
                    aria-label={`Delete lineage ${lin.name}`}
                    className="inline-flex min-h-[38px] items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs text-[var(--text-muted)] hover:border-[#DC2626]/40 hover:bg-red-50 hover:text-[#DC2626]"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Section 2: Sayadaws & Books */}
      <section className="space-y-4 border-t border-[var(--border-subtle)] pt-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-serif text-2xl font-semibold text-[var(--text-primary)]">
              Sayadaws &amp; Dhamma Books ({archive.sayadaws.length})
            </h2>
            <p className="mt-0.5 text-sm text-[var(--text-secondary)]">
              Changing a Sayadaw&apos;s name automatically updates linked
              discourses, practice guides, and scheduled activities.
            </p>
          </div>
          <button
            type="button"
            onClick={openNewSayadaw}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[var(--accent-fill)] px-4 py-2 text-sm font-semibold text-[var(--on-accent)] hover:bg-[var(--accent-fill-hover)]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add Sayadaw</span>
          </button>
        </div>

        {editingSayadawId && (
          <form
            onSubmit={handleSaveSayadaw}
            className="rounded-xl border border-[var(--accent)]/30 bg-[var(--bg-canvas)] p-5 sm:p-6 space-y-5"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-xl font-semibold text-[var(--text-primary)]">
                {editingSayadawId === "new" ? "New Sayadaw" : "Edit Sayadaw"}
              </h3>
              <button
                type="button"
                onClick={() => setEditingSayadawId(null)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]"
                aria-label="Close Sayadaw form"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label
                  htmlFor="sayadaw-lineage"
                  className="block text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]"
                >
                  Lineage
                </label>
                <select
                  id="sayadaw-lineage"
                  value={sayadawForm.lineageId}
                  onChange={(e) =>
                    setSayadawForm((p) => ({ ...p, lineageId: e.target.value }))
                  }
                  className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                >
                  {archive.lineages.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="sayadaw-honorific"
                  className="block text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]"
                >
                  Honorific (optional)
                </label>
                <input
                  id="sayadaw-honorific"
                  type="text"
                  value={sayadawForm.honorific}
                  onChange={(e) =>
                    setSayadawForm((p) => ({ ...p, honorific: e.target.value }))
                  }
                  placeholder="e.g. Sayadaw / Ven."
                  className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="sayadaw-name"
                  className="block text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]"
                >
                  Name *
                </label>
                <input
                  id="sayadaw-name"
                  type="text"
                  value={sayadawForm.name}
                  onChange={(e) =>
                    setSayadawForm((p) => ({ ...p, name: e.target.value }))
                  }
                  placeholder="Enter teacher name"
                  className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="sayadaw-monastery"
                  className="block text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]"
                >
                  Monastery / Center
                </label>
                <input
                  id="sayadaw-monastery"
                  type="text"
                  value={sayadawForm.monastery}
                  onChange={(e) =>
                    setSayadawForm((p) => ({ ...p, monastery: e.target.value }))
                  }
                  placeholder="Optional center name"
                  className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="sayadaw-bio-vi"
                  className="block text-xs font-medium text-[var(--text-secondary)]"
                >
                  Biography (Tiếng Việt)
                </label>
                <textarea
                  id="sayadaw-bio-vi"
                  rows={3}
                  value={sayadawForm.bioVi}
                  onChange={(e) =>
                    setSayadawForm((p) => ({ ...p, bioVi: e.target.value }))
                  }
                  className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="sayadaw-bio-en"
                  className="block text-xs font-medium text-[var(--text-secondary)]"
                >
                  Biography (English)
                </label>
                <textarea
                  id="sayadaw-bio-en"
                  rows={3}
                  value={sayadawForm.bioEn}
                  onChange={(e) =>
                    setSayadawForm((p) => ({ ...p, bioEn: e.target.value }))
                  }
                  className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="sayadaw-bio-my"
                  className="block text-xs font-medium text-[var(--text-secondary)]"
                >
                  Biography (မြန်မာ)
                </label>
                <textarea
                  id="sayadaw-bio-my"
                  rows={3}
                  value={sayadawForm.bioMy}
                  onChange={(e) =>
                    setSayadawForm((p) => ({ ...p, bioMy: e.target.value }))
                  }
                  className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                />
              </div>
            </div>

            {/* Books list */}
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 space-y-3">
              <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                <BookMarked className="h-3.5 w-3.5 text-[var(--accent)]" />
                <span>Linked Dhamma Books ({sayadawForm.books.length})</span>
              </h4>

              {sayadawForm.books.length > 0 && (
                <ul className="divide-y divide-[var(--border-subtle)] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)]">
                  {sayadawForm.books.map((book) => (
                    <li
                      key={book.id}
                      className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-[var(--text-primary)]">
                          {book.title}
                        </p>
                        {book.url && (
                          <p className="truncate text-xs text-[var(--text-muted)]">
                            {book.url}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setSayadawForm((p) => ({
                            ...p,
                            books: p.books.filter((b) => b.id !== book.id),
                          }))
                        }
                        aria-label={`Remove book ${book.title}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[var(--text-muted)] hover:bg-red-50 hover:text-[#DC2626]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
                <div className="sm:col-span-5">
                  <label htmlFor="book-title" className="sr-only">
                    Book title
                  </label>
                  <input
                    id="book-title"
                    type="text"
                    value={newBook.title}
                    onChange={(e) =>
                      setNewBook((p) => ({ ...p, title: e.target.value }))
                    }
                    placeholder="Book title"
                    className="min-h-[40px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-1.5 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-5">
                  <label htmlFor="book-url" className="sr-only">
                    Book URL
                  </label>
                  <input
                    id="book-url"
                    type="url"
                    value={newBook.url}
                    onChange={(e) =>
                      setNewBook((p) => ({ ...p, url: e.target.value }))
                    }
                    placeholder="https://... (optional)"
                    className="min-h-[40px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-1.5 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <button
                    type="button"
                    onClick={handleAddBook}
                    className="inline-flex min-h-[40px] w-full items-center justify-center gap-1 rounded-lg border border-[var(--accent)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-semibold text-[var(--accent)] hover:bg-[var(--accent)]/5"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add</span>
                  </button>
                </div>
              </div>
              {bookError && (
                <p className="text-xs font-medium text-[#DC2626]">{bookError}</p>
              )}
            </div>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setEditingSayadawId(null)}
                className="min-h-[42px] rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 py-2 text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-surface)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[var(--accent-fill)] px-5 py-2 text-sm font-semibold text-[var(--on-accent)] hover:bg-[var(--accent-fill-hover)] disabled:opacity-60"
              >
                {isSaving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                <span>Save Sayadaw</span>
              </button>
            </div>
          </form>
        )}

        {confirmDeleteSayadaw && (
          <div
            role="alertdialog"
            className="rounded-xl border border-[#DC2626]/30 bg-red-50 p-4"
          >
            <p className="text-sm font-semibold text-red-800">
              Remove Sayadaw profile "{confirmDeleteSayadaw.name}"?
            </p>
            <div className="mt-3 flex items-center gap-2.5">
              <button
                type="button"
                disabled={isSaving}
                onClick={() => void handleDeleteSayadaw()}
                className="min-h-[38px] rounded-lg bg-[#DC2626] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#B91C1C]"
              >
                Confirm Delete
              </button>
              <button
                type="button"
                onClick={() => setConfirmDeleteSayadaw(null)}
                className="min-h-[38px] rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 py-1.5 text-xs font-medium text-[var(--text-primary)]"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        <div className="divide-y divide-[var(--border-subtle)] overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]">
          {archive.sayadaws.length === 0 ? (
            <p className="p-6 text-sm text-[var(--text-secondary)]">
              No Sayadaw profiles configured yet.
            </p>
          ) : (
            archive.sayadaws.map((s) => {
              const linName =
                archive.lineages.find((l) => l.id === s.lineageId)?.name ||
                "Unassigned";
              return (
                <div
                  key={s.id}
                  className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5"
                >
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wide text-[var(--text-muted)]">
                      {linName}
                      {s.monastery ? ` · ${s.monastery}` : ""}
                    </p>
                    <p className="mt-0.5 font-serif text-lg font-semibold text-[var(--text-primary)]">
                      {s.honorific ? `${s.honorific} ${s.name}` : s.name}
                    </p>
                    <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                      {s.books.length} books linked
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditSayadaw(s)}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] hover:text-[var(--accent)]"
                    >
                      <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteSayadaw(s)}
                      aria-label={`Delete Sayadaw ${s.name}`}
                      className="inline-flex min-h-[38px] items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs text-[var(--text-muted)] hover:border-[#DC2626]/40 hover:bg-red-50 hover:text-[#DC2626]"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
}
