import type { User } from "firebase/auth";
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from "firebase/firestore";
import {
  isBootstrapProofreaderEmail,
  isOwnerEmail,
  isValidBurmeseTranscriptPath,
  isValidEmailAddress,
  MAX_DISPLAY_NAME_LENGTH,
  MAX_NOTE_LENGTH,
  MAX_PATCH_CONTEXT_LENGTH,
  MAX_PATCH_NOTE_LENGTH,
  MAX_PATCH_RIGHT_LENGTH,
  MAX_PATCH_WRONG_LENGTH,
  MAX_TEXT_LENGTH,
  normalizeEmailKey,
  type BurmeseErrorType,
  type BurmeseLivePatchRecord,
} from "../shared/burmeseProofread";
import {
  handleFirestoreError,
  isFirebaseConfigured,
  OperationType,
  requireFirebaseDb,
} from "./firebaseClient";

export interface AuthorizedProofreaderRecord {
  id: string;
  email: string;
  displayName: string;
  active: boolean;
  notes: string;
  addedByUid: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export type BurmeseRevisionStatus = "pending" | "pr_created" | "rejected";

export interface BurmeseRevisionRecord {
  id: string;
  collection: "discourses" | "practice";
  itemId: string;
  urlSlug: string;
  itemTitle: string;
  targetFilePath: string;
  originalText: string;
  proposedText: string;
  changedSegmentCount: number;
  proofreaderNote: string;
  authorUid: string;
  authorEmail: string;
  authorName: string;
  status: BurmeseRevisionStatus;
  prUrl: string;
  prBranch: string;
  prNumber: number;
  reviewerNote: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface EditorAccessResult {
  authorized: boolean;
  role: "owner" | "proofreader" | null;
  displayName: string;
  email: string;
  reason?: "unverified_email" | "not_allowlisted" | "inactive";
}

function toMillis(value: unknown): number {
  if (value instanceof Timestamp) return value.toMillis();
  if (
    value &&
    typeof value === "object" &&
    "toMillis" in value &&
    typeof (value as { toMillis: () => number }).toMillis === "function"
  ) {
    return (value as { toMillis: () => number }).toMillis();
  }
  return 0;
}

function generateSafeRevisionId(): string {
  const ts = Date.now().toString(36);
  const rand = Math.random().toString(36).slice(2, 10);
  return `rev_${ts}_${rand}`;
}

/**
 * Verifies whether a signed-in Firebase Google user is strictly authorized
 * as either the Owner Admin or an active allowlisted Burmese Proofreader.
 */
export async function verifyEditorAuthorization(
  user: User
): Promise<EditorAccessResult> {
  const email = (user.email ?? "").trim().toLowerCase();
  if (!email || !user.emailVerified) {
    return {
      authorized: false,
      role: null,
      displayName: user.displayName || email,
      email,
      reason: "unverified_email",
    };
  }

  if (isOwnerEmail(email)) {
    return {
      authorized: true,
      role: "owner",
      displayName: user.displayName?.trim() || "Owner Admin",
      email,
    };
  }

  const emailKey = normalizeEmailKey(email);
  const docPath = `authorized_proofreaders/${emailKey}`;
  try {
    const snap = await getDoc(
      doc(requireFirebaseDb(), "authorized_proofreaders", emailKey)
    );
    if (!snap.exists()) {
      if (isBootstrapProofreaderEmail(email)) {
        return {
          authorized: true,
          role: "proofreader",
          displayName: user.displayName?.trim() || "Sayadaw",
          email,
        };
      }
      return {
        authorized: false,
        role: null,
        displayName: user.displayName || email,
        email,
        reason: "not_allowlisted",
      };
    }

    const data = snap.data() as {
      email?: string;
      displayName?: string;
      active?: boolean;
    };
    const storedEmail = (data.email ?? "").trim().toLowerCase();
    if (storedEmail !== email) {
      return {
        authorized: false,
        role: null,
        displayName: user.displayName || email,
        email,
        reason: "not_allowlisted",
      };
    }

    if (data.active !== true) {
      return {
        authorized: false,
        role: null,
        displayName: data.displayName || user.displayName || email,
        email,
        reason: "inactive",
      };
    }

    return {
      authorized: true,
      role: "proofreader",
      displayName:
        (data.displayName ?? "").trim() || user.displayName?.trim() || email,
      email,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, docPath);
  }
}

export async function listAuthorizedProofreaders(): Promise<
  AuthorizedProofreaderRecord[]
> {
  const colPath = "authorized_proofreaders";
  try {
    const q = query(
      collection(requireFirebaseDb(), colPath),
      orderBy("createdAt", "desc"),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        email: String(data.email ?? ""),
        displayName: String(data.displayName ?? ""),
        active: Boolean(data.active),
        notes: String(data.notes ?? ""),
        addedByUid: String(data.addedByUid ?? ""),
        createdAtMs: toMillis(data.createdAt),
        updatedAtMs: toMillis(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, colPath);
  }
}

export async function addAuthorizedProofreader(params: {
  email: string;
  displayName: string;
  notes?: string;
  addedByUid: string;
}): Promise<AuthorizedProofreaderRecord> {
  const cleanEmail = params.email.trim().toLowerCase();
  const cleanName = params.displayName
    .trim()
    .slice(0, MAX_DISPLAY_NAME_LENGTH);
  const cleanNotes = (params.notes ?? "").trim().slice(0, 500);

  if (!isValidEmailAddress(cleanEmail)) {
    throw new Error("Please enter a valid Gmail address.");
  }
  if (!cleanName) {
    throw new Error("Please enter a display name (e.g., Sayadaw name).");
  }

  const emailKey = normalizeEmailKey(cleanEmail);
  const docPath = `authorized_proofreaders/${emailKey}`;

  try {
    await setDoc(doc(requireFirebaseDb(), "authorized_proofreaders", emailKey), {
      email: cleanEmail,
      displayName: cleanName,
      active: true,
      notes: cleanNotes,
      addedByUid: params.addedByUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const now = Date.now();
    return {
      id: emailKey,
      email: cleanEmail,
      displayName: cleanName,
      active: true,
      notes: cleanNotes,
      addedByUid: params.addedByUid,
      createdAtMs: now,
      updatedAtMs: now,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }
}

export async function updateAuthorizedProofreader(
  emailKey: string,
  updates: { displayName: string; active: boolean; notes: string }
): Promise<void> {
  const docPath = `authorized_proofreaders/${emailKey}`;
  try {
    await updateDoc(doc(requireFirebaseDb(), "authorized_proofreaders", emailKey), {
      displayName: updates.displayName.trim().slice(0, MAX_DISPLAY_NAME_LENGTH),
      active: Boolean(updates.active),
      notes: updates.notes.trim().slice(0, 500),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function removeAuthorizedProofreader(
  emailKey: string
): Promise<void> {
  const docPath = `authorized_proofreaders/${emailKey}`;
  try {
    await deleteDoc(doc(requireFirebaseDb(), "authorized_proofreaders", emailKey));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}

export async function submitBurmeseRevision(params: {
  collection: "discourses" | "practice";
  itemId: string;
  urlSlug: string;
  itemTitle: string;
  targetFilePath: string;
  originalText: string;
  proposedText: string;
  changedSegmentCount: number;
  proofreaderNote: string;
  authorUid: string;
  authorEmail: string;
  authorName: string;
}): Promise<BurmeseRevisionRecord> {
  const targetFilePath = params.targetFilePath.trim();
  if (!isValidBurmeseTranscriptPath(targetFilePath)) {
    throw new Error(
      "Only Burmese transcript files (*_burm.txt) under discourses or practice can be submitted."
    );
  }
  if (params.changedSegmentCount < 1) {
    throw new Error("Please make at least one edit before submitting.");
  }

  const originalText = params.originalText.slice(0, MAX_TEXT_LENGTH);
  const proposedText = params.proposedText.slice(0, MAX_TEXT_LENGTH);
  const proofreaderNote = params.proofreaderNote.trim().slice(0, MAX_NOTE_LENGTH);
  const itemTitle = params.itemTitle.trim().slice(0, 300) || params.urlSlug;
  const authorName =
    params.authorName.trim().slice(0, MAX_DISPLAY_NAME_LENGTH) ||
    params.authorEmail;
  const authorEmail = params.authorEmail.trim().toLowerCase().slice(0, 160);

  const revisionId = generateSafeRevisionId();
  const docPath = `burmese_revisions/${revisionId}`;

  try {
    await setDoc(doc(requireFirebaseDb(), "burmese_revisions", revisionId), {
      collection: params.collection,
      itemId: params.itemId.slice(0, 200),
      urlSlug: params.urlSlug.slice(0, 200),
      itemTitle,
      targetFilePath,
      originalText,
      proposedText,
      changedSegmentCount: Math.min(5000, Math.max(1, Math.round(params.changedSegmentCount))),
      proofreaderNote,
      authorUid: params.authorUid.slice(0, 128),
      authorEmail,
      authorName,
      status: "pending",
      prUrl: "",
      prBranch: "",
      prNumber: 0,
      reviewerNote: "",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const now = Date.now();
    return {
      id: revisionId,
      collection: params.collection,
      itemId: params.itemId,
      urlSlug: params.urlSlug,
      itemTitle,
      targetFilePath,
      originalText,
      proposedText,
      changedSegmentCount: params.changedSegmentCount,
      proofreaderNote,
      authorUid: params.authorUid,
      authorEmail,
      authorName,
      status: "pending",
      prUrl: "",
      prBranch: "",
      prNumber: 0,
      reviewerNote: "",
      createdAtMs: now,
      updatedAtMs: now,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }
}

function mapRevisionDoc(
  id: string,
  data: Record<string, unknown>
): BurmeseRevisionRecord {
  const statusRaw = String(data.status ?? "pending");
  const status: BurmeseRevisionStatus =
    statusRaw === "pr_created" || statusRaw === "rejected"
      ? statusRaw
      : "pending";
  return {
    id,
    collection: data.collection === "practice" ? "practice" : "discourses",
    itemId: String(data.itemId ?? ""),
    urlSlug: String(data.urlSlug ?? ""),
    itemTitle: String(data.itemTitle ?? ""),
    targetFilePath: String(data.targetFilePath ?? ""),
    originalText: String(data.originalText ?? ""),
    proposedText: String(data.proposedText ?? ""),
    changedSegmentCount: Number(data.changedSegmentCount ?? 0),
    proofreaderNote: String(data.proofreaderNote ?? ""),
    authorUid: String(data.authorUid ?? ""),
    authorEmail: String(data.authorEmail ?? ""),
    authorName: String(data.authorName ?? ""),
    status,
    prUrl: String(data.prUrl ?? ""),
    prBranch: String(data.prBranch ?? ""),
    prNumber: Number(data.prNumber ?? 0),
    reviewerNote: String(data.reviewerNote ?? ""),
    createdAtMs: toMillis(data.createdAt),
    updatedAtMs: toMillis(data.updatedAt),
  };
}

export async function listMyBurmeseRevisions(
  authorUid: string
): Promise<BurmeseRevisionRecord[]> {
  const colPath = "burmese_revisions";
  try {
    const q = query(
      collection(requireFirebaseDb(), colPath),
      where("authorUid", "==", authorUid),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapRevisionDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, colPath);
  }
}

export async function listAllBurmeseRevisions(): Promise<
  BurmeseRevisionRecord[]
> {
  const colPath = "burmese_revisions";
  try {
    const q = query(
      collection(requireFirebaseDb(), colPath),
      orderBy("createdAt", "desc"),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) =>
      mapRevisionDoc(d.id, d.data() as Record<string, unknown>)
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, colPath);
  }
}

export async function markRevisionPrCreated(
  revisionId: string,
  params: {
    prUrl: string;
    prBranch: string;
    prNumber: number;
    reviewerNote?: string;
  }
): Promise<void> {
  const docPath = `burmese_revisions/${revisionId}`;
  try {
    await updateDoc(doc(requireFirebaseDb(), "burmese_revisions", revisionId), {
      status: "pr_created",
      prUrl: params.prUrl.trim().slice(0, 300),
      prBranch: params.prBranch.trim().slice(0, 150),
      prNumber: Math.max(0, Math.round(params.prNumber)),
      reviewerNote: (params.reviewerNote ?? "").trim().slice(0, MAX_NOTE_LENGTH),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function markRevisionRejected(
  revisionId: string,
  reviewerNote: string
): Promise<void> {
  const docPath = `burmese_revisions/${revisionId}`;
  try {
    await updateDoc(doc(requireFirebaseDb(), "burmese_revisions", revisionId), {
      status: "rejected",
      reviewerNote: reviewerNote.trim().slice(0, MAX_NOTE_LENGTH),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function deleteBurmeseRevision(revisionId: string): Promise<void> {
  const docPath = `burmese_revisions/${revisionId}`;
  try {
    await deleteDoc(doc(requireFirebaseDb(), "burmese_revisions", revisionId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}

// ---------------------------------------------------------------------------
// Instant Auto-Live Burmese Highlight Patches (`burmese_live_patches`)
// Strictly PII-free: zero emails, zero UIDs, zero names stored.
// ---------------------------------------------------------------------------
const livePatchCache = new Map<
  string,
  { fetchedAt: number; patches: BurmeseLivePatchRecord[] }
>();
const LIVE_PATCH_CACHE_TTL_MS = 60_000;

export function invalidateBurmesePatchCache(targetFilePath?: string): void {
  if (targetFilePath) {
    livePatchCache.delete(targetFilePath.trim());
  } else {
    livePatchCache.clear();
  }
}

function generateSafePatchId(): string {
  const ts = Date.now().toString(36);
  const rand = Math.random().toString(36).slice(2, 10);
  return `patch_${ts}_${rand}`;
}

function normalizeErrorType(raw: unknown): BurmeseErrorType {
  if (
    raw === "pali_loanword" ||
    raw === "homophone" ||
    raw === "spelling" ||
    raw === "punctuation" ||
    raw === "missing_phrase"
  ) {
    return raw;
  }
  return "spelling";
}

function mapLivePatchDoc(
  id: string,
  data: Record<string, unknown>
): BurmeseLivePatchRecord {
  return {
    id,
    collection: data.collection === "practice" ? "practice" : "discourses",
    itemId: String(data.itemId ?? ""),
    urlSlug: String(data.urlSlug ?? ""),
    itemTitle: String(data.itemTitle ?? ""),
    targetFilePath: String(data.targetFilePath ?? ""),
    segmentIndex: Number(data.segmentIndex ?? 0),
    timestamp: String(data.timestamp ?? ""),
    wrongText: String(data.wrongText ?? ""),
    rightText: String(data.rightText ?? ""),
    contextSnippet: String(data.contextSnippet ?? ""),
    errorType: normalizeErrorType(data.errorType),
    note: String(data.note ?? ""),
    active: Boolean(data.active),
    createdAtMs: toMillis(data.createdAt),
    updatedAtMs: toMillis(data.updatedAt),
  };
}

/**
 * Public-safe reader for active Burmese highlight patches of a single `*_burm.txt` file.
 * Uses only `where("targetFilePath", "==", ...)` + `where("active", "==", true)` (no composite
 * orderBy index needed) and caches briefly in memory to preserve free Firestore Spark reads.
 */
export async function listActiveBurmesePatchesForFile(
  targetFilePath: string,
  forceRefresh = false
): Promise<BurmeseLivePatchRecord[]> {
  const cleanPath = targetFilePath.trim();
  if (!isFirebaseConfigured || !isValidBurmeseTranscriptPath(cleanPath)) {
    return [];
  }

  const cached = livePatchCache.get(cleanPath);
  if (
    !forceRefresh &&
    cached &&
    Date.now() - cached.fetchedAt < LIVE_PATCH_CACHE_TTL_MS
  ) {
    return cached.patches;
  }

  try {
    const q = query(
      collection(requireFirebaseDb(), "burmese_live_patches"),
      where("targetFilePath", "==", cleanPath),
      where("active", "==", true),
      limit(200)
    );
    const snap = await getDocs(q);
    const patches = snap.docs
      .map((d) => mapLivePatchDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => a.createdAtMs - b.createdAtMs);
    livePatchCache.set(cleanPath, { fetchedAt: Date.now(), patches });
    return patches;
  } catch {
    return cached?.patches ?? [];
  }
}

export async function listAllBurmeseLivePatches(): Promise<
  BurmeseLivePatchRecord[]
> {
  const colPath = "burmese_live_patches";
  try {
    const q = query(
      collection(requireFirebaseDb(), colPath),
      orderBy("createdAt", "desc"),
      limit(300)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) =>
      mapLivePatchDoc(d.id, d.data() as Record<string, unknown>)
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, colPath);
  }
}

export async function submitBurmeseLivePatch(params: {
  collection: "discourses" | "practice";
  itemId: string;
  urlSlug: string;
  itemTitle: string;
  targetFilePath: string;
  segmentIndex: number;
  timestamp: string;
  wrongText: string;
  rightText: string;
  contextSnippet: string;
  errorType: BurmeseErrorType;
  note?: string;
}): Promise<BurmeseLivePatchRecord> {
  const targetFilePath = params.targetFilePath.trim();
  if (!isValidBurmeseTranscriptPath(targetFilePath)) {
    throw new Error(
      "Only Burmese transcript files (*_burm.txt) can receive live patches."
    );
  }

  const wrongText = params.wrongText.trim().slice(0, MAX_PATCH_WRONG_LENGTH);
  const rightText = params.rightText.trim().slice(0, MAX_PATCH_RIGHT_LENGTH);
  if (!wrongText || !rightText) {
    throw new Error("Both the highlighted wrong word and the corrected word are required.");
  }
  if (wrongText === rightText) {
    throw new Error("The corrected text must differ from the highlighted text.");
  }

  const segmentIndex = Math.max(-1, Math.min(5000, Math.round(params.segmentIndex)));
  const timestamp = params.timestamp.trim().slice(0, 24);
  const contextSnippet = params.contextSnippet
    .trim()
    .slice(0, MAX_PATCH_CONTEXT_LENGTH);
  const errorType = normalizeErrorType(params.errorType);
  const note = (params.note ?? "").trim().slice(0, MAX_PATCH_NOTE_LENGTH);
  const itemTitle = params.itemTitle.trim().slice(0, 300) || params.urlSlug;

  const patchId = generateSafePatchId();
  const docPath = `burmese_live_patches/${patchId}`;

  try {
    await setDoc(doc(requireFirebaseDb(), "burmese_live_patches", patchId), {
      collection: params.collection,
      itemId: params.itemId.slice(0, 200),
      urlSlug: params.urlSlug.slice(0, 200),
      itemTitle,
      targetFilePath,
      segmentIndex,
      timestamp,
      wrongText,
      rightText,
      contextSnippet,
      errorType,
      note,
      active: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    invalidateBurmesePatchCache(targetFilePath);
    const now = Date.now();
    return {
      id: patchId,
      collection: params.collection,
      itemId: params.itemId,
      urlSlug: params.urlSlug,
      itemTitle,
      targetFilePath,
      segmentIndex,
      timestamp,
      wrongText,
      rightText,
      contextSnippet,
      errorType,
      note,
      active: true,
      createdAtMs: now,
      updatedAtMs: now,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }
}

export async function setBurmeseLivePatchActive(
  patchId: string,
  active: boolean,
  targetFilePath?: string
): Promise<void> {
  const docPath = `burmese_live_patches/${patchId}`;
  try {
    await updateDoc(doc(requireFirebaseDb(), "burmese_live_patches", patchId), {
      active: Boolean(active),
      updatedAt: serverTimestamp(),
    });
    invalidateBurmesePatchCache(targetFilePath);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function deleteBurmeseLivePatch(
  patchId: string,
  targetFilePath?: string
): Promise<void> {
  const docPath = `burmese_live_patches/${patchId}`;
  try {
    await deleteDoc(doc(requireFirebaseDb(), "burmese_live_patches", patchId));
    invalidateBurmesePatchCache(targetFilePath);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}

