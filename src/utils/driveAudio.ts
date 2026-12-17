const DRIVE_FILE_ID_REGEX = /^[a-zA-Z0-9_-]{10,80}$/;

/**
 * Extracts a validated Google Drive file ID from common Drive download/view/preview URLs.
 * Returns null for non-Google-Drive URLs or malformed IDs.
 */
export function extractGoogleDriveFileId(rawUrl: string | undefined): string | null {
  if (!rawUrl) return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();
    if (
      host !== "drive.google.com" &&
      host !== "drive.usercontent.google.com" &&
      host !== "docs.google.com"
    ) {
      return null;
    }

    const queryId = parsed.searchParams.get("id")?.trim();
    if (queryId && DRIVE_FILE_ID_REGEX.test(queryId)) {
      return queryId;
    }

    const pathMatch = parsed.pathname.match(/\/file\/d\/([a-zA-Z0-9_-]{10,80})/);
    if (pathMatch && DRIVE_FILE_ID_REGEX.test(pathMatch[1])) {
      return pathMatch[1];
    }

    return null;
  } catch {
    return null;
  }
}

export function isValidGoogleDriveFileId(fileId: string): boolean {
  return DRIVE_FILE_ID_REGEX.test(fileId.trim());
}

/**
 * Same-origin Express Range-streaming proxy URL for native HTML5 <audio> playback
 * (bypasses Google Drive's `cross-origin-resource-policy: same-site` browser block).
 */
export function buildDriveProxyAudioUrl(fileId: string): string {
  return `/api/drive-audio?id=${encodeURIComponent(fileId.trim())}`;
}

/**
 * Google Drive's official embeddable preview player URL — works on 100% static
 * hosts like GitHub Pages where `/api/drive-audio` is unavailable.
 */
export function buildDriveEmbedPreviewUrl(fileId: string): string {
  return `https://drive.google.com/file/d/${encodeURIComponent(fileId.trim())}/preview`;
}

export interface ResolvedAudioSource {
  primaryUrl: string;
  driveFileId: string | null;
  embedFallbackUrl: string | null;
}

export function resolvePlayableAudioSource(rawUrl: string): ResolvedAudioSource {
  const driveFileId = extractGoogleDriveFileId(rawUrl);
  if (driveFileId) {
    return {
      primaryUrl: buildDriveProxyAudioUrl(driveFileId),
      driveFileId,
      embedFallbackUrl: buildDriveEmbedPreviewUrl(driveFileId),
    };
  }
  return {
    primaryUrl: rawUrl,
    driveFileId: null,
    embedFallbackUrl: null,
  };
}
