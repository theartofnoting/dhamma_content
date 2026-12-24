import {
  arrayRemove,
  arrayUnion,
  collection,
  doc,
  getDocs,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import {
  sanitizeSuggestion,
  type EditingErrorCategory,
  type TextSuggestion,
} from "../shared/burmeseSuggestions";
import { requireFirebaseDb } from "./firebaseClient";

/**
 * Shared yogi suggestions (ADR-019). Built for the free Firestore plan:
 * - no realtime listeners;
 * - each visit downloads only what changed since the previous one;
 * - a talk list costs one small document per talk that has activity.
 */
const TALKS = "burmese_editing_talks";
/** Re-read a short window so writes committed around the last sync are never missed. */
const SYNC_OVERLAP_MS = 15_000;

export type StoreErrorCode = "quota" | "offline" | "changed" | "conflict" | "denied" | "unknown";

export class SuggestionStoreError extends Error {
  constructor(readonly code: StoreErrorCode) {
    super(code);
  }
}

function toStoreError(error: unknown): SuggestionStoreError {
  if (error instanceof SuggestionStoreError) return error;
  const code = String((error as { code?: unknown })?.code ?? "");
  if (code.includes("resource-exhausted")) return new SuggestionStoreError("quota");
  if (code.includes("unavailable") || code.includes("deadline")) return new SuggestionStoreError("offline");
  if (code.includes("permission-denied")) return new SuggestionStoreError("denied");
  return new SuggestionStoreError("unknown");
}

async function guarded<T>(work: () => Promise<T>): Promise<T> {
  // The SDK queues writes forever while offline; fail fast so drafts stay visible as unsent.
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    throw new SuggestionStoreError("offline");
  }
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      work(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new SuggestionStoreError("offline")), 20_000);
      }),
    ]);
  } catch (error) {
    throw toStoreError(error);
  } finally {
    clearTimeout(timer);
  }
}

export function transcriptKey(targetFilePath: string): string {
  return targetFilePath.trim().replace(/[^a-zA-Z0-9_-]/g, "_");
}

const talkRef = (path: string) => doc(requireFirebaseDb(), TALKS, transcriptKey(path));
const suggestionsRef = (path: string) =>
  collection(requireFirebaseDb(), TALKS, transcriptKey(path), "suggestions");
const suggestionRef = (path: string, id: string) => doc(suggestionsRef(path), id);

const millis = (value: unknown) => (value instanceof Timestamp ? value.toMillis() : 0);

export async function fetchSuggestionChanges(
  path: string,
  sinceMs: number
): Promise<TextSuggestion[]> {
  return guarded(async () => {
    const base = suggestionsRef(path);
    const snap = await getDocs(
      sinceMs > 0
        ? query(
            base,
            where("updatedAt", ">", Timestamp.fromMillis(sinceMs - SYNC_OVERLAP_MS)),
            orderBy("updatedAt")
          )
        : query(base, orderBy("updatedAt"))
    );
    return snap.docs.flatMap((d) => {
      const data = d.data();
      const s = sanitizeSuggestion({
        ...data,
        id: d.id,
        createdAtMs: millis(data.createdAt),
        updatedAtMs: millis(data.updatedAt),
      });
      return s ? [s] : [];
    });
  });
}

