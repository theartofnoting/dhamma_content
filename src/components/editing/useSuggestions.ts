import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { StoreErrorCode } from "../../services/suggestionStore";
import {
  loadCache,
  loadDrafts,
  migrateLegacyDrafts,
  saveCache,
  saveDrafts,
} from "../../services/suggestionLocalStore";
import { getSegmentAnchorTag, type DraftSegment } from "../../shared/burmeseEditingPortal";
import {
  adoptImported,
  buildContext,
  findOverlaps,
  indexSuggestions,
  judgeEdit,
  type EditingErrorCategory,
  type TextEdit,
  type TextSuggestion,
} from "../../shared/burmeseSuggestions";
import type { EditingAccount } from "./useEditingAccount";

export interface SubmitMeta {
  comment: string;
  errorType: EditingErrorCategory;
  authorName: string;
  audioSeconds: number;
}

export interface SendResult {
  sent: number;
  /** Someone had already proposed exactly this: counted as agreement instead. */
  agreed: number;
  /** Still on the device, waiting for sign-in, network or quota. */
  kept: number;
  error: StoreErrorCode | null;
}

const REFRESH_BEFORE_SEND_MS = 20_000;
const REFRESH_ON_RETURN_MS = 60_000;
const SEND_CHUNK = 100;

const store = () => import("../../services/suggestionStore");
const errorCode = (error: unknown): StoreErrorCode =>
  ((error as { code?: StoreErrorCode })?.code ?? "unknown") as StoreErrorCode;

function mergeById(
  current: readonly TextSuggestion[],
  incoming: readonly TextSuggestion[]
): TextSuggestion[] {
  const map = new Map(current.map((s) => [s.id, s]));
  for (const s of incoming) map.set(s.id, s);
  return [...map.values()];
}

function newId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  return `sug_${Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("")}`;
}

