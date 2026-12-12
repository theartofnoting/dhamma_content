import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  type Unsubscribe,
} from "firebase/firestore";
import {
  DEFAULT_LIVE_SESSION_ID,
  DEFAULT_LIVE_TARGET_LANGUAGE,
  isLiveTargetLanguage,
  type LiveTargetLanguage,
} from "../shared/liveTranslation";
import { db, handleFirestoreError, OperationType } from "./firebaseClient";

export type LiveSessionStatus = "live" | "standby" | "ended";

export interface LiveSessionRecord {
  id: string;
  title: string;
  youtubeUrl: string;
  youtubeVideoId: string;
  sourceLanguage: string;
  targetLanguage: LiveTargetLanguage;
  status: LiveSessionStatus;
  hostUid: string;
  captionCount: number;
  startedAtMs: number;
  updatedAtMs: number;
}

export interface LiveCaptionRecord {
  id: string;
  seq: number;
  sourceText: string;
  translatedText: string;
  targetLanguage: LiveTargetLanguage;
  hostUid: string;
  createdAtMs: number;
}

const LIVE_SESSIONS_COLLECTION = "live_sessions";

function timestampToMs(value: unknown): number {
  if (value instanceof Timestamp) return value.toMillis();
  if (
    value &&
    typeof value === "object" &&
    "toMillis" in value &&
    typeof (value as { toMillis?: unknown }).toMillis === "function"
  ) {
    return (value as { toMillis: () => number }).toMillis();
  }
  return 0;
}

function normalizeLiveSession(
  id: string,
  data: Record<string, unknown>
): LiveSessionRecord {
  const rawLang = String(data.targetLanguage ?? DEFAULT_LIVE_TARGET_LANGUAGE);
  const rawStatus = String(data.status ?? "standby");
  return {
    id,
    title: String(data.title ?? "Weekly Dhamma Talk"),
    youtubeUrl: String(data.youtubeUrl ?? ""),
    youtubeVideoId: String(data.youtubeVideoId ?? ""),
    sourceLanguage: String(data.sourceLanguage ?? "my"),
    targetLanguage: isLiveTargetLanguage(rawLang)
      ? rawLang
      : DEFAULT_LIVE_TARGET_LANGUAGE,
    status:
      rawStatus === "live" || rawStatus === "ended" ? rawStatus : "standby",
    hostUid: String(data.hostUid ?? ""),
    captionCount:
      typeof data.captionCount === "number" && Number.isFinite(data.captionCount)
        ? data.captionCount
        : 0,
    startedAtMs: timestampToMs(data.startedAt),
    updatedAtMs: timestampToMs(data.updatedAt),
  };
}

function normalizeLiveCaption(
  id: string,
  data: Record<string, unknown>
): LiveCaptionRecord {
  const rawLang = String(data.targetLanguage ?? DEFAULT_LIVE_TARGET_LANGUAGE);
  return {
    id,
    seq: typeof data.seq === "number" ? data.seq : 1,
    sourceText: String(data.sourceText ?? ""),
    translatedText: String(data.translatedText ?? ""),
    targetLanguage: isLiveTargetLanguage(rawLang)
      ? rawLang
      : DEFAULT_LIVE_TARGET_LANGUAGE,
    hostUid: String(data.hostUid ?? ""),
    createdAtMs: timestampToMs(data.createdAt),
  };
}

/**
 * Subscribes publicly (no auth required) to the active live broadcast metadata.
 */
export function subscribeLiveSession(
  onUpdate: (session: LiveSessionRecord | null) => void,
  onError?: (message: string) => void,
  sessionId: string = DEFAULT_LIVE_SESSION_ID
): Unsubscribe {
  const path = `${LIVE_SESSIONS_COLLECTION}/${sessionId}`;
  const ref = doc(db, LIVE_SESSIONS_COLLECTION, sessionId);
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onUpdate(null);
        return;
      }
      onUpdate(
        normalizeLiveSession(snap.id, snap.data() as Record<string, unknown>)
      );
    },
    (error) => {
      onError?.(
        error instanceof Error
          ? error.message
          : "Unable to subscribe to live broadcast status."
      );
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch {
        // surfaced via onError
      }
    }
  );
}

/**
 * Subscribes publicly (no auth required) to the real-time translated caption stream.
 * Bounded to the latest 250 segments ordered deterministically by seq.
 */
