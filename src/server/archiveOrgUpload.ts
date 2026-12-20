import fs from "node:fs";
import path from "node:path";

export const ARCHIVE_ORG_IAS3_HOST = "https://s3.us.archive.org";
export const ARCHIVE_ORG_DOWNLOAD_BASE = "https://archive.org/download";
export const DEFAULT_ARCHIVE_ORG_ITEM = "vipassana-bhavana-discourses";
/** Files < 18 MB (short/medium Folder 01/03/04 talks) stay in GitHub; files >= 18 MB (long Folder 02 / 1-hour talks) go to Archive.org. */
export const DEFAULT_ARCHIVE_THRESHOLD_BYTES = 18 * 1024 * 1024; // 18 MB

const VALID_IDENTIFIER_RE = /^[a-zA-Z0-9][a-zA-Z0-9._-]{2,99}$/;
const VALID_REMOTE_FILENAME_RE = /^[a-zA-Z0-9][a-zA-Z0-9._-]{1,180}\.(mp3|m4a|wav|ogg|opus)$/i;

export interface ArchiveOrgCredentials {
  accessKey: string;
  secretKey: string;
}

export interface ArchiveOrgUploadOptions {
  localFilePath: string;
  itemIdentifier?: string;
  remoteFilename?: string;
  title?: string;
  creator?: string;
  language?: "eng" | "vie" | "mya";
  description?: string;
  credentials?: ArchiveOrgCredentials;
}

export interface ArchiveOrgUploadResult {
  ok: boolean;
  itemIdentifier: string;
  remoteFilename: string;
  uploadUrl: string;
  publicDownloadUrl: string;
  sizeBytes: number;
  httpStatus: number;
}

export function getArchiveOrgCredentialsFromEnv(): ArchiveOrgCredentials | null {
  const accessKey = (
    process.env.ARCHIVE_ACCESS_KEY ||
    process.env.ARCHIVE_ORG_ACCESS_KEY ||
    process.env.IA_ACCESS_KEY ||
    ""
  ).trim();
  const secretKey = (
    process.env.ARCHIVE_SECRET_KEY ||
    process.env.ARCHIVE_ORG_SECRET_KEY ||
    process.env.IA_SECRET_KEY ||
    ""
  ).trim();
  if (!accessKey || !secretKey) return null;
  return { accessKey, secretKey };
}

export function validateArchiveOrgIdentifier(identifier: string): string {
  const clean = identifier.trim();
  if (!VALID_IDENTIFIER_RE.test(clean)) {
    throw new Error(
      `Invalid Archive.org item identifier "${identifier}". Use 3-100 alphanumeric, dot, underscore, or hyphen characters.`
    );
  }
  return clean;
}

export function validateArchiveOrgRemoteFilename(filename: string): string {
  const clean = filename.trim();
  if (
    !VALID_REMOTE_FILENAME_RE.test(clean) ||
    clean.includes("..") ||
    clean.includes("/") ||
    clean.includes("\\")
  ) {
    throw new Error(
      `Invalid Archive.org remote audio filename "${filename}".`
    );
  }
  return clean;
}

export function buildArchiveOrgPublicUrl(
  itemIdentifier: string,
  remoteFilename: string
): string {
  const safeId = validateArchiveOrgIdentifier(itemIdentifier);
  const safeFile = validateArchiveOrgRemoteFilename(remoteFilename);
  return `${ARCHIVE_ORG_DOWNLOAD_BASE}/${encodeURIComponent(safeId)}/${encodeURIComponent(safeFile)}`;
}

export function shouldHostOnArchiveOrg(
  sizeBytes: number,
  thresholdBytes = DEFAULT_ARCHIVE_THRESHOLD_BYTES
): boolean {
  return Number.isFinite(sizeBytes) && sizeBytes >= thresholdBytes;
}

function sanitizeHeaderValue(value: string): string {
  return value.replace(/[\r\n]+/g, " ").trim().slice(0, 300);
}

/**
 * Uploads a long discourse audio MP3 to Internet Archive using the IAS3 API
 * (`PUT https://s3.us.archive.org/<item>/<filename>`) with `LOW access:secret`
 * authorization and auto-bucket creation, returning the canonical public
 * `https://archive.org/download/<item>/<filename>` URL.
 */
