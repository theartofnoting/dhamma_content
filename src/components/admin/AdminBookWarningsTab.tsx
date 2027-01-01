import { Edit3, Loader2, Plus, Save, Trash2, X } from "lucide-react";
import { useState, type FormEvent } from "react";
import type { SiteLocale } from "../../data/i18n";
import { MAX_WARNING_LENGTH, sanitizeBookWarnings } from "../../shared/bookWarnings";
import {
  pickLocalizedText,
  type ArchiveStoreData,
  type BookWarning,
} from "../../types/archive";
import type { ResolvedBook } from "../../utils/audioBooks";

interface AdminBookWarningsTabProps {
  locale: SiteLocale;
  archive: ArchiveStoreData;
  books: ResolvedBook[];
  onPersistArchive: (
    nextArchive: ArchiveStoreData,
    commitMessage: string
  ) => Promise<void>;
  onNotify: (kind: "success" | "error", message: string) => void;
}

const LANGUAGES: Array<{ id: SiteLocale; label: string }> = [
  { id: "vi", label: "Vietnamese" },
  { id: "en", label: "English" },
  { id: "my", label: "Burmese" },
];
const EMPTY_FORM = { bookId: "", vi: "", en: "", my: "" };
const FIELD_CLASS =
  "mt-1.5 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none";
const LABEL_CLASS = "block text-sm font-semibold text-[var(--text-secondary)]";

