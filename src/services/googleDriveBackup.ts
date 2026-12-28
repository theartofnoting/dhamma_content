import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  type User,
} from "firebase/auth";
import {
  DRIVE_BACKUP_ROOT_FOLDER,
  escapeDriveQueryLiteral,
  isAllowedAudioBackupSourceUrl,
  type WebsiteAudioBackupItem,
} from "../utils/driveAudioCatalog";
import { auth, requireFirebaseAuth, signOutFirebase } from "./firebaseClient";

export const SCOPES = ["https://www.googleapis.com/auth/drive.file"] as const;

const DRIVE_API_BASE = "https://www.googleapis.com/drive/v3/files";
const DRIVE_UPLOAD_BASE = "https://www.googleapis.com/upload/drive/v3/files";
const FOLDER_MIME = "application/vnd.google-apps.folder";

const driveProvider = new GoogleAuthProvider();
for (const scope of SCOPES) {
  driveProvider.addScope(scope);
}
driveProvider.setCustomParameters({ prompt: "select_account" });

// Access token is kept strictly in JS memory — never persisted to localStorage or sessionStorage.
let isSigningIn = false;
let cachedDriveAccessToken: string | null = null;

export interface DriveFolderInfo {
  id: string;
  name: string;
  webViewLink?: string;
}

export class DriveAuthExpiredError extends Error {
  constructor(message = "Google Drive session expired. Please sign in again.") {
    super(message);
    this.name = "DriveAuthExpiredError";
  }
}

export function initDriveBackupAuth(
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
): () => void {
  if (!auth) {
    onAuthFailure?.();
    return () => {};
  }
  return onAuthStateChanged(auth, (user) => {
    if (user) {
      if (cachedDriveAccessToken) {
        onAuthSuccess?.(user, cachedDriveAccessToken);
      } else if (!isSigningIn) {
        cachedDriveAccessToken = null;
        onAuthFailure?.();
      }
    } else {
      cachedDriveAccessToken = null;
      onAuthFailure?.();
    }
  });
}

export async function signInForGoogleDrive(): Promise<{
  user: User;
  accessToken: string;
}> {
  isSigningIn = true;
  try {
    const result = await signInWithPopup(requireFirebaseAuth(), driveProvider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error(
        "Google sign-in succeeded but did not return a Google Drive access token. Please try again and approve Drive access."
      );
    }
    cachedDriveAccessToken = credential.accessToken;
    return { user: result.user, accessToken: credential.accessToken };
  } finally {
    isSigningIn = false;
  }
}

export function getDriveAccessToken(): string | null {
  return cachedDriveAccessToken;
}

export function clearDriveAccessToken(): void {
  cachedDriveAccessToken = null;
}

export async function signOutDriveBackup(): Promise<void> {
  cachedDriveAccessToken = null;
  await signOutFirebase();
}

