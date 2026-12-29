import { Loader2, PencilLine } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import { fetchDiscourseTranscripts } from "../../services/catalogClient";
import type { StoreErrorCode } from "../../services/suggestionStore";
import {
  parseBurmeseDraftSegments,
  type DraftSegment,
  type EditingDiscourseItem,
} from "../../shared/burmeseEditingPortal";
import type { TextEdit, TextSuggestion } from "../../shared/burmeseSuggestions";
import type { GitHubRepoTarget } from "../../types/archive";
import type { EditingPortalCopy } from "./editingCopy";
import { readSuggestionFile, shareSuggestionFile } from "./editingFiles";
import { EditingPlayer, type EditingPlayerHandle } from "./EditingPlayer";
import { ReviewFinish } from "./ReviewFinish";
import { SegmentCard } from "./SegmentCard";
import { quietBtn, solidBtn, SuggestionCard, type CardAction } from "./SuggestionCard";
import { SuggestionComposer, type ComposerTarget } from "./SuggestionComposer";
import type { EditingAccount } from "./useEditingAccount";
import { useSuggestions, type SendResult, type SubmitMeta } from "./useSuggestions";
import { useTextSelection } from "./useTextSelection";

type Filter = "all" | "pending" | "conflict" | "mine" | "accepted";

interface EditingWorkbenchProps {
  copy: EditingPortalCopy;
  item: EditingDiscourseItem;
  title: string;
  /** Key the first version of this page used in the browser. */
  legacyKey: string;
  repoTarget: GitHubRepoTarget;
  account: EditingAccount;
  onToast: (message: string) => void;
}

const NO_SEGMENTS: DraftSegment[] = [];