export function subscribeLiveCaptions(
  onUpdate: (captions: LiveCaptionRecord[]) => void,
  onError?: (message: string) => void,
  sessionId: string = DEFAULT_LIVE_SESSION_ID
): Unsubscribe {
  const path = `${LIVE_SESSIONS_COLLECTION}/${sessionId}/captions`;
  const captionsQuery = query(
    collection(db, LIVE_SESSIONS_COLLECTION, sessionId, "captions"),
    where("seq", ">=", 1),
    orderBy("seq", "asc"),
    limit(250)
  );
  return onSnapshot(
    captionsQuery,
    (snap) => {
      const items = snap.docs.map((d) =>
        normalizeLiveCaption(d.id, d.data() as Record<string, unknown>)
      );
      onUpdate(items);
    },
    (error) => {
      onError?.(
        error instanceof Error
          ? error.message
          : "Unable to load live translation captions."
      );
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch {
        // surfaced via onError
      }
    }
  );
}

/**
 * Owner-only: Creates or updates the active live session metadata in Firestore.
 */
export async function upsertLiveSession(params: {
  sessionId?: string;
  title: string;
  youtubeUrl: string;
  youtubeVideoId: string;
  sourceLanguage?: string;
  targetLanguage: LiveTargetLanguage;
  status: LiveSessionStatus;
  hostUid: string;
  captionCount: number;
}): Promise<void> {
  const sessionId = params.sessionId || DEFAULT_LIVE_SESSION_ID;
  const path = `${LIVE_SESSIONS_COLLECTION}/${sessionId}`;
  const ref = doc(db, LIVE_SESSIONS_COLLECTION, sessionId);

  const safeTitle = params.title.trim().slice(0, 200) || "Weekly Dhamma Talk";
  const safeYoutubeUrl = params.youtubeUrl.trim().slice(0, 300);
  const safeYoutubeVideoId = params.youtubeVideoId.trim().slice(0, 32);
  const safeSourceLang = (params.sourceLanguage || "my").trim().slice(0, 16);
  const safeCaptionCount = Math.max(0, Math.min(50000, Math.floor(params.captionCount)));

  try {
    const existingSnap = await getDoc(ref);
    if (!existingSnap.exists()) {
      await setDoc(ref, {
        title: safeTitle,
        youtubeUrl: safeYoutubeUrl,
        youtubeVideoId: safeYoutubeVideoId,
        sourceLanguage: safeSourceLang,
        targetLanguage: params.targetLanguage,
        status: params.status,
        hostUid: params.hostUid,
        captionCount: safeCaptionCount,
        startedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        title: safeTitle,
        youtubeUrl: safeYoutubeUrl,
        youtubeVideoId: safeYoutubeVideoId,
        sourceLanguage: safeSourceLang,
        targetLanguage: params.targetLanguage,
        status: params.status,
        hostUid: params.hostUid,
        captionCount: safeCaptionCount,
        ...(params.status === "live" && existingSnap.data()?.status !== "live"
          ? { startedAt: serverTimestamp() }
          : {}),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Owner-only: Publishes a finalized real-time translated caption segment to Firestore
 * so all public viewers on GitHub Pages receive it immediately via onSnapshot.
 */
export async function publishLiveCaption(params: {
  sessionId?: string;
  seq: number;
  sourceText: string;
  translatedText: string;
  targetLanguage: LiveTargetLanguage;
  hostUid: string;
}): Promise<void> {
  const sessionId = params.sessionId || DEFAULT_LIVE_SESSION_ID;
  const safeTranslated = params.translatedText.trim().slice(0, 2000);
  if (!safeTranslated) return;

  const safeSeq = Math.max(1, Math.min(50000, Math.floor(params.seq)));
  const safeSource = params.sourceText.trim().slice(0, 2000);
  const rand = Math.random().toString(36).slice(2, 8);
  const captionId = `cap_${String(safeSeq).padStart(5, "0")}_${rand}`;
  const path = `${LIVE_SESSIONS_COLLECTION}/${sessionId}/captions/${captionId}`;

  try {
    await setDoc(
      doc(db, LIVE_SESSIONS_COLLECTION, sessionId, "captions", captionId),
      {
        seq: safeSeq,
        sourceText: safeSource,
        translatedText: safeTranslated,
        targetLanguage: params.targetLanguage,
        hostUid: params.hostUid,
        createdAt: serverTimestamp(),
      }
    );

    await updateDoc(doc(db, LIVE_SESSIONS_COLLECTION, sessionId), {
      captionCount: safeSeq,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

/**
 * Owner-only: Clears previous captions from `live_sessions/current` before a new weekly talk.
 */
export async function clearLiveSessionCaptions(
  sessionId: string = DEFAULT_LIVE_SESSION_ID
): Promise<number> {
  const path = `${LIVE_SESSIONS_COLLECTION}/${sessionId}/captions`;
  try {
    const snap = await getDocs(
      query(
        collection(db, LIVE_SESSIONS_COLLECTION, sessionId, "captions"),
        where("seq", ">=", 1),
        orderBy("seq", "asc"),
        limit(250)
      )
    );
    await Promise.all(snap.docs.map((d) => deleteDoc(d.ref)));
    return snap.docs.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