async function driveJsonFetch<T>(
  url: string,
  accessToken: string,
  init: RequestInit = {}
): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${accessToken}`);
  const res = await fetch(url, { ...init, headers });
  if (res.status === 401) {
    cachedDriveAccessToken = null;
    throw new DriveAuthExpiredError();
  }
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(
      `Google Drive API error (${res.status}): ${detail.slice(0, 180)}`
    );
  }
  return (await res.json()) as T;
}

export async function findDriveFolder(
  accessToken: string,
  folderName: string,
  parentId?: string
): Promise<DriveFolderInfo | null> {
  const safeName = escapeDriveQueryLiteral(folderName);
  const parentClause = parentId
    ? `'${escapeDriveQueryLiteral(parentId)}' in parents`
    : "'root' in parents";
  const q = `mimeType='${FOLDER_MIME}' and name='${safeName}' and ${parentClause} and trashed=false`;
  const params = new URLSearchParams({
    q,
    fields: "files(id,name,webViewLink)",
    pageSize: "5",
    spaces: "drive",
  });
  const data = await driveJsonFetch<{ files?: DriveFolderInfo[] }>(
    `${DRIVE_API_BASE}?${params.toString()}`,
    accessToken
  );
  return data.files?.[0] ?? null;
}

export async function findDriveRootBackupFolder(
  accessToken: string
): Promise<DriveFolderInfo | null> {
  return findDriveFolder(accessToken, DRIVE_BACKUP_ROOT_FOLDER);
}

export async function createDriveFolder(
  accessToken: string,
  folderName: string,
  parentId?: string
): Promise<DriveFolderInfo> {
  const metadata: Record<string, unknown> = {
    name: folderName,
    mimeType: FOLDER_MIME,
  };
  if (parentId) {
    metadata.parents = [parentId];
  }
  return driveJsonFetch<DriveFolderInfo>(
    `${DRIVE_API_BASE}?fields=id,name,webViewLink`,
    accessToken,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(metadata),
    }
  );
}

export async function ensureDriveFolder(
  accessToken: string,
  folderName: string,
  parentId: string | undefined,
  folderCache: Map<string, DriveFolderInfo>
): Promise<DriveFolderInfo> {
  const cacheKey = `${parentId ?? "root"}::${folderName}`;
  const cached = folderCache.get(cacheKey);
  if (cached) return cached;

  const existing = await findDriveFolder(accessToken, folderName, parentId);
  if (existing) {
    folderCache.set(cacheKey, existing);
    return existing;
  }

  const created = await createDriveFolder(accessToken, folderName, parentId);
  folderCache.set(cacheKey, created);
  return created;
}

export async function ensureDriveFolderPath(
  accessToken: string,
  segments: string[],
  folderCache: Map<string, DriveFolderInfo>
): Promise<{ rootFolder: DriveFolderInfo; leafFolder: DriveFolderInfo }> {
  const rootFolder = await ensureDriveFolder(
    accessToken,
    DRIVE_BACKUP_ROOT_FOLDER,
    undefined,
    folderCache
  );
  let current = rootFolder;
  for (const segment of segments) {
    current = await ensureDriveFolder(
      accessToken,
      segment,
      current.id,
      folderCache
    );
  }
  return { rootFolder, leafFolder: current };
}

export async function listDriveFileNamesInFolder(
  accessToken: string,
  folderId: string,
  existingFilesCache: Map<string, Set<string>>
): Promise<Set<string>> {
  const cached = existingFilesCache.get(folderId);
  if (cached) return cached;

  const names = new Set<string>();
  let pageToken: string | undefined;
  const safeParent = escapeDriveQueryLiteral(folderId);

  do {
    const params = new URLSearchParams({
      q: `'${safeParent}' in parents and mimeType!='${FOLDER_MIME}' and trashed=false`,
      fields: "nextPageToken,files(id,name)",
      pageSize: "1000",
      spaces: "drive",
    });
    if (pageToken) params.set("pageToken", pageToken);

    const data = await driveJsonFetch<{
      nextPageToken?: string;
      files?: Array<{ id: string; name: string }>;
    }>(`${DRIVE_API_BASE}?${params.toString()}`, accessToken);

    for (const file of data.files ?? []) {
      if (file.name) names.add(file.name);
    }
    pageToken = data.nextPageToken;
  } while (pageToken);

  existingFilesCache.set(folderId, names);
  return names;
}

async function sleep(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchAudioBlob(
  sourceUrl: string,
  signal?: AbortSignal
): Promise<Blob> {
  if (!isAllowedAudioBackupSourceUrl(sourceUrl)) {
    throw new Error(`Blocked untrusted audio source URL: ${sourceUrl}`);
  }
  const res = await fetch(sourceUrl, { signal });
  if (!res.ok) {
    throw new Error(`Failed to fetch audio (${res.status}) from ${sourceUrl}`);
  }
  const blob = await res.blob();
  if (blob.size < 256) {
    throw new Error(`Audio file appears empty (${blob.size} bytes)`);
  }
  return blob;
}

/**
 * Uploads one audio item to Google Drive using Resumable Upload (`uploadType=resumable`).
 * Automatically skips if a file with the same name already exists in the target folder.
 */
export async function syncAudioItemToDrive(params: {
  accessToken: string;
  item: WebsiteAudioBackupItem;
  folderCache: Map<string, DriveFolderInfo>;
  existingFilesCache: Map<string, Set<string>>;
  signal?: AbortSignal;
}): Promise<{ status: "uploaded" | "skipped"; rootFolder: DriveFolderInfo }> {
  const { accessToken, item, folderCache, existingFilesCache, signal } = params;

  const { rootFolder, leafFolder } = await ensureDriveFolderPath(
    accessToken,
    item.folderSegments,
    folderCache
  );

  const existingNames = await listDriveFileNamesInFolder(
    accessToken,
    leafFolder.id,
    existingFilesCache
  );
  if (existingNames.has(item.fileName)) {
    return { status: "skipped", rootFolder };
  }

  const blob = await fetchAudioBlob(item.sourceUrl, signal);
  const contentType = blob.type || item.mimeType || "audio/mpeg";

  for (let attempt = 1; attempt <= 3; attempt++) {
    const initRes = await fetch(`${DRIVE_UPLOAD_BASE}?uploadType=resumable`, {
      method: "POST",
      signal,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json; charset=UTF-8",
        "X-Upload-Content-Type": contentType,
        "X-Upload-Content-Length": String(blob.size),
      },
      body: JSON.stringify({
        name: item.fileName,
        parents: [leafFolder.id],
      }),
    });

    if (initRes.status === 401) {
      cachedDriveAccessToken = null;
      throw new DriveAuthExpiredError();
    }

    if (!initRes.ok) {
      if ((initRes.status === 429 || initRes.status >= 500) && attempt < 3) {
        await sleep(2000 * attempt);
        continue;
      }
      const errText = await initRes.text().catch(() => "");
      throw new Error(
        `Drive upload init failed (${initRes.status}): ${errText.slice(0, 160)}`
      );
    }

    const uploadUrl = initRes.headers.get("Location");
    if (!uploadUrl) {
      throw new Error("Drive resumable upload did not return a Location URL.");
    }

    const putRes = await fetch(uploadUrl, {
      method: "PUT",
      signal,
      headers: {
        "Content-Type": contentType,
      },
      body: blob,
    });

    if (putRes.status === 401) {
      cachedDriveAccessToken = null;
      throw new DriveAuthExpiredError();
    }

    if (putRes.ok) {
      existingNames.add(item.fileName);
      return { status: "uploaded", rootFolder };
    }

    if ((putRes.status === 429 || putRes.status >= 500) && attempt < 3) {
      await sleep(2500 * attempt);
      continue;
    }

    const putErr = await putRes.text().catch(() => "");
    throw new Error(
      `Drive upload failed (${putRes.status}): ${putErr.slice(0, 160)}`
    );
  }

  throw new Error(`Upload failed for ${item.fileName}`);
}