export function EditingWorkbench({
  copy,
  item,
  title,
  legacyKey,
  repoTarget,
  account,
  onToast,
}: EditingWorkbenchProps) {
  const path = item.record.textFiles.burm?.path ?? "";
  const [doc, setDoc] = useState<{ raw: string; segments: DraftSegment[] } | null>(null);
  const [failed, setFailed] = useState(false);
  const [filter, setFilter] = useState<Filter>("all");
  const [cleanView, setCleanView] = useState(false);
  const [composer, setComposer] = useState<ComposerTarget | null>(null);
  const [focusedId, setFocusedId] = useState("");
  const playerRef = useRef<EditingPlayerHandle | null>(null);

  const segments = doc?.segments ?? NO_SEGMENTS;
  const api = useSuggestions(path, legacyKey, segments, account);
  const { all, index, isMine, isUnsent } = api;
  const { selection, clear } = useTextSelection(segments, composer === null);
  const isLocal = account.status === "local";
  const audioUrl = item.record.audioFiles.burm?.url ?? null;

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const raw = (await fetchDiscourseTranscripts(item.record, repoTarget)).raw.burm ?? "";
      const parsed = parseBurmeseDraftSegments(raw);
      if (parsed.length === 0) throw new Error("empty transcript");
      return { raw, segments: parsed };
    } catch {
      setFailed(true);
      return null;
    }
  }, [item.record, repoTarget]);

  useEffect(() => {
    let active = true;
    setDoc(null);
    void load().then((next) => active && setDoc(next));
    return () => {
      active = false;
    };
  }, [load]);

  const errorText = useCallback(
    (code: StoreErrorCode) =>
      code === "changed" || code === "denied"
        ? copy.errChanged
        : code === "conflict"
          ? copy.errConflict
          : code === "quota"
            ? copy.errQuota
            : code === "offline"
              ? copy.errOffline
              : copy.errUnknown,
    [copy]
  );

  const reportSend = useCallback(
    (r: SendResult) => {
      if (r.error) return onToast(errorText(r.error));
      const parts = [
        r.sent > 0 && copy.toastSent(r.sent),
        r.agreed > 0 && copy.toastAgreed(r.agreed),
        r.sent + r.agreed === 0 && copy.toastSaved,
      ];
      onToast(parts.filter(Boolean).join(" "));
    },
    [copy, errorText, onToast]
  );

  // Typing is precious: warn before leaving with an open editor.
  useEffect(() => {
    if (!composer) return;
    onToast(""); // An old message must not cover the text field.
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [composer, onToast]);

  const listen = useCallback((seconds: number) => playerRef.current?.playFrom(seconds), []);
  const editParagraph = useCallback((segmentIndex: number) => {
    setComposer({ mode: "paragraph", segmentIndex });
  }, []);
  const focus = useCallback((id: string) => {
    setFocusedId(id);
    requestAnimationFrame(() =>
      document.getElementById(`sug-${id}`)?.scrollIntoView({ block: "nearest", behavior: "smooth" })
    );
  }, []);

  const editExisting = (s: TextSuggestion) => {
    const loc = index.located.get(s.id);
    if (loc) setComposer({ mode: "edit", segmentIndex: loc.segmentIndex, suggestion: s });
  };

  const submit = async (edits: TextEdit[], meta: Omit<SubmitMeta, "audioSeconds">) => {
    setComposer(null);
    reportSend(await api.submit(edits, { ...meta, audioSeconds: playerRef.current?.position() ?? -1 }));
  };

  const handleAction = async (action: CardAction, s: TextSuggestion) => {
    setFocusedId(s.id);
    if (action === "edit") return editExisting(s);
    if (action === "alternative") {
      const loc = index.located.get(s.id);
      if (loc) {
        setComposer({
          mode: "phrase",
          segmentIndex: loc.segmentIndex,
          start: loc.start,
          wrongText: s.wrongText,
        });
      }
      return;
    }
    const error =
      action === "withdraw"
        ? await api.withdraw(s)
        : action === "support"
          ? await api.toggleSupport(s)
          : await api.decide(s, action);
    if (error) onToast(errorText(error));
    else if (action === "withdraw" && !isUnsent(s)) onToast(copy.toastWithdrawn);
  };

  const openSpots = useMemo(() => {
    const conflicts = new Set<string>();
    for (const list of index.bySegment.values()) {
      const pending = list.filter((l) => l.suggestion.status === "pending");
      for (const a of pending) {
        for (const b of pending) {
          if (a !== b && a.start < b.end && b.start < a.end) conflicts.add(a.suggestion.id);
        }
      }
    }
    return conflicts;
  }, [index]);

  const matches = (s: TextSuggestion, by: Filter): boolean => {
    if (by === "pending") return s.status === "pending";
    if (by === "conflict") return openSpots.has(s.id);
    if (by === "mine") return isMine(s);
    if (by === "accepted") return s.status === "accepted";
    // Everything view stays calm: open work, plus whatever the yogi just tapped.
    return s.status === "pending" || s.id === focusedId;
  };
  const located = [...index.located.values()].map((l) => l.suggestion);
  const filters = (
    [
      ["all", copy.filterAll],
      ["pending", copy.filterPending],
      ["conflict", copy.filterConflict],
      ["mine", copy.filterMine],
      ["accepted", copy.filterAccepted],
    ] as const
  )
    .map(([id, label]) => ({
      id,
      label,
      count: id === "all" ? 0 : located.filter((s) => matches(s, id)).length,
    }))
    .filter((f) => f.id === "all" || f.count > 0 || f.id === filter);

  const visibleSegments =
    filter === "all"
      ? segments
      : segments.filter((seg) =>
          (index.bySegment.get(seg.index) ?? []).some((l) => matches(l.suggestion, filter))
        );

  const renderCard = (s: TextSuggestion, isStale = false) => (
    <SuggestionCard
      key={s.id}
      copy={copy}
      suggestion={s}
      isMine={isMine(s)}
      isUnsent={isUnsent(s) && !isLocal}
      canSupport={account.status === "signedIn"}
      supported={s.supporterUids.includes(account.uid)}
      canReview={
        account.isReviewer ? !isUnsent(s) : isLocal && !isMine(s)
      }
      isStale={isStale}
      isFocused={s.id === focusedId}
      disabled={api.busy}
      onAction={(action, target) => void handleAction(action, target)}
      onListen={listen}
    />
  );

  const importFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const incoming = await readSuggestionFile(file, path);
    onToast(incoming ? copy.importDone(api.importFile(incoming)) : copy.importFailed);
  };

  const ownLocal = isLocal ? all.filter(isMine) : [];
  const importButton = (
    <label className={`${quietBtn} cursor-pointer focus-within:ring-2 focus-within:ring-[var(--accent)]`}>
      {copy.importFileBtn}
      <input type="file" accept=".json,application/json" onChange={(e) => void importFile(e)} className="sr-only" />
    </label>
  );

  return (
    <div className="mx-auto max-w-3xl">
      <EditingPlayer key={path} copy={copy} audioUrl={audioUrl} handleRef={playerRef} />

      <header className="pt-6">
        <h1 className="font-serif text-2xl leading-snug font-medium text-[var(--text-primary)] [text-wrap:balance] sm:text-[28px]">
          {title}
        </h1>
        <p className="mt-2 max-w-[65ch] text-sm leading-relaxed text-[var(--text-secondary)]">{copy.guidance}</p>
      </header>

      {account.status === "signedOut" && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[var(--accent-soft)] px-4 py-3 text-sm text-[var(--text-primary)]">
          <span>{api.unsentCount > 0 ? copy.unsentSignIn(api.unsentCount) : copy.signInHint}</span>
          <button type="button" onClick={() => void account.signIn()} className={solidBtn}>
            {copy.signInBtn}
          </button>
        </div>
      )}
      {account.status === "signedIn" && <div className="mt-4">{importButton}</div>}
      {account.status === "signedIn" && api.unsentCount > 0 && !api.busy && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-950">
          <span>
            {copy.unsentRetry(api.unsentCount)} {api.syncError && errorText(api.syncError)}
          </span>
          <button type="button" onClick={() => void api.sendDrafts().then(reportSend)} className={solidBtn}>
            {copy.sendNowBtn}
          </button>
        </div>
      )}
      {account.status === "signedIn" && api.unsentCount === 0 && api.syncError && (
        <div role="alert" className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-950">
          <span>{errorText(api.syncError)}</span>
          <button type="button" onClick={() => void api.reload()} className={quietBtn}>
            {copy.retryBtn}
          </button>
        </div>
      )}
      {api.storageBlocked && api.unsentCount > 0 && (
        <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">
          {copy.saveFailed}
        </p>
      )}
      {isLocal && (
        <div className="mt-4 rounded-xl bg-[var(--bg-surface)] px-4 py-3 text-sm text-[var(--text-secondary)]">
          <p className="max-w-[65ch] leading-relaxed">{copy.localNotice}</p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {api.unsentCount > 0 && (
              <button
                type="button"
                onClick={() => void shareSuggestionFile(path, item.slug, ownLocal)}
                className={solidBtn}
              >
                {copy.shareFileBtn(api.unsentCount)}
              </button>
            )}
            {importButton}
          </div>
        </div>
      )}

      {failed ? (
        <div role="alert" className="mt-8 flex flex-wrap items-center gap-3 text-sm text-[var(--text-primary)]">
          <span>{copy.loadErrorNotice}</span>
          <button type="button" onClick={() => void load().then(setDoc)} className={quietBtn}>
            {copy.retryBtn}
          </button>
        </div>
      ) : !doc ? (
        <div role="status" className="flex items-center gap-2.5 py-16 text-sm text-[var(--text-secondary)]">
          <Loader2 className="h-5 w-5 animate-spin text-[var(--accent)]" aria-hidden="true" />
          {copy.loadingDraft}
        </div>
      ) : (
        <>
          {located.length > 0 && (
            <div className="mt-5 flex flex-wrap items-center gap-1.5">
              {filters.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={filter === f.id}
                  onClick={() => setFilter(f.id)}
                  className={`min-h-[40px] rounded-full px-3.5 text-xs font-medium transition-colors ${
                    filter === f.id
                      ? "bg-[var(--accent)] text-white"
                      : "text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--accent)]"
                  }`}
                >
                  {f.label}
                  {f.count > 0 && <span className="ml-1.5 tabular-nums opacity-80">{f.count}</span>}
                </button>
              ))}
              <label className="ml-auto inline-flex min-h-[40px] cursor-pointer items-center gap-2 text-xs font-medium text-[var(--text-secondary)]">
                <input
                  type="checkbox"
                  checked={cleanView}
                  onChange={(e) => setCleanView(e.target.checked)}
                  className="h-4 w-4 accent-[var(--accent)]"
                />
                {copy.cleanView}
              </label>
            </div>
          )}

          {(account.isReviewer || isLocal) && (
            <ReviewFinish
              copy={copy}
              item={item}
              rawText={doc.raw}
              segments={segments}
              api={api}
              account={account}
              onToast={onToast}
            />
          )}

          {index.stale.length > 0 && (
            <section className="mt-6">
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">{copy.staleTitle(index.stale.length)}</h2>
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">{copy.staleBody}</p>
              <ul className="mt-2 space-y-2">{index.stale.map((s) => (
                <li key={s.id}>{renderCard(s, true)}</li>
              ))}</ul>
            </section>
          )}

          <div className="mt-2">
            {visibleSegments.length === 0 && (
              <p className="py-10 text-sm text-[var(--text-secondary)]">{copy.filterEmpty}</p>
            )}
            {visibleSegments.map((seg) => {
              const here = index.bySegment.get(seg.index);
              const cards = cleanView && filter === "all"
                ? []
                : (here ?? []).map((l) => l.suggestion).filter((s) => matches(s, filter));
              const composing = composer?.segmentIndex === seg.index ? composer : null;
              return (
                <SegmentCard
                  key={seg.id}
                  copy={copy}
                  segment={seg}
                  located={here}
                  cleanView={cleanView}
                  focusedId={here?.some((l) => l.suggestion.id === focusedId) ? focusedId : ""}
                  hasAudio={Boolean(audioUrl)}
                  hideText={composing?.mode === "paragraph"}
                  onFocus={focus}
                  onEditParagraph={editParagraph}
                  onPlay={listen}
                >
                  {composing || cards.length > 0 ? (
                    <>
                      {composing && (
                        <SuggestionComposer
                          key={`${composing.mode}-${composing.mode === "edit" ? composing.suggestion.id : composing.mode === "phrase" ? composing.start : "p"}`}
                          copy={copy}
                          target={composing}
                          segment={seg}
                          segments={segments}
                          api={api}
                          defaultName={account.displayName}
                          willSend={account.status === "signedIn"}
                          onClose={() => setComposer(null)}
                          onEditExisting={editExisting}
                          onSubmit={(edits, meta) => void submit(edits, meta)}
                          onSaveEdit={(s, next) => {
                            setComposer(null);
                            void api
                              .edit(s, next)
                              .then((e) => onToast(e ? errorText(e) : copy.toastUpdated));
                          }}
                        />
                      )}
                      {cards.length > 0 && (
                        <ul className="mt-3 space-y-2">
                          {cards.map((s) => (
                            <li key={s.id} id={`sug-${s.id}`} className="scroll-mt-32">
                              {renderCard(s)}
                            </li>
                          ))}
                        </ul>
                      )}
                    </>
                  ) : null}
                </SegmentCard>
              );
            })}
          </div>
        </>
      )}

      {selection && (
        <button
          type="button"
          disabled={selection.tooLong}
          // Keep the selection alive until the click arrives.
          onPointerDown={(e) => e.preventDefault()}
          onClick={() => {
            const { segmentIndex, start, wrongText } = selection;
            clear();
            setComposer({ mode: "phrase", segmentIndex, start, wrongText });
          }}
          style={{ left: selection.x, top: selection.y }}
          className="fixed z-40 inline-flex min-h-[44px] -translate-x-1/2 items-center gap-2 rounded-full bg-[var(--accent)] px-5 text-sm font-semibold whitespace-nowrap text-white shadow-[0_8px_24px_rgba(19,78,64,0.28)] hover:bg-[var(--accent-hover)] disabled:bg-[var(--text-secondary)]"
        >
          {!selection.tooLong && <PencilLine className="h-4 w-4" aria-hidden="true" />}
          {selection.tooLong ? copy.selectionTooLong : copy.fixSelectionBtn}
        </button>
      )}
    </div>
  );
}