export function AdminBookWarningsTab({
  locale,
  archive,
  books,
  onPersistArchive,
  onNotify,
}: AdminBookWarningsTabProps) {
  const warnings = archive.bookWarnings ?? [];
  const [editing, setEditing] = useState<"new" | "existing" | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const titleOf = (bookId: string) => {
    const book = books.find((b) => b.id === bookId);
    return book ? pickLocalizedText(book.title, locale) : bookId;
  };
  const freeBooks = books.filter(
    (b) => !warnings.some((w) => w.bookId === b.id)
  );

  const openNew = () => {
    setForm({ ...EMPTY_FORM, bookId: freeBooks[0]?.id ?? "" });
    setEditing("new");
  };
  const openEdit = ({ bookId, text }: BookWarning) => {
    setForm({ bookId, vi: text.vi ?? "", en: text.en ?? "", my: text.my ?? "" });
    setEditing("existing");
  };

  const persist = async (next: BookWarning[], message: string, done: string) => {
    setIsSaving(true);
    try {
      await onPersistArchive({ ...archive, bookWarnings: next }, message);
      setEditing(null);
      setConfirmDeleteId(null);
      onNotify("success", done);
    } catch (err) {
      onNotify(
        "error",
        err instanceof Error ? err.message : "Failed to save the warning."
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    const { bookId, vi, en, my } = form;
    const [item] = sanitizeBookWarnings([{ bookId, text: { vi, en, my } }]);
    if (!item) {
      onNotify("error", "Choose a book and write the warning in at least one language.");
      return;
    }
    const exists = warnings.some((w) => w.bookId === bookId);
    void persist(
      exists
        ? warnings.map((w) => (w.bookId === bookId ? item : w))
        : [...warnings, item],
      `${exists ? "Update" : "Add"} book warning: ${bookId}`,
      `Warning for "${titleOf(bookId)}" saved.`
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif text-2xl font-semibold text-[var(--text-primary)]">
            Book Warnings ({warnings.length})
          </h2>
          <p className="mt-0.5 max-w-[60ch] text-sm text-[var(--text-secondary)]">
            Readers see the warning before the book and must accept it to begin.
            They are asked again if you change the wording.
          </p>
        </div>
        <button
          type="button"
          disabled={freeBooks.length === 0}
          onClick={openNew}
          className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--accent-hover)] disabled:opacity-60"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Add Warning</span>
        </button>
      </div>

      {editing && (
        <form
          onSubmit={handleSave}
          className="space-y-4 rounded-xl border border-[var(--accent-border)] bg-[var(--bg-canvas)] p-5 sm:p-6"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-serif text-xl font-semibold text-[var(--text-primary)]">
              {editing === "new" ? "New Warning" : `Edit: ${titleOf(form.bookId)}`}
            </h3>
            <button
              type="button"
              onClick={() => setEditing(null)}
              aria-label="Close warning editor"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-surface)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          {editing === "new" && (
            <div>
              <label htmlFor="book-warning-book" className={LABEL_CLASS}>
                Book
              </label>
              <select
                id="book-warning-book"
                value={form.bookId}
                onChange={(e) => setForm((p) => ({ ...p, bookId: e.target.value }))}
                className={`${FIELD_CLASS} min-h-[44px]`}
              >
                {freeBooks.map((b) => (
                  <option key={b.id} value={b.id}>
                    {pickLocalizedText(b.title, locale)}
                  </option>
                ))}
              </select>
            </div>
          )}
          {LANGUAGES.map(({ id, label }) => (
            <div key={id}>
              <label htmlFor={`book-warning-${id}`} className={LABEL_CLASS}>
                {label}
              </label>
              <textarea
                id={`book-warning-${id}`}
                rows={id === "my" ? 3 : 7}
                maxLength={MAX_WARNING_LENGTH}
                value={form[id]}
                onChange={(e) => setForm((p) => ({ ...p, [id]: e.target.value }))}
                className={FIELD_CLASS}
              />
            </div>
          ))}
          <p className="text-sm text-[var(--text-muted)]">
            Line breaks are kept. A language left empty shows the English text, or
            the Vietnamese if there is no English.
          </p>
          <div className="flex justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="min-h-[42px] rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 py-2 text-sm font-medium text-[var(--text-secondary)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[var(--accent)] px-5 py-2 text-sm font-semibold text-white hover:bg-[var(--accent-hover)] disabled:opacity-60"
            >
              {isSaving ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Save className="h-4 w-4" aria-hidden="true" />
              )}
              <span>Save Warning</span>
            </button>
          </div>
        </form>
      )}

      <div className="divide-y divide-[var(--border-subtle)] overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]">
        {warnings.length === 0 && (
          <p className="p-6 text-sm text-[var(--text-secondary)]">
            No book has a warning yet.
          </p>
        )}
        {warnings.map((warning) => {
          const title = titleOf(warning.bookId);
          return (
            <div key={warning.bookId} className="p-4 sm:px-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="font-serif text-lg font-semibold text-[var(--text-primary)]">
                    {title}
                  </p>
                  <p className="mt-0.5 line-clamp-2 text-sm text-[var(--text-muted)]">
                    {pickLocalizedText(warning.text, locale)}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openEdit(warning)}
                    aria-label={`Edit warning for ${title}`}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--border-strong)] px-3.5 text-sm font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] hover:text-[var(--accent)]"
                  >
                    <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(warning.bookId)}
                    aria-label={`Remove warning for ${title}`}
                    className="inline-flex min-h-[40px] items-center rounded-lg border border-[var(--border-subtle)] px-3 text-[var(--text-muted)] hover:border-[#DC2626]/40 hover:text-[#DC2626]"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
              {confirmDeleteId === warning.bookId && (
                <div
                  role="alertdialog"
                  aria-label={`Remove warning for ${title}?`}
                  className="mt-3 flex flex-wrap items-center gap-2.5"
                >
                  <p className="text-sm text-[var(--text-primary)]">
                    Remove this warning? The book stays and opens directly.
                  </p>
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() =>
                      void persist(
                        warnings.filter((w) => w.bookId !== warning.bookId),
                        `Remove book warning: ${warning.bookId}`,
                        `Warning for "${title}" removed.`
                      )
                    }
                    className="min-h-[40px] rounded-lg bg-[#DC2626] px-4 text-sm font-semibold text-white hover:bg-[#B91C1C] disabled:opacity-60"
                  >
                    Remove
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(null)}
                    className="min-h-[40px] rounded-lg border border-[var(--border-strong)] px-4 text-sm font-medium text-[var(--text-primary)]"
                  >
                    Keep
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
