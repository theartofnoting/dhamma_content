import { Edit3, Loader2, Plus, Save, Trash2, X } from "lucide-react";
import { useState, type FormEvent } from "react";
import {
  resolveLineageLabel,
  resolveSayadawLabel,
} from "../../shared/taxonomy";
import { normalizeGoogleFormUrl } from "../../shared/validation";
import type { ArchiveStoreData, GoogleFormTab } from "../../types/archive";
import { createId } from "../../utils/helpers";
import { TaxonomyPicker } from "./TaxonomyPicker";

interface AdminFormsTabProps {
  archive: ArchiveStoreData;
  onPersistArchive: (
    nextArchive: ArchiveStoreData,
    commitMessage: string
  ) => Promise<void>;
  onNotify: (kind: "success" | "error", message: string) => void;
}

export function AdminFormsTab({
  archive,
  onPersistArchive,
  onNotify,
}: AdminFormsTabProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<GoogleFormTab | null>(
    null
  );
  const [form, setForm] = useState({
    label: "",
    description: "",
    rawUrl: "",
    heightPx: 720,
    lineageId: "",
    sayadawId: "",
  });

  const openNew = () => {
    setEditingId("new");
    setForm({
      label: "",
      description: "",
      rawUrl: "",
      heightPx: 720,
      lineageId: "",
      sayadawId: "",
    });
  };

  const openEdit = (tab: GoogleFormTab) => {
    setEditingId(tab.id);
    setForm({
      label: tab.label,
      description: tab.description,
      rawUrl: tab.rawUrl,
      heightPx: tab.heightPx || 720,
      lineageId: tab.lineageId || "",
      sayadawId: tab.sayadawId || "",
    });
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    const cleanLabel = form.label.trim();
    if (!cleanLabel) {
      onNotify("error", "Please enter a form tab label.");
      return;
    }

    const rawUrl = form.rawUrl.trim();
    const check = normalizeGoogleFormUrl(rawUrl);
    if (!check.valid) {
      onNotify(
        "error",
        check.error ||
          "Please enter a valid Google Forms link (https://docs.google.com/forms/...)."
      );
      return;
    }

    const safeHeight = Math.min(2000, Math.max(360, Number(form.heightPx) || 720));

    setIsSaving(true);
    try {
      const existing = archive.formTabs.find((f) => f.id === editingId);
      const nextItem: GoogleFormTab = {
        id: existing ? existing.id : createId("form"),
        label: cleanLabel,
        description: form.description.trim(),
        rawUrl: check.cleanRawUrl,
        embedUrl: check.embedUrl,
        heightPx: safeHeight,
        lineageId: form.lineageId || undefined,
        sayadawId: form.sayadawId || undefined,
      };

      const nextFormTabs = existing
        ? archive.formTabs.map((f) => (f.id === existing.id ? nextItem : f))
        : [...archive.formTabs, nextItem];

      await onPersistArchive(
        { ...archive, formTabs: nextFormTabs },
        `${existing ? "Update" : "Add"} form tab: ${cleanLabel}`
      );
      setEditingId(null);
      onNotify("success", `Form tab "${cleanLabel}" saved.`);
    } catch (err) {
      onNotify(
        "error",
        err instanceof Error ? err.message : "Failed to save form tab."
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!confirmDelete) return;
    setIsSaving(true);
    try {
      const nextFormTabs = archive.formTabs.filter(
        (f) => f.id !== confirmDelete.id
      );
      await onPersistArchive(
        { ...archive, formTabs: nextFormTabs },
        `Remove form tab: ${confirmDelete.label}`
      );
      setConfirmDelete(null);
      onNotify("success", `Form tab "${confirmDelete.label}" removed.`);
    } catch (err) {
      onNotify(
        "error",
        err instanceof Error ? err.message : "Failed to delete form tab."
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
            Embedded Google Forms ({archive.formTabs.length})
          </h2>
          <p className="mt-0.5 text-sm text-[var(--text-secondary)]">
            Paste any standard Google Form URL — it is automatically validated
            and formatted for embedding.
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[var(--accent-fill)] px-4 py-2 text-sm font-semibold text-[var(--on-accent)] hover:bg-[var(--accent-fill-hover)]"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Add Form Tab</span>
        </button>
      </div>

      {editingId && (
        <form
          onSubmit={handleSave}
          className="rounded-xl border border-[var(--accent)]/30 bg-[var(--bg-canvas)] p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-serif text-xl font-semibold text-[var(--text-primary)]">
              {editingId === "new" ? "New Form Tab" : "Edit Form Tab"}
            </h3>
            <button
              type="button"
              onClick={() => setEditingId(null)}
              aria-label="Close form tab editor"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-surface)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label
                htmlFor="form-tab-label"
                className="block text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]"
              >
                Tab Label *
              </label>
              <input
                id="form-tab-label"
                type="text"
                value={form.label}
                onChange={(e) =>
                  setForm((p) => ({ ...p, label: e.target.value }))
                }
                placeholder="e.g. Retreat Registration"
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="form-tab-height"
                className="block text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]"
              >
                Frame Height (px)
              </label>
              <input
                id="form-tab-height"
                type="number"
                min={360}
                max={2000}
                step={20}
                value={form.heightPx}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    heightPx: Number(e.target.value) || 720,
                  }))
                }
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <TaxonomyPicker
              idPrefix="formtab"
              lineages={archive.lineages}
              sayadaws={archive.sayadaws}
              lineageId={form.lineageId}
              sayadawId={form.sayadawId}
              onChange={({ lineageId, sayadawId }) =>
                setForm((p) => ({ ...p, lineageId, sayadawId }))
              }
            />
          </div>

          <div>
            <label
              htmlFor="form-tab-url"
              className="block text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]"
            >
              Google Form URL
            </label>
            <input
              id="form-tab-url"
              type="url"
              value={form.rawUrl}
              onChange={(e) =>
                setForm((p) => ({ ...p, rawUrl: e.target.value }))
              }
              placeholder="https://docs.google.com/forms/d/e/.../viewform"
              className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="form-tab-desc"
              className="block text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]"
            >
              Description
            </label>
            <textarea
              id="form-tab-desc"
              rows={3}
              value={form.description}
              onChange={(e) =>
                setForm((p) => ({ ...p, description: e.target.value }))
              }
              className="mt-1.5 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setEditingId(null)}
              className="min-h-[42px] rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 py-2 text-sm font-medium text-[var(--text-secondary)]"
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
              <span>Save Form Tab</span>
            </button>
          </div>
        </form>
      )}

      {confirmDelete && (
        <div
          role="alertdialog"
          className="rounded-xl border border-[#DC2626]/30 bg-red-50 p-4"
        >
          <p className="text-sm font-semibold text-red-800">
            Remove form tab "{confirmDelete.label}"?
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
              className="min-h-[38px] rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 py-1.5 text-xs font-medium text-[var(--text-primary)]"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      <div className="divide-y divide-[var(--border-subtle)] overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]">
        {archive.formTabs.length === 0 ? (
          <p className="p-6 text-sm text-[var(--text-secondary)]">
            No Google Form tabs configured yet.
          </p>
        ) : (
          archive.formTabs.map((tab) => {
            const linName = resolveLineageLabel(archive.lineages, tab.lineageId);
            const sayName = resolveSayadawLabel(archive.sayadaws, tab.sayadawId);
            return (
              <div
                key={tab.id}
                className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5"
              >
                <div className="min-w-0">
                  {(linName || sayName) && (
                    <p className="text-xs text-[var(--accent)]">
                      {[linName, sayName].filter(Boolean).join(" · ")}
                    </p>
                  )}
                  <p className="font-serif text-lg font-semibold text-[var(--text-primary)]">
                    {tab.label}
                  </p>
                  <p className="mt-0.5 truncate text-xs text-[var(--text-muted)]">
                    {tab.rawUrl || "No Google Form link attached yet"}
                  </p>
                </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => openEdit(tab)}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] hover:text-[var(--accent)]"
                >
                  <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Edit</span>
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(tab)}
                  aria-label={`Delete form tab ${tab.label}`}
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
    </div>
  );
}
