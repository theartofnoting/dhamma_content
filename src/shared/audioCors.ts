/**
 * DECISION (ADR-011 — Google Drive /preview Embed vs. Native HTML5 Audio):
 * 1. Real-browser verification showed Google Drive direct download endpoints
 *    (`drive.usercontent.google.com/download`, `drive.google.com/uc`, `docs.google.com/uc`)
 *    permanently reject all cross-site subresource requests sending `Sec-Fetch-Site: cross-site`
 *    with HTTP/2 403 Forbidden regardless of `crossOrigin` (Google Issue #319531488).
 *    Conversely, `https://drive.google.com/file/d/<id>/preview` returns HTTP/2 200 with no
 *    `X-Frame-Options` or `frame-ancestors` block and serves Google Drive's official embed player.
 * 2. Meanwhile `raw.githubusercontent.com` rejects `OPTIONS` preflight requests carrying
 *    `Range` with HTTP/2 403, so direct `<audio>` playback on non-Drive hosts MUST keep
 *    `crossOrigin` unset (`undefined`).
 */

const GOOGLE_DRIVE_AUDIO_HOSTS = new Set([
  "drive.usercontent.google.com",
  "drive.google.com",
  "docs.google.com",
]);

function isGoogleDriveAudioHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (GOOGLE_DRIVE_AUDIO_HOSTS.has(lower)) return true;
  return lower.endsWith(".googleusercontent.com");
}

export function resolveAudioCrossOrigin(
  _rawUrl: string
): "anonymous" | undefined {
  // Drive tracks render via `/preview` iframe instead of `<audio>`, and GitHub Raw / CDN hosts
  // must stay in default `no-cors` mode to avoid HTTP 403 on `OPTIONS`+`Range` preflights.
  return undefined;
}

export function extractGoogleDriveFileId(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed || !/^https?:\/\//i.test(trimmed)) return null;
  try {
    const parsed = new URL(trimmed);
    if (!isGoogleDriveAudioHost(parsed.hostname)) return null;

    const idParam = parsed.searchParams.get("id")?.trim();
    if (idParam && /^[a-zA-Z0-9_-]{10,}$/.test(idParam)) {
      return idParam;
    }

    const pathMatch = parsed.pathname.match(/\/file\/d\/([a-zA-Z0-9_-]{10,})/);
    if (pathMatch) {
      return pathMatch[1];
    }
    return null;
  } catch {
    return null;
  }
}

export function buildGoogleDrivePreviewEmbedUrl(rawUrl: string): string | null {
  const fileId = extractGoogleDriveFileId(rawUrl);
  return fileId
    ? `https://drive.google.com/file/d/${encodeURIComponent(fileId)}/preview`
    : null;
}

export function buildGoogleDriveFallbackOpenUrl(rawUrl: string): string | null {
  const fileId = extractGoogleDriveFileId(rawUrl);
  return fileId
    ? `https://drive.google.com/file/d/${encodeURIComponent(fileId)}/view`
    : null;
}