/** Sends drafts. The id is chosen on the device, so a retry can never create a second copy. */
export async function createSuggestions(
  path: string,
  uid: string,
  drafts: readonly TextSuggestion[]
): Promise<void> {
  if (drafts.length === 0) return;
  await guarded(async () => {
    const batch = writeBatch(requireFirebaseDb());
    for (const d of drafts) {
      batch.set(suggestionRef(path, d.id), {
        segmentIndex: d.segmentIndex,
        anchorTag: d.anchorTag,
        start: d.start,
        wrongText: d.wrongText,
        rightText: d.rightText,
        contextBefore: d.contextBefore,
        contextAfter: d.contextAfter,
        comment: d.comment,
        errorType: d.errorType,
        audioSeconds: d.audioSeconds,
        authorUid: uid,
        authorName: d.authorName.replace(/@.*/, "").trim() || "Yogi",
        status: "pending",
        supporterUids: [],
        resolvedById: "",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    batch.set(talkRef(path), { lastActivityAt: serverTimestamp() }, { merge: true });
    await batch.commit();
  });
}

export async function editSuggestion(
  path: string,
  current: TextSuggestion,
  next: { rightText: string; comment: string; errorType: EditingErrorCategory }
): Promise<void> {
  await guarded(() =>
    updateDoc(suggestionRef(path, current.id), {
      ...next,
      ...(next.rightText === current.rightText ? {} : { supporterUids: [] }),
      updatedAt: serverTimestamp(),
    })
  );
}

export async function withdrawSuggestion(path: string, id: string): Promise<void> {
  await guarded(() =>
    updateDoc(suggestionRef(path, id), { status: "withdrawn", updatedAt: serverTimestamp() })
  );
}

export async function setSupport(
  path: string,
  id: string,
  uid: string,
  supports: boolean
): Promise<void> {
  await guarded(() =>
    updateDoc(suggestionRef(path, id), {
      supporterUids: supports ? arrayUnion(uid) : arrayRemove(uid),
      updatedAt: serverTimestamp(),
    })
  );
}

/**
 * Accepts one suggestion and closes the overlapping ones in a single step. Refuses when
 * the author changed or withdrew it meanwhile, or when an overlapping one already won.
 */
export async function acceptSuggestion(
  path: string,
  seen: TextSuggestion,
  overlappingIds: readonly string[]
): Promise<void> {
  await guarded(() =>
    runTransaction(requireFirebaseDb(), async (tx) => {
      const ref = suggestionRef(path, seen.id);
      const [target, ...others] = await Promise.all(
        [ref, ...overlappingIds.map((id) => suggestionRef(path, id))].map((r) => tx.get(r))
      );
      if (target.data()?.status !== "pending" || target.data()?.rightText !== seen.rightText) {
        throw new SuggestionStoreError("changed");
      }
      if (others.some((o) => o.data()?.status === "accepted")) {
        throw new SuggestionStoreError("conflict");
      }
      tx.update(ref, { status: "accepted", resolvedById: "", updatedAt: serverTimestamp() });
      for (const o of others) {
        if (o.data()?.status !== "pending") continue;
        tx.update(o.ref, {
          status: "rejected",
          resolvedById: seen.id,
          updatedAt: serverTimestamp(),
        });
      }
    })
  );
}

export async function rejectSuggestion(path: string, id: string): Promise<void> {
  await guarded(() =>
    updateDoc(suggestionRef(path, id), {
      status: "rejected",
      resolvedById: "",
      updatedAt: serverTimestamp(),
    })
  );
}

/** Undoes a decision, bringing back the alternatives that were closed because of it. */
export async function reopenSuggestion(
  path: string,
  id: string,
  closedByIt: readonly string[]
): Promise<void> {
  await guarded(async () => {
    const batch = writeBatch(requireFirebaseDb());
    for (const each of [id, ...closedByIt]) {
      batch.update(suggestionRef(path, each), {
        status: "pending",
        resolvedById: "",
        updatedAt: serverTimestamp(),
      });
    }
    batch.set(talkRef(path), { lastActivityAt: serverTimestamp() }, { merge: true });
    await batch.commit();
  });
}

export async function markTalkReviewed(path: string): Promise<void> {
  await guarded(() => setDoc(talkRef(path), { reviewedAt: serverTimestamp() }, { merge: true }));
}

/** Transcript keys that have suggestions nobody has finished reviewing. */
export async function fetchTalksNeedingReview(): Promise<Set<string>> {
  return guarded(async () => {
    const snap = await getDocs(collection(requireFirebaseDb(), TALKS));
    return new Set(
      snap.docs
        .filter((d) => millis(d.data().lastActivityAt) > millis(d.data().reviewedAt))
        .map((d) => d.id)
    );
  });
}