export async function uploadAudioToArchiveOrg(
  opts: ArchiveOrgUploadOptions
): Promise<ArchiveOrgUploadResult> {
  const creds = opts.credentials ?? getArchiveOrgCredentialsFromEnv();
  if (!creds) {
    throw new Error(
      "Missing Archive.org credentials (ARCHIVE_ACCESS_KEY and ARCHIVE_SECRET_KEY)."
    );
  }

  if (!fs.existsSync(opts.localFilePath) || !fs.statSync(opts.localFilePath).isFile()) {
    throw new Error(`Local audio file does not exist: ${opts.localFilePath}`);
  }

  const itemIdentifier = validateArchiveOrgIdentifier(
    opts.itemIdentifier ||
      process.env.ARCHIVE_ORG_ITEM_ID ||
      DEFAULT_ARCHIVE_ORG_ITEM
  );
  const remoteFilename = validateArchiveOrgRemoteFilename(
    opts.remoteFilename || path.basename(opts.localFilePath)
  );

  const fileBuffer = fs.readFileSync(opts.localFilePath);
  const uploadUrl = `${ARCHIVE_ORG_IAS3_HOST}/${encodeURIComponent(itemIdentifier)}/${encodeURIComponent(remoteFilename)}`;

  const headers: Record<string, string> = {
    Authorization: `LOW ${creds.accessKey}:${creds.secretKey}`,
    "Content-Type": "audio/mpeg",
    "Content-Length": String(fileBuffer.length),
    "x-amz-auto-make-bucket": "1",
    "x-archive-meta-mediatype": "audio",
    "x-archive-meta-collection": "opensource_audio",
    "x-archive-queue-derive": "0",
  };

  if (opts.title) {
    headers["x-archive-meta-title"] = sanitizeHeaderValue(opts.title);
  }
  if (opts.creator) {
    headers["x-archive-meta-creator"] = sanitizeHeaderValue(opts.creator);
  }
  if (opts.language) {
    headers["x-archive-meta-language"] = opts.language;
  }
  if (opts.description) {
    headers["x-archive-meta-description"] = sanitizeHeaderValue(opts.description);
  }

  const resp = await fetch(uploadUrl, {
    method: "PUT",
    headers,
    body: fileBuffer,
    signal: AbortSignal.timeout(180000),
  });

  if (!resp.ok) {
    const errText = await resp.text();
    throw new Error(
      `Archive.org IAS3 upload failed (HTTP ${resp.status}): ${errText.slice(0, 400)}`
    );
  }

  return {
    ok: true,
    itemIdentifier,
    remoteFilename,
    uploadUrl,
    publicDownloadUrl: buildArchiveOrgPublicUrl(itemIdentifier, remoteFilename),
    sizeBytes: fileBuffer.length,
    httpStatus: resp.status,
  };
}

/**
 * Atomically registers an Archive.org playback URL inside `public/content/archive.json`
 * under `discourseMeta[recordId].externalAudioUrls[lang]`.
 */
export function registerArchiveOrgUrlInArchiveJson(params: {
  archiveJsonPath: string;
  recordId: string;
  lang: "burm" | "eng" | "viet";
  publicUrl: string;
}): void {
  const raw = fs.readFileSync(params.archiveJsonPath, "utf8");
  const data = JSON.parse(raw) as {
    updatedAt?: string;
    discourseMeta?: Record<
      string,
      {
        externalAudioUrls?: Partial<Record<"burm" | "eng" | "viet", string>>;
        [key: string]: unknown;
      }
    >;
    [key: string]: unknown;
  };

  if (!data.discourseMeta || typeof data.discourseMeta !== "object") {
    data.discourseMeta = {};
  }
  if (!data.discourseMeta[params.recordId]) {
    data.discourseMeta[params.recordId] = {};
  }
  if (!data.discourseMeta[params.recordId].externalAudioUrls) {
    data.discourseMeta[params.recordId].externalAudioUrls = {};
  }
  data.discourseMeta[params.recordId].externalAudioUrls![params.lang] =
    params.publicUrl;
  data.updatedAt = new Date().toISOString();

  const tmpPath = `${params.archiveJsonPath}.tmp.${process.pid}`;
  fs.writeFileSync(tmpPath, `${JSON.stringify(data, null, 2)}\n`, "utf8");
  fs.renameSync(tmpPath, params.archiveJsonPath);
}
