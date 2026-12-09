import { Edit3, Loader2, Plus, Save, Trash2, X } from "lucide-react";
import { useState, type FormEvent } from "react";
import type {
  ArchiveStoreData,
  PracticeTip,
  TipCategory,
} from "../../types/archive";
import { createId } from "../../utils/helpers";

const TIP_CATEGORIES: TipCategory[] = [
  "Sitting",
  "Walking",
  "Daily Life",
  "Mindfulness",
  "Abhidhamma",
];

interface AdminTipsTabProps {
  archive: ArchiveStoreData;
  onPersistArchive: (
    nextArchive: ArchiveStoreData,
    commitMessage: string
  ) => Promise<void>;
  onNotify: (kind: "success" | "error", message: string) => void;
}

export function AdminTipsTab({
  archive,
  onPersistArchive,
  onNotify,
}: AdminTipsTabProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<PracticeTip | null>(null);
  const [form, setForm] = useState({
    category: "Sitting" as TipCategory,
    titleVi: "",
    titleEn: "",
    titleMy: "",
    bodyVi: "",
    bodyEn: "",
    bodyMy: "",
  });

  const openNew = () => {
    setEditingId("new");
    setForm({
      category: "Sitting",
      titleVi: "",
      titleEn: "",
      titleMy: "",
      bodyVi: "",
      bodyEn: "",
      bodyMy: "",
    });
  };

  const openEdit = (tip: PracticeTip) => {
    setEditingId(tip.id);
    setForm({
      category: tip.category,
      titleVi: tip.title.vi || "",
      titleEn: tip.title.en || "",
      titleMy: tip.title.my || "",
      bodyVi: tip.body.vi || "",
      bodyEn: tip.body.en || "",
      bodyMy: tip.body.my || "",
    });
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (
      !form.titleVi.trim() &&
      !form.titleEn.trim() &&
      !form.titleMy.trim()
    ) {
      onNotify("error", "Please enter a tip title in at least one language.");
      return;
    }

    setIsSaving(true);
    try {
      const existing = archive.tips.find((t) => t.id === editingId);
      const nextItem: PracticeTip = {
        id: existing ? existing.id : createId("tip"),
        category: form.category,
        title: {
          vi: form.titleVi.trim() || undefined,
          en: form.titleEn.trim() || undefined,
          my: form.titleMy.trim() || undefined,
        },
        body: {
          vi: form.bodyVi.trim() || undefined,
          en: form.bodyEn.trim() || undefined,
          my: form.bodyMy.trim() || undefined,
        },
      };

      const nextTips = existing
        ? archive.tips.map((t) => (t.id === existing.id ? nextItem : t))
        : [...archive.tips, nextItem];

      await onPersistArchive(
        { ...archive, tips: nextTips },
        `${existing ? "Update" : "Add"} practice tip`
      );
      setEditingId(null);
      onNotify("success", "Practice tip saved.");
    } catch (err) {
      onNotify(
        "error",
        err instanceof Error ? err.message : "Failed to save practice tip."
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!confirmDelete) return;
    setIsSaving(true);
    try {
      const nextTips = archive.tips.filter((t) => t.id !== confirmDelete.id);
      await onPersistArchive(
        { ...archive, tips: nextTips },
        "Remove practice tip"
      );
      setConfirmDelete(null);
      onNotify("success", "Practice tip removed.");
    } catch (err) {
      onNotify(
        "error",
        err instanceof Error ? err.message : "Failed to remove practice tip."
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif text-2xl font-semibold text-[var(--text-primary)]">
            Practice Tips ({archive.tips.length})
          </h2>
          <p className="mt-0.5 text-sm text-[var(--text-secondary)]">
            Trilingual meditation reminders for sitting, walking, and daily
            mindfulness.
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--accent-hover)]"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Add Tip</span>
        </button>
      </div>

      {editingId && (
        <form
          onSubmit={handleSave}
          className="rounded-xl border border-[var(--accent)]/30 bg-white p-5 sm:p-6 space-y-5"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-serif text-xl font-semibold text-[var(--text-primary)]">
              {editingId === "new" ? "New Practice Tip" : "Edit Practice Tip"}
            </h3>
            <button
              type="button"
              onClick={() => setEditingId(null)}
              aria-label="Close practice tip form"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-surface)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="max-w-xs">
            <label
              htmlFor="tip-category"
              className="block text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]"
            >
              Category
            </label>
            <select
              id="tip-category"
              value={form.category}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  category: e.target.value as TipCategory,
                }))
              }
              className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-white px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
            >
              {TIP_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="tip-title-vi"
                className="block text-xs font-semibold text-[var(--text-secondary)]"
              >
                Title (Tiếng Việt)
              </label>
              <input
                id="tip-title-vi"
                type="text"
                value={form.titleVi}
                onChange={(e) =>
                  setForm((p) => ({ ...p, titleVi: e.target.value }))
                }
                className="mt-1 min-h-[42px] w-full rounded-lg border border-[var(--border-strong)] bg-white px-3.5 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
              />
              <label
                htmlFor="tip-body-vi"
                className="mt-3 block text-xs font-medium text-[var(--text-secondary)]"
              >
                Body (Tiếng Việt)
              </label>
              <textarea
                id="tip-body-vi"
                rows={4}
                value={form.bodyVi}
                onChange={(e) =>
                  setForm((p) => ({ ...p, bodyVi: e.target.value }))
                }
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-white p-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="tip-title-en"
                className="block text-xs font-semibold text-[var(--text-secondary)]"
              >
                Title (English)
              </label>
              <input
                id="tip-title-en"
                type="text"
                value={form.titleEn}
                onChange={(e) =>
                  setForm((p) => ({ ...p, titleEn: e.target.value }))
                }
                className="mt-1 min-h-[42px] w-full rounded-lg border border-[var(--border-strong)] bg-white px-3.5 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
              />
              <label
                htmlFor="tip-body-en"
                className="mt-3 block text-xs font-medium text-[var(--text-secondary)]"
              >
                Body (English)
              </label>
              <textarea
                id="tip-body-en"
                rows={4}
                value={form.bodyEn}
                onChange={(e) =>
                  setForm((p) => ({ ...p, bodyEn: e.target.value }))
                }
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-white p-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="tip-title-my"
                className="block text-xs font-semibold text-[var(--text-secondary)]"
              >
                Title (မြန်မာ)
              </label>
              <input
                id="tip-title-my"
                type="text"
                value={form.titleMy}
                onChange={(e) =>
                  setForm((p) => ({ ...p, titleMy: e.target.value }))
                }
                className="mt-1 min-h-[42px] w-full rounded-lg border border-[var(--border-strong)] bg-white px-3.5 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
              />
              <label
                htmlFor="tip-body-my"
                className="mt-3 block text-xs font-medium text-[var(--text-secondary)]"
              >
                Body (မြန်မာ)
              </label>
              <textarea
                id="tip-body-my"
                rows={4}
                value={form.bodyMy}
                onChange={(e) =>
                  setForm((p) => ({ ...p, bodyMy: e.target.value }))
                }
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-white p-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setEditingId(null)}
              className="min-h-[42px] rounded-lg border border-[var(--border-strong)] bg-white px-4 py-2 text-sm font-medium text-[var(--text-secondary)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[var(--accent)] px-5 py-2 text-sm font-semibold text-white hover:bg-[var(--accent-hover)] disabled:opacity-60"
            >
              {isSaving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              <span>Save Tip</span>
            </button>
          </div>
        </form>
      )}

      {confirmDelete && (
        <div
          role="alertdialog"
          className="rounded-xl border border-[#DC2626]/30 bg-[#FEF2F2] p-4"
        >
          <p className="text-sm font-semibold text-[#991B1B]">
            Remove practice tip "
            {confirmDelete.title.vi ||
              confirmDelete.title.en ||
              confirmDelete.title.my ||
              "Untitled"}
            "?
          </p>
          <div className="mt-3 flex items-center gap-2.5">
            <button
              type="button"
              disabled={isSaving}
              onClick={() => void handleDelete()}
              className="min-h-[38px] rounded-lg bg-[#DC2626] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#B91C1C]"
            >
              Confirm Delete
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete(null)}
              className="min-h-[38px] rounded-lg border border-[var(--border-strong)] bg-white px-4 py-1.5 text-xs font-medium text-[var(--text-primary)]"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      <div className="divide-y divide-[var(--border-subtle)] overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-white">
        {archive.tips.length === 0 ? (
          <p className="p-6 text-sm text-[var(--text-secondary)]">
            No practice tips added yet.
          </p>
        ) : (
          archive.tips.map((tip) => (
            <div
              key={tip.id}
              className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5"
            >
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wide text-[var(--accent)]">
                  {tip.category}
                </p>
                <p className="mt-0.5 font-serif text-lg font-semibold text-[var(--text-primary)]">
                  {tip.title.vi || tip.title.en || tip.title.my || "Untitled"}
                </p>
                <p className="mt-0.5 line-clamp-1 text-xs text-[var(--text-secondary)]">
                  {tip.body.vi || tip.body.en || tip.body.my}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => openEdit(tip)}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-white px-3.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] hover:text-[var(--accent)]"
                >
                  <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Edit</span>
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(tip)}
                  aria-label="Delete practice tip"
                  className="inline-flex min-h-[38px] items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-white px-3 py-1.5 text-xs text-[var(--text-muted)] hover:border-[#DC2626]/40 hover:bg-[#FEF2F2] hover:text-[#DC2626]"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
