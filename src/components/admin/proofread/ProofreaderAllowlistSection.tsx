import {
  Loader2,
  PauseCircle,
  PlayCircle,
  Trash2,
  UserPlus,
} from "lucide-react";
import { useState, type FormEvent } from "react";
import {
  addAuthorizedProofreader,
  removeAuthorizedProofreader,
  updateAuthorizedProofreader,
  type AuthorizedProofreaderRecord,
} from "../../../services/proofreadStore";
import { DEFAULT_AUTHORIZED_PROOFREADER_EMAILS } from "../../../shared/burmeseProofread";

interface ProofreaderAllowlistSectionProps {
  proofreaders: AuthorizedProofreaderRecord[];
  ownerUid: string;
  onProofreadersChange: (
    updater: (
      prev: AuthorizedProofreaderRecord[]
    ) => AuthorizedProofreaderRecord[]
  ) => void;
  onNotify: (kind: "success" | "error", message: string) => void;
}

export function ProofreaderAllowlistSection({
  proofreaders,
  ownerUid,
  onProofreadersChange,
  onNotify,
}: ProofreaderAllowlistSectionProps) {
  const [newEmail, setNewEmail] = useState("");
  const [newDisplayName, setNewDisplayName] = useState("");
  const [newNotes, setNewNotes] = useState("");
  const [isAddingEditor, setIsAddingEditor] = useState(false);
  const [busyEditorId, setBusyEditorId] = useState<string | null>(null);
  const [confirmRemoveEditorId, setConfirmRemoveEditorId] = useState<
    string | null
  >(null);

  const handleAddProofreader = async (e: FormEvent) => {
    e.preventDefault();
    if (!ownerUid) return;
    setIsAddingEditor(true);
    try {
      const created = await addAuthorizedProofreader({
        email: newEmail,
        displayName: newDisplayName,
        notes: newNotes,
        addedByUid: ownerUid,
      });
      onProofreadersChange((prev) => [
        created,
        ...prev.filter((item) => item.id !== created.id),
      ]);
      setNewEmail("");
      setNewDisplayName("");
      setNewNotes("");
      onNotify(
        "success",
        `Authorized ${created.displayName} (${created.email}) for Burmese proofreading.`
      );
    } catch (err) {
      onNotify(
        "error",
        err instanceof Error ? err.message : "Could not authorize editor."
      );
    } finally {
      setIsAddingEditor(false);
    }
  };

  const handleToggleEditorActive = async (
    editor: AuthorizedProofreaderRecord
  ) => {
    setBusyEditorId(editor.id);
    try {
      const nextActive = !editor.active;
      await updateAuthorizedProofreader(editor.id, {
        displayName: editor.displayName,
        active: nextActive,
        notes: editor.notes,
      });
      onProofreadersChange((prev) =>
        prev.map((item) =>
          item.id === editor.id ? { ...item, active: nextActive } : item
        )
      );
      onNotify(
        "success",
        nextActive
          ? `Resumed access for ${editor.email}.`
          : `Paused access for ${editor.email} (effective immediately).`
      );
    } catch (err) {
      onNotify(
        "error",
        err instanceof Error ? err.message : "Could not update editor status."
      );
    } finally {
      setBusyEditorId(null);
    }
  };

  const handleRemoveEditor = async (editor: AuthorizedProofreaderRecord) => {
    setBusyEditorId(editor.id);
    try {
      await removeAuthorizedProofreader(editor.id);
      onProofreadersChange((prev) =>
        prev.filter((item) => item.id !== editor.id)
      );
      setConfirmRemoveEditorId(null);
      onNotify(
        "success",
        `Removed ${editor.email} from authorized Burmese proofreaders.`
      );
    } catch (err) {
      onNotify(
        "error",
        err instanceof Error ? err.message : "Could not remove editor."
      );
    } finally {
      setBusyEditorId(null);
    }
  };

  return (
    <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-5 sm:p-6">
      <div className="flex flex-col gap-1 border-b border-[var(--border-subtle)] pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-serif text-xl font-medium text-[var(--text-primary)]">
            Authorized Burmese Editors Allowlist
          </h2>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            Only active Gmail accounts listed below (plus pre-authorized{" "}
            <span className="font-mono">
              {DEFAULT_AUTHORIZED_PROOFREADER_EMAILS.join(", ")}
            </span>
            ) can sign into <span className="font-mono">/proofread</span>. Any
            other Google account is signed out immediately and blocked by
            Firestore Rules.
          </p>
        </div>
        <span className="font-mono text-xs tabular-nums text-[var(--text-muted)]">
          {proofreaders.filter((p) => p.active).length} active /{" "}
          {proofreaders.length} total
        </span>
      </div>

      {/* Add Editor Form */}
      <form
        onSubmit={(e) => void handleAddProofreader(e)}
        className="mt-4 grid grid-cols-1 gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/55 p-4 md:grid-cols-[1.2fr_1fr_1fr_auto] md:items-end"
      >
        <div>
          <label
            htmlFor="proofreader-email"
            className="block text-xs font-medium text-[var(--text-secondary)]"
          >
            Google / Gmail Address
          </label>
          <input
            id="proofreader-email"
            type="email"
            required
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
            placeholder="sayadaw@gmail.com"
            className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="proofreader-name"
            className="block text-xs font-medium text-[var(--text-secondary)]"
          >
            Display Name
          </label>
          <input
            id="proofreader-name"
            type="text"
            required
            value={newDisplayName}
            onChange={(e) => setNewDisplayName(e.target.value)}
            placeholder="Sayadaw U ..."
            className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="proofreader-note"
            className="block text-xs font-medium text-[var(--text-secondary)]"
          >
            Note (optional)
          </label>
          <input
            id="proofreader-note"
            type="text"
            value={newNotes}
            onChange={(e) => setNewNotes(e.target.value)}
            placeholder="e.g. Aung Thu Kha Burmese check"
            className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={isAddingEditor}
          className="inline-flex min-h-[40px] items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-60"
        >
          {isAddingEditor ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <UserPlus className="h-3.5 w-3.5" />
          )}
          <span>Authorize</span>
        </button>
      </form>

      {/* Allowlist Table */}
      <div className="mt-4 divide-y divide-[var(--border-subtle)] rounded-xl border border-[var(--border-subtle)]">
        {proofreaders.length === 0 ? (
          <p className="px-4 py-6 text-center text-xs text-[var(--text-muted)]">
            No external Burmese editors added yet. Add Sayadaw&apos;s Gmail
            above to grant read/propose access to Burmese transcripts.
          </p>
        ) : (
          proofreaders.map((editor) => {
            const isBusy = busyEditorId === editor.id;
            const isConfirmingRemove = confirmRemoveEditorId === editor.id;
            return (
              <div
                key={editor.id}
                className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-medium text-[var(--text-primary)]">
                      {editor.displayName}
                    </p>
                    <span
                      className={`rounded-md px-2 py-0.5 text-[11px] font-medium ${
                        editor.active
                          ? "bg-[#ECFDF5] text-[#065F46]"
                          : "bg-[var(--bg-surface)] text-[var(--text-muted)]"
                      }`}
                    >
                      {editor.active ? "Active" : "Paused"}
                    </span>
                  </div>
                  <p className="mt-0.5 font-mono text-xs text-[var(--text-secondary)]">
                    {editor.email}
                  </p>
                  {editor.notes && (
                    <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                      {editor.notes}
                    </p>
                  )}
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleToggleEditorActive(editor)}
                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:border-[var(--accent-border)] hover:text-[var(--text-primary)] disabled:opacity-50"
                  >
                    {editor.active ? (
                      <>
                        <PauseCircle className="h-3.5 w-3.5" />
                        <span>Pause</span>
                      </>
                    ) : (
                      <>
                        <PlayCircle className="h-3.5 w-3.5 text-[var(--accent)]" />
                        <span>Resume</span>
                      </>
                    )}
                  </button>

                  {isConfirmingRemove ? (
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleRemoveEditor(editor)}
                        className="inline-flex min-h-[34px] items-center rounded-lg bg-[#DC2626] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#B91C1C] disabled:opacity-50"
                      >
                        Confirm Remove
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmRemoveEditorId(null)}
                        className="inline-flex min-h-[34px] items-center rounded-lg border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs text-[var(--text-secondary)]"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => setConfirmRemoveEditorId(editor.id)}
                      className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-muted)] hover:border-[#DC2626]/40 hover:text-[#DC2626] disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Remove</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
