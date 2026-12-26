import fs from "node:fs";
import https from "node:https";
import path from "node:path";

export const ARCHIVE_ORG_IAS3_HOST = "https://s3.us.archive.org";
export const ARCHIVE_ORG_DOWNLOAD_BASE = "https://archive.org/download";
export const DEFAULT_ARCHIVE_ORG_ITEM = "vipassana-bhavana-discourses";
/** Files < 18 MB (short/medium Folder 01/03/04 talks) stay in GitHub; files >= 18 MB (long Folder 02 / 1-hour talks) go to Archive.org. */
export const DEFAULT_ARCHIVE_THRESHOLD_BYTES = 18 * 1024 * 1024; // 18 MB

const VALID_IDENTIFIER_RE = /^[a-zA-Z0-9][a-zA-Z0-9._-]{2,99}$/;
const VALID_PATH_SEGMENT_RE = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,120}$/;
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
    !clean ||
    clean.length > 240 ||
    clean.includes("..") ||
    clean.includes("\\") ||
    clean.startsWith("/") ||
    clean.endsWith("/")
  ) {
    throw new Error(
      `Invalid Archive.org remote audio filename "${filename}".`
    );
  }
  const segments = clean.split("/");
  if (segments.length > 4) {
    throw new Error(
      `Invalid Archive.org remote audio filename "${filename}".`
    );
  }
  const leaf = segments[segments.length - 1];
  const dirs = segments.slice(0, -1);
  if (
    !VALID_REMOTE_FILENAME_RE.test(leaf) ||
    dirs.some((seg) => !VALID_PATH_SEGMENT_RE.test(seg))
  ) {
    throw new Error(
      `Invalid Archive.org remote audio filename "${filename}".`
    );
  }
  return clean;
}

function encodeArchiveOrgPath(remotePath: string): string {
  return remotePath
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

export function buildArchiveOrgPublicUrl(
  itemIdentifier: string,
  remoteFilename: string
): string {
  const safeId = validateArchiveOrgIdentifier(itemIdentifier);
  const safeFile = validateArchiveOrgRemoteFilename(remoteFilename);
  return `${ARCHIVE_ORG_DOWNLOAD_BASE}/${encodeURIComponent(safeId)}/${encodeArchiveOrgPath(safeFile)}`;
}

export function shouldHostOnArchiveOrg(
  sizeBytes: number,
  thresholdBytes = DEFAULT_ARCHIVE_THRESHOLD_BYTES
): boolean {
  return Number.isFinite(sizeBytes) && sizeBytes >= thresholdBytes;
}

function sanitizeHeaderValue(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .replace(/[–—]/g, "-")
    .replace(/[\r\n]+/g, " ")
    .replace(/[^\x20-\x7E]/g, "")
    .trim()
    .slice(0, 300);
}

function streamPutFile(
  targetUrl: string,
  localFilePath: string,
  headers: Record<string, string>,
  redirectsLeft = 3
): Promise<{ statusCode: number; body: string }> {
  return new Promise((resolve, reject) => {
    const parsed = new URL(targetUrl);
    const req = https.request(
      {
        protocol: parsed.protocol,
        hostname: parsed.hostname,
        port: parsed.port || 443,
        path: `${parsed.pathname}${parsed.search}`,
        method: "PUT",
        headers,
        timeout: 600_000,
      },
      (res) => {
        const statusCode = res.statusCode ?? 0;
        const location = res.headers.location;
        if (
          location &&
          [301, 302, 303, 307, 308].includes(statusCode) &&
          redirectsLeft > 0
        ) {
          res.resume();
          const nextUrl = new URL(location, targetUrl).toString();
          streamPutFile(nextUrl, localFilePath, headers, redirectsLeft - 1)
            .then(resolve)
            .catch(reject);
          return;
        }
        const chunks: Buffer[] = [];
        res.on("data", (chunk: Buffer) => chunks.push(chunk));
        res.on("end", () => {
          resolve({
            statusCode,
            body: Buffer.concat(chunks).toString("utf8"),
          });
        });
      }
    );

    req.on("timeout", () => {
      req.destroy(new Error("Archive.org IAS3 upload timed out after 600s."));
    });
    req.on("error", reject);

    const readStream = fs.createReadStream(localFilePath);
    readStream.on("error", (err) => {
      req.destroy(err);
      reject(err);
    });
    readStream.pipe(req);
  });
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

  const fileSize = fs.statSync(opts.localFilePath).size;
  const uploadUrl = `${ARCHIVE_ORG_IAS3_HOST}/${encodeURIComponent(itemIdentifier)}/${encodeArchiveOrgPath(remoteFilename)}`;

  const headers: Record<string, string> = {
    Authorization: `LOW ${creds.accessKey}:${creds.secretKey}`,
    "Content-Type": "audio/mpeg",
    "Content-Length": String(fileSize),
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

  const resp = await streamPutFile(uploadUrl, opts.localFilePath, headers);

  if (resp.statusCode < 200 || resp.statusCode >= 300) {
    throw new Error(
      `Archive.org IAS3 upload failed (HTTP ${resp.statusCode}): ${resp.body.slice(0, 400)}`
    );
  }

  return {
    ok: true,
    itemIdentifier,
    remoteFilename,
    uploadUrl,
    publicDownloadUrl: buildArchiveOrgPublicUrl(itemIdentifier, remoteFilename),
    sizeBytes: fileSize,
    httpStatus: resp.statusCode,
  };
}

/**
 * Atomically registers an Archive.org playback URL inside `public/content/archive.json`
 * under `discourseMeta[recordId].externalAudioUrls[lang]` (or `practiceMeta[recordId]`
 * when `recordId` starts with `practice::`).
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
    practiceMeta?: Record<
      string,
      {
        externalAudioUrls?: Partial<Record<"burm" | "eng" | "viet", string>>;
        [key: string]: unknown;
      }
    >;
    [key: string]: unknown;
  };

  const targetSection = params.recordId.startsWith("practice::")
    ? "practiceMeta"
    : "discourseMeta";

  if (!data[targetSection] || typeof data[targetSection] !== "object") {
    data[targetSection] = {};
  }
  const map = data[targetSection]!;
  if (!map[params.recordId]) {
    map[params.recordId] = {};
  }
  if (!map[params.recordId].externalAudioUrls) {
    map[params.recordId].externalAudioUrls = {};
  }
  map[params.recordId].externalAudioUrls![params.lang] = params.publicUrl;
  data.updatedAt = new Date().toISOString();

  const tmpPath = `${params.archiveJsonPath}.tmp.${process.pid}`;
  fs.writeFileSync(tmpPath, `${JSON.stringify(data, null, 2)}\n`, "utf8");
  fs.renameSync(tmpPath, params.archiveJsonPath);
}
