import { Edit3, Loader2, Plus, Save, Trash2, X } from "lucide-react";
import { useState, type FormEvent } from "react";
import {
  findSayadawIdByName,
  resolveLineageLabel,
  resolveSayadawLabel,
} from "../../shared/taxonomy";
import type {
  ActivityEvent,
  ActivityEventStatus,
  ActivityEventType,
  ArchiveStoreData,
} from "../../types/archive";
import { createId } from "../../utils/helpers";
import { TaxonomyPicker } from "./TaxonomyPicker";

const EVENT_TYPES: ActivityEventType[] = [
  "Retreat Course",
  "Group Sitting",
  "Dhamma Talk",
  "Study Circle",
];

const EVENT_STATUSES: ActivityEventStatus[] = [
  "Registration Open",
  "Upcoming",
  "Completed",
];

interface AdminEventsTabProps {
  archive: ArchiveStoreData;
  onPersistArchive: (
    nextArchive: ArchiveStoreData,
    commitMessage: string
  ) => Promise<void>;
  onNotify: (kind: "success" | "error", message: string) => void;
}

export function AdminEventsTab({
  archive,
  onPersistArchive,
  onNotify,
}: AdminEventsTabProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<ActivityEvent | null>(
    null
  );

  const [form, setForm] = useState({
    title: "",
    eventType: "Group Sitting" as ActivityEventType,
    startDate: "",
    endDate: "",
    timeRange: "",
    locationOrLink: "",
    lineageId: "",
    sayadawId: "",
    teacher: "",
    status: "Upcoming" as ActivityEventStatus,
    description: "",
    linkedFormTabId: "",
  });

  const openNew = () => {
    const today = new Date().toISOString().slice(0, 10);
    setEditingId("new");
    setForm({
      title: "",
      eventType: "Group Sitting",
      startDate: today,
      endDate: today,
      timeRange: "",
      locationOrLink: "",
      lineageId: "",
      sayadawId: "",
      teacher: "",
      status: "Upcoming",
      description: "",
      linkedFormTabId: "",
    });
  };

  const openEdit = (ev: ActivityEvent) => {
    setEditingId(ev.id);
    const resolvedSayadawId =
      ev.sayadawId || findSayadawIdByName(archive.sayadaws, ev.teacher) || "";
    const linkedSayadaw = archive.sayadaws.find(
      (s) => s.id === resolvedSayadawId
    );
    setForm({
      title: ev.title,
      eventType: ev.eventType,
      startDate: ev.startDate,
      endDate: ev.endDate,
      timeRange: ev.timeRange,
      locationOrLink: ev.locationOrLink,
      lineageId: ev.lineageId || linkedSayadaw?.lineageId || "",
      sayadawId: resolvedSayadawId,
      teacher: ev.teacher,
      status: ev.status,
      description: ev.description,
      linkedFormTabId: ev.linkedFormTabId || "",
    });
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    const cleanTitle = form.title.trim();
    if (!cleanTitle) {
      onNotify("error", "Please enter an activity title.");
      return;
    }
    if (!form.startDate || !form.endDate) {
      onNotify("error", "Please select both start and end dates.");
      return;
    }
    if (form.endDate < form.startDate) {
      onNotify("error", "End date cannot be earlier than start date.");
      return;
    }

    setIsSaving(true);
    try {
      const existing = archive.events.find((ev) => ev.id === editingId);
      const resolvedTeacher =
        form.teacher.trim() ||
        resolveSayadawLabel(archive.sayadaws, form.sayadawId);

      const nextItem: ActivityEvent = {
        id: existing ? existing.id : createId("event"),
        title: cleanTitle,
        eventType: form.eventType,
        startDate: form.startDate,
        endDate: form.endDate,
        timeRange: form.timeRange.trim(),
        locationOrLink: form.locationOrLink.trim(),
        lineageId: form.lineageId || undefined,
        sayadawId: form.sayadawId || undefined,
        teacher: resolvedTeacher,
        status: form.status,
        description: form.description.trim(),
        linkedFormTabId: form.linkedFormTabId || undefined,
      };

      const nextEvents = existing
        ? archive.events.map((ev) => (ev.id === existing.id ? nextItem : ev))
        : [...archive.events, nextItem];

      await onPersistArchive(
        { ...archive, events: nextEvents },
        `${existing ? "Update" : "Add"} activity: ${cleanTitle}`
      );
      setEditingId(null);
      onNotify("success", `Activity "${cleanTitle}" saved.`);
    } catch (err) {
      onNotify(
        "error",
        err instanceof Error ? err.message : "Failed to save activity."
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!confirmDelete) return;
    setIsSaving(true);
    try {
      const nextEvents = archive.events.filter(
        (ev) => ev.id !== confirmDelete.id
      );
      await onPersistArchive(
        { ...archive, events: nextEvents },
        `Remove activity: ${confirmDelete.title}`
      );
      setConfirmDelete(null);
      onNotify("success", `Activity "${confirmDelete.title}" removed.`);
    } catch (err) {
      onNotify(
        "error",
        err instanceof Error ? err.message : "Failed to delete activity."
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
            Activities Schedule ({archive.events.length})
          </h2>
          <p className="mt-0.5 text-sm text-[var(--text-secondary)]">
            Manage meditation courses, group sittings, Dhamma talks, and study
            circles.
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[var(--accent-fill)] px-4 py-2 text-sm font-semibold text-[var(--on-accent)] hover:bg-[var(--accent-fill-hover)]"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Add Activity</span>
        </button>
      </div>

      {editingId && (
        <form
          onSubmit={handleSave}
          className="rounded-xl border border-[var(--accent)]/30 bg-[var(--bg-canvas)] p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-serif text-xl font-semibold text-[var(--text-primary)]">
              {editingId === "new" ? "New Activity" : "Edit Activity"}
            </h3>
            <button
              type="button"
              onClick={() => setEditingId(null)}
              aria-label="Close activity form"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-surface)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="sm:col-span-2 lg:col-span-2">
              <label
                htmlFor="event-title"
                className="block text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]"
              >
                Activity Title *
              </label>
              <input
                id="event-title"
                type="text"
                value={form.title}
                onChange={(e) =>
                  setForm((p) => ({ ...p, title: e.target.value }))
                }
                placeholder="Enter activity title"
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="event-type"
                className="block text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]"
              >
                Type
              </label>
              <select
                id="event-type"
                value={form.eventType}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    eventType: e.target.value as ActivityEventType,
                  }))
                }
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
              >
                {EVENT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="event-start"
                className="block text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]"
              >
                Start Date *
              </label>
              <input
                id="event-start"
                type="date"
                value={form.startDate}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    startDate: e.target.value,
                    endDate:
                      !p.endDate || p.endDate < e.target.value
                        ? e.target.value
                        : p.endDate,
                  }))
                }
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="event-end"
                className="block text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]"
              >
                End Date *
              </label>
              <input
                id="event-end"
                type="date"
                value={form.endDate}
                onChange={(e) =>
                  setForm((p) => ({ ...p, endDate: e.target.value }))
                }
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="event-time"
                className="block text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]"
              >
                Time Range
              </label>
              <input
                id="event-time"
                type="text"
                value={form.timeRange}
                onChange={(e) =>
                  setForm((p) => ({ ...p, timeRange: e.target.value }))
                }
                placeholder="e.g. 19:30 – 21:00 (GMT+7)"
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>

            <TaxonomyPicker
              idPrefix="event"
              lineages={archive.lineages}
              sayadaws={archive.sayadaws}
              lineageId={form.lineageId}
              sayadawId={form.sayadawId}
              onChange={({ lineageId, sayadawId, sayadawName }) =>
                setForm((p) => ({
                  ...p,
                  lineageId,
                  sayadawId,
                  teacher: sayadawName || (sayadawId ? p.teacher : ""),
                }))
              }
            />

            <div>
              <label
                htmlFor="event-teacher"
                className="block text-xs font-medium text-[var(--text-secondary)]"
              >
                Guiding Teacher (display override)
              </label>
              <input
                id="event-teacher"
                type="text"
                value={form.teacher}
                onChange={(e) =>
                  setForm((p) => ({ ...p, teacher: e.target.value }))
                }
                placeholder="Auto-filled from Sayadaw or custom"
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="event-location"
                className="block text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]"
              >
                Location or Link
              </label>
              <input
                id="event-location"
                type="text"
                value={form.locationOrLink}
                onChange={(e) =>
                  setForm((p) => ({ ...p, locationOrLink: e.target.value }))
                }
                placeholder="Venue name or https://..."
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="event-status"
                className="block text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]"
              >
                Status
              </label>
              <select
                id="event-status"
                value={form.status}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    status: e.target.value as ActivityEventStatus,
                  }))
                }
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
              >
                {EVENT_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="event-form-link"
                className="block text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]"
              >
                Linked Registration Form (optional)
              </label>
              <select
                id="event-form-link"
                value={form.linkedFormTabId}
                onChange={(e) =>
                  setForm((p) => ({ ...p, linkedFormTabId: e.target.value }))
                }
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
              >
                <option value="">None</option>
                {archive.formTabs.map((ft) => (
                  <option key={ft.id} value={ft.id}>
                    {ft.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="event-desc"
                className="block text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]"
              >
                Description
              </label>
              <textarea
                id="event-desc"
                rows={3}
                value={form.description}
                onChange={(e) =>
                  setForm((p) => ({ ...p, description: e.target.value }))
                }
                className="mt-1.5 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>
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
              <span>Save Activity</span>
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
            Remove activity "{confirmDelete.title}"?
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
        {archive.events.length === 0 ? (
          <p className="p-6 text-sm text-[var(--text-secondary)]">
            No activities scheduled yet.
          </p>
        ) : (
          archive.events.map((ev) => {
            const linName = resolveLineageLabel(archive.lineages, ev.lineageId);
            const sayName = resolveSayadawLabel(
              archive.sayadaws,
              ev.sayadawId,
              ev.teacher
            );
            return (
              <div
                key={ev.id}
                className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5"
              >
                <div>
                  <p className="text-xs text-[var(--text-muted)]">
                    <span className="font-semibold text-[var(--accent)]">
                      {ev.eventType}
                    </span>{" "}
                    · <span className="font-mono">{ev.startDate}</span>
                    {ev.endDate !== ev.startDate ? ` → ${ev.endDate}` : ""} ·{" "}
                    <span>{ev.status}</span>
                    {linName && ` · ${linName}`}
                    {sayName && ` · ${sayName}`}
                  </p>
                  <p className="mt-0.5 font-serif text-lg font-semibold text-[var(--text-primary)]">
                    {ev.title}
                  </p>
                </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => openEdit(ev)}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] hover:text-[var(--accent)]"
                >
                  <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Edit</span>
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(ev)}
                  aria-label={`Delete activity ${ev.title}`}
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