/** One transcript's suggestions: the shared list plus whatever this device has not sent. */
export function useSuggestions(
  path: string,
  legacyKey: string,
  segments: readonly DraftSegment[],
  account: EditingAccount
) {
  const { status, uid, isReviewer } = account;
  const isShared = status === "signedIn";
  const [shared, setShared] = useState<TextSuggestion[]>([]);
  const [drafts, setDraftState] = useState<TextSuggestion[]>([]);
  const [syncError, setSyncError] = useState<StoreErrorCode | null>(null);
  const [busy, setBusy] = useState(false);
  const [storageBlocked, setStorageBlocked] = useState(false);

  // Latest values for async work, so nothing decides on an outdated render.
  const sharedRef = useRef<TextSuggestion[]>([]);
  const draftsRef = useRef<TextSuggestion[]>([]);
  const syncedMsRef = useRef(0);
  const lastRefreshRef = useRef(0);
  const sendingRef = useRef<Promise<SendResult> | null>(null);
  const sessionRef = useRef("");
  const session = `${uid}|${path}`;
  sessionRef.current = session;

  const setDrafts = useCallback(
    (next: TextSuggestion[]) => {
      draftsRef.current = next;
      setDraftState(next);
      setStorageBlocked(!saveDrafts(path, next));
    },
    [path]
  );

  const putShared = useCallback(
    (incoming: readonly TextSuggestion[]) => {
      const next = mergeById(sharedRef.current, incoming);
      sharedRef.current = next;
      setShared(next);
      saveCache(uid, path, { syncedMs: syncedMsRef.current, items: next });
    },
    [path, uid]
  );

  const refresh = useCallback(async () => {
    if (!isShared) return;
    const { fetchSuggestionChanges } = await store();
    const incoming = await fetchSuggestionChanges(path, syncedMsRef.current);
    if (sessionRef.current !== session) return;
    lastRefreshRef.current = Date.now();
    syncedMsRef.current = Math.max(syncedMsRef.current, ...incoming.map((s) => s.updatedAtMs));
    putShared(incoming);
    setSyncError(null);
  }, [isShared, path, putShared, session]);

  // Unsent work first: it must survive no matter what the network does.
  useEffect(() => {
    if (segments.length === 0) return;
    const next = migrateLegacyDrafts(path, legacyKey, segments);
    draftsRef.current = next;
    setDraftState(next);
  }, [legacyKey, path, segments]);

  useEffect(() => {
    const cache = isShared ? loadCache(uid, path) : { syncedMs: 0, items: [] };
    sharedRef.current = cache.items;
    syncedMsRef.current = cache.syncedMs;
    lastRefreshRef.current = 0;
    setShared(cache.items);
    setSyncError(null);
    if (!isShared) return;
    refresh().catch((e) => setSyncError(errorCode(e)));
  }, [isShared, path, refresh, uid]);

  useEffect(() => {
    if (!isShared) return;
    const onReturn = () => {
      if (document.visibilityState !== "visible") return;
      if (Date.now() - lastRefreshRef.current < REFRESH_ON_RETURN_MS) return;
      refresh().catch((e) => setSyncError(errorCode(e)));
    };
    document.addEventListener("visibilitychange", onReturn);
    window.addEventListener("online", onReturn);
    return () => {
      document.removeEventListener("visibilitychange", onReturn);
      window.removeEventListener("online", onReturn);
    };
  }, [isShared, refresh]);

  const sharedIds = useMemo(() => new Set(shared.map((s) => s.id)), [shared]);
  const all = useMemo(
    () => [...shared, ...drafts.filter((d) => !sharedIds.has(d.id))],
    [drafts, shared, sharedIds]
  );
  const index = useMemo(() => indexSuggestions(segments, all), [all, segments]);

  const isUnsent = useCallback((s: TextSuggestion) => s.authorUid === "", []);
  const isMine = useCallback(
    (s: TextSuggestion) => s.authorUid === "" || (uid !== "" && s.authorUid === uid),
    [uid]
  );

  /** Sends every draft, re-checking each against the newest shared list first. */
  const sendDrafts = useCallback((): Promise<SendResult> => {
    if (sendingRef.current) return sendingRef.current;
    const run = async (): Promise<SendResult> => {
      const result: SendResult = { sent: 0, agreed: 0, kept: 0, error: null };
      if (!isShared) return { ...result, kept: draftsRef.current.length };
      setBusy(true);
      try {
        const api = await store();
        if (Date.now() - lastRefreshRef.current > REFRESH_BEFORE_SEND_MS) await refresh();
        const fresh = indexSuggestions(segments, sharedRef.current);
        const known = new Set(sharedRef.current.map((s) => s.id));
        const toSend: TextSuggestion[] = [];
        const drop = new Set<string>();
        for (const d of draftsRef.current) {
          if (d.status !== "pending" || known.has(d.id)) {
            drop.add(d.id);
            continue;
          }
          const loc = indexSuggestions(segments, [d]).located.get(d.id);
          if (!loc) continue; // Its phrase is gone; the yogi decides what to do with it.
          const placed = { ...d, segmentIndex: loc.segmentIndex, start: loc.start };
          const verdict = judgeEdit(segments, fresh, placed, isMine);
          if (verdict.kind !== "duplicate") {
            toSend.push(placed);
            continue;
          }
          const twin = verdict.existing.suggestion;
          if (twin.status === "pending" && twin.authorUid !== uid && !twin.supporterUids.includes(uid)) {
            await api.setSupport(path, twin.id, uid, true);
            putShared([{ ...twin, supporterUids: [...twin.supporterUids, uid] }]);
          }
          result.agreed++;
          drop.add(d.id);
        }
        if (drop.size > 0) setDrafts(draftsRef.current.filter((d) => !drop.has(d.id)));
        for (let i = 0; i < toSend.length; i += SEND_CHUNK) {
          const chunk = toSend.slice(i, i + SEND_CHUNK);
          await api.createSuggestions(path, uid, chunk);
          const now = Date.now();
          putShared(chunk.map((s) => ({ ...s, authorUid: uid, createdAtMs: now, updatedAtMs: now })));
          const done = new Set(chunk.map((s) => s.id));
          setDrafts(draftsRef.current.filter((d) => !done.has(d.id)));
          result.sent += chunk.length;
        }
        setSyncError(null);
      } catch (e) {
        result.error = errorCode(e);
        setSyncError(result.error);
      } finally {
        setBusy(false);
      }
      result.kept = draftsRef.current.length;
      return result;
    };
    sendingRef.current = run().finally(() => {
      sendingRef.current = null;
    });
    return sendingRef.current;
  }, [isMine, isShared, path, putShared, refresh, segments, setDrafts, uid]);

  /** Saves on the device first, then sends when signed in. */
  const submit = useCallback(
    async (edits: readonly TextEdit[], meta: SubmitMeta): Promise<SendResult> => {
      const now = Date.now();
      const created = edits.map((edit, i): TextSuggestion => {
        const seg = segments[edit.segmentIndex];
        return {
          id: newId(),
          ...edit,
          anchorTag: getSegmentAnchorTag(seg),
          ...buildContext(seg.text, edit.start, edit.start + edit.wrongText.length),
          comment: meta.comment.trim(),
          errorType: meta.errorType,
          audioSeconds: meta.audioSeconds,
          authorUid: "",
          authorName: meta.authorName.trim() || "Yogi",
          status: "pending",
          supporterUids: [],
          resolvedById: "",
          createdAtMs: now + i,
          updatedAtMs: now + i,
        };
      });
      setDrafts([...draftsRef.current, ...created]);
      // A send already under way may have taken its list before this one was added.
      if (sendingRef.current) await sendingRef.current;
      return sendDrafts();
    },
    [segments, sendDrafts, setDrafts]
  );

  /** Runs one change on the shared list; on refusal reloads so the screen shows the truth. */
  const act = useCallback(
    async (
      work: (api: Awaited<ReturnType<typeof store>>) => Promise<void>,
      changed: () => TextSuggestion[]
    ): Promise<StoreErrorCode | null> => {
      setBusy(true);
      try {
        await work(await store());
        const now = Date.now();
        putShared(changed().map((s) => ({ ...s, updatedAtMs: now })));
        return null;
      } catch (e) {
        await refresh().catch(() => {});
        return errorCode(e);
      } finally {
        setBusy(false);
      }
    },
    [putShared, refresh]
  );

  const patchDraft = useCallback(
    (id: string, patch: Partial<TextSuggestion>) => {
      setDrafts(
        draftsRef.current.map((d) => (d.id === id ? { ...d, ...patch, updatedAtMs: Date.now() } : d))
      );
      return null;
    },
    [setDrafts]
  );

  const edit = useCallback(
    async (
      s: TextSuggestion,
      next: Pick<TextSuggestion, "rightText" | "comment" | "errorType">
    ): Promise<StoreErrorCode | null> => {
      if (!sharedIds.has(s.id)) return patchDraft(s.id, next);
      const supporterUids = next.rightText === s.rightText ? s.supporterUids : [];
      return act(
        (api) => api.editSuggestion(path, s, next),
        () => [{ ...s, ...next, supporterUids }]
      );
    },
    [act, patchDraft, path, sharedIds]
  );

  const withdraw = useCallback(
    async (s: TextSuggestion): Promise<StoreErrorCode | null> => {
      if (!sharedIds.has(s.id)) {
        // Device-only mode keeps a record so a file shared earlier can be corrected by a newer one.
        if (status === "local") return patchDraft(s.id, { status: "withdrawn" });
        setDrafts(draftsRef.current.filter((d) => d.id !== s.id));
        return null;
      }
      return act(
        (api) => api.withdrawSuggestion(path, s.id),
        () => [{ ...s, status: "withdrawn" }]
      );
    },
    [act, patchDraft, path, setDrafts, sharedIds, status]
  );

  const toggleSupport = useCallback(
    (s: TextSuggestion): Promise<StoreErrorCode | null> => {
      const supports = !s.supporterUids.includes(uid);
      return act(
        (api) => api.setSupport(path, s.id, uid, supports),
        () => [
          {
            ...s,
            supporterUids: supports
              ? [...s.supporterUids, uid]
              : s.supporterUids.filter((u) => u !== uid),
          },
        ]
      );
    },
    [act, path, uid]
  );

  const decide = useCallback(
    async (s: TextSuggestion, decision: "accept" | "reject" | "reopen"): Promise<StoreErrorCode | null> => {
      const loc = index.located.get(s.id);
      const overlaps = loc ? findOverlaps(index, loc, s.id).map((l) => l.suggestion) : [];
      const pool = sharedIds.has(s.id) ? shared : drafts;
      const closedByIt = pool.filter((o) => o.resolvedById === s.id);
      let changes: TextSuggestion[];
      if (decision === "accept") {
        if (overlaps.some((o) => o.status === "accepted")) return "conflict";
        changes = [
          { ...s, status: "accepted", resolvedById: "" },
          ...overlaps.map((o) => ({ ...o, status: "rejected" as const, resolvedById: s.id })),
        ];
      } else if (decision === "reject") {
        changes = [{ ...s, status: "rejected", resolvedById: "" }];
      } else {
        changes = [s, ...closedByIt].map((o) => ({ ...o, status: "pending", resolvedById: "" }));
      }
      if (!sharedIds.has(s.id)) {
        setDrafts(mergeById(draftsRef.current, changes));
        return null;
      }
      const sharedChanges = changes.filter((c) => sharedIds.has(c.id));
      const failed = await act(
        (api) =>
          decision === "accept"
            ? api.acceptSuggestion(path, s, sharedChanges.slice(1).map((c) => c.id))
            : decision === "reject"
              ? api.rejectSuggestion(path, s.id)
              : api.reopenSuggestion(path, s.id, closedByIt.map((c) => c.id)),
        () => sharedChanges
      );
      // Clear the "needs review" flag only after checking nobody just added something.
      if (!failed && isReviewer && !sharedRef.current.some((o) => o.status === "pending")) {
        try {
          await refresh();
          if (!sharedRef.current.some((o) => o.status === "pending")) {
            await (await store()).markTalkReviewed(path);
          }
        } catch {
          // The talk simply stays listed as needing review.
        }
      }
      return failed;
    },
    [act, drafts, index, isReviewer, path, refresh, setDrafts, shared, sharedIds]
  );

  /** Takes in a shared file. Signed in, its suggestions wait here until sent. */
  const importFile = useCallback(
    (incoming: readonly TextSuggestion[]): number => {
      if (isShared) {
        const ids = new Set([...sharedRef.current, ...draftsRef.current].map((s) => s.id));
        const adopted = adoptImported(incoming, ids);
        setDrafts([...draftsRef.current, ...adopted]);
        return adopted.length;
      }
      const known = new Map(draftsRef.current.map((d) => [d.id, d]));
      const accepted = incoming.filter((s) => {
        const mine = known.get(s.id);
        if (!mine) return s.status === "pending";
        return mine.status === "pending" && mine.authorUid !== "" && s.updatedAtMs > mine.updatedAtMs;
      });
      setDrafts(mergeById(draftsRef.current, accepted));
      return accepted.length;
    },
    [isShared, setDrafts]
  );

  const reload = useCallback(async () => {
    try {
      await refresh();
    } catch (e) {
      setSyncError(errorCode(e));
    }
  }, [refresh]);

  return {
    all,
    index,
    unsentCount: countUnsent(drafts, sharedIds),
    syncError,
    storageBlocked,
    busy,
    isMine,
    isUnsent,
    submit,
    sendDrafts,
    edit,
    withdraw,
    toggleSupport,
    decide,
    importFile,
    reload,
  };
}

export type SuggestionsApi = ReturnType<typeof useSuggestions>;

function countUnsent(drafts: readonly TextSuggestion[], sharedIds: ReadonlySet<string>) {
  return drafts.filter((d) => d.status === "pending" && d.authorUid === "" && !sharedIds.has(d.id)).length;
}

export function countDrafts(path: string): number {
  return countUnsent(loadDrafts(path), new Set());
}
