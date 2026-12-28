import "dotenv/config";
import express from "express";
import fs from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import type { ReadableStream as WebReadableStream } from "node:stream/web";
import { fileURLToPath } from "node:url";
import { isValidGoogleDriveFileId } from "./src/utils/driveAudio.ts";
import {
  buildCatalogFromEntries,
  encodeAssetPath,
  isPublicDiscourseAsset,
  publicDiscourseMeta,
  type CatalogResponse,
  type RawAssetEntry,
} from "./src/shared/catalog.ts";
import { scanFileBooksOnDisk } from "./src/server/fileBooks.ts";
import type { ArchiveStoreData } from "./src/types/archive.ts";
import { validateSafeAssetRelativePath } from "./src/shared/validation.ts";
import {
  DEFAULT_GEMINI_VOICE,
  generateDiscourseAudioResumable,
  generateDiscourseWav,
  type TtsTargetLang,
} from "./src/server/geminiTts.ts";
import {
  DEFAULT_CHIRP_VOICES,
  DEFAULT_PITCH,
  DEFAULT_SPEAKING_RATE,
  findExistingExternalAudioInArchiveJson,
  generateChirpDiscourseMp3,
  loadVietPaliLookupMap,
  synthesizePaliFlashcardMp3,
  type ChirpTargetLang,
  type PaliFlashcardLang,
} from "./src/server/cloudChirpTts.ts";
import { PALI_GLOSSARY } from "./src/data/paliGlossary.ts";
import {
  getArchiveOrgCredentialsFromEnv,
  registerArchiveOrgUrlInArchiveJson,
  uploadAudioToArchiveOrg,
} from "./src/server/archiveOrgUpload.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PUBLIC_DIR = path.resolve(__dirname, "public");
const ASSETS_ROOT = path.resolve(PUBLIC_DIR, "assets");

const DEFAULT_GITHUB_OWNER = (
  process.env.VITE_GITHUB_OWNER || "theartofnoting"
).trim();
const DEFAULT_GITHUB_REPO = (
  process.env.VITE_GITHUB_REPO || "dhamma_content"
).trim();
const DEFAULT_GITHUB_BRANCH = (
  process.env.VITE_GITHUB_BRANCH || "main"
).trim();

const CACHE_TTL_MS = 5 * 60 * 1000;
const MAX_TREE_CACHE_ENTRIES = 12;
const MAX_TEXT_CACHE_ENTRIES = 200;

const githubTreeCache = new Map<
  string,
  { fetchedAt: number; entries: RawAssetEntry[] }
>();
const remoteTextCache = new Map<string, { fetchedAt: number; text: string }>();

function setBoundedCache<K, V>(
  map: Map<K, V>,
  key: K,
  value: V,
  maxSize: number
): void {
  if (map.has(key)) {
    map.delete(key);
  } else if (map.size >= maxSize) {
    const oldestKey = map.keys().next().value;
    if (oldestKey !== undefined) {
      map.delete(oldestKey);
    }
  }
  map.set(key, value);
}

function resolveSafeAssetPath(rawPath: string): string | null {
  const clean = validateSafeAssetRelativePath(rawPath);
  if (!clean) return null;

  const relativeToPublic = clean.slice("public/".length);
  const resolved = path.resolve(PUBLIC_DIR, relativeToPublic);
  if (!resolved.startsWith(ASSETS_ROOT + path.sep)) {
    return null;
  }

  // Symlink confinement check on nearest existing ancestor inside ASSETS_ROOT
  try {
    const realAssetsRoot = fs.existsSync(ASSETS_ROOT)
      ? fs.realpathSync(ASSETS_ROOT)
      : ASSETS_ROOT;
    let cursor = path.dirname(resolved);
    while (cursor.length >= ASSETS_ROOT.length && !fs.existsSync(cursor)) {
      const parent = path.dirname(cursor);
      if (parent === cursor) break;
      cursor = parent;
    }
    if (fs.existsSync(cursor)) {
      const realCursor = fs.realpathSync(cursor);
      if (
        realCursor !== realAssetsRoot &&
        !realCursor.startsWith(realAssetsRoot + path.sep)
      ) {
        return null;
      }
    }
  } catch {
    return null;
  }

  return resolved;
}

function scanLocalAssets(dir: string, entries: RawAssetEntry[]): void {
  if (!fs.existsSync(dir)) return;
  for (const dirent of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, dirent.name);
    if (dirent.isDirectory()) {
      const dirLower = dirent.name.toLowerCase();
      if (
        (dirLower === "images" || dirLower === "aistudio" || dirLower === "pali") &&
        dir === ASSETS_ROOT
      ) {
        continue;
      }
      scanLocalAssets(fullPath, entries);
    } else if (dirent.isFile()) {
      const relFromPublic = path
        .relative(PUBLIC_DIR, fullPath)
        .split(path.sep)
        .join("/");
      const stat = fs.statSync(fullPath);
      entries.push({
        path: `public/${relFromPublic}`,
        size: stat.size,
        source: "local",
        url: `/${encodeAssetPath(relFromPublic)}`,
      });
    }
  }
}

async function fetchGitHubTreeEntries(
  owner: string,
  repo: string,
  branch: string,
  forceRefresh = false
): Promise<RawAssetEntry[]> {
  const cacheKey = `${owner}/${repo}@${branch}`;
  const cached = githubTreeCache.get(cacheKey);
  if (!forceRefresh && cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
    return cached.entries;
  }

  try {
    const url = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/trees/${encodeURIComponent(branch)}?recursive=1`;
    const response = await fetch(url, {
      signal: AbortSignal.timeout(10000),
      headers: {
        Accept: "application/vnd.github+json",
        "User-Agent": "vipassana-bhavana-archive",
      },
    });

    if (!response.ok) {
      return cached?.entries ?? [];
    }

    const payload = (await response.json()) as {
      tree?: Array<{ path: string; type: string; size?: number }>;
    };

    const rawBase = `https://raw.githubusercontent.com/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/${encodeURIComponent(branch)}`;
    const entries: RawAssetEntry[] = (payload.tree ?? [])
      .filter(
        (node) =>
          node.type === "blob" &&
          node.path.startsWith("public/assets/") &&
          !node.path.startsWith("public/assets/images/") &&
          !node.path.startsWith("public/assets/aistudio/") &&
          !node.path.startsWith("public/assets/pali/")
      )
      .map((node) => ({
        path: node.path,
        size: node.size ?? 0,
        source: "github" as const,
        url: `${rawBase}/${encodeAssetPath(node.path)}`,
      }));

    setBoundedCache(
      githubTreeCache,
      cacheKey,
      { fetchedAt: Date.now(), entries },
      MAX_TREE_CACHE_ENTRIES
    );
    return entries;
  } catch {
    return cached?.entries ?? [];
  }
}

async function getDiscoveredCatalog(
  forceRefresh = false
): Promise<CatalogResponse> {
  const localEntries: RawAssetEntry[] = [];
  scanLocalAssets(ASSETS_ROOT, localEntries);

  const githubEntries = await fetchGitHubTreeEntries(
    DEFAULT_GITHUB_OWNER,
    DEFAULT_GITHUB_REPO,
    DEFAULT_GITHUB_BRANCH,
    forceRefresh
  );

  let archive: Partial<ArchiveStoreData> = {};
  try {
    archive = JSON.parse(
      fs.readFileSync(path.resolve(PUBLIC_DIR, "content", "archive.json"), "utf8")
    ) as Partial<ArchiveStoreData>;
  } catch {
    // Books only lose their cross-checks with archive.json.
  }
  const { books, problems } = scanFileBooksOnDisk(PUBLIC_DIR, archive);
  for (const problem of problems) console.warn(`Book left out: ${problem}`);

  return {
    ...buildCatalogFromEntries(
      [...localEntries, ...githubEntries],
      `${DEFAULT_GITHUB_OWNER}/${DEFAULT_GITHUB_REPO}`
    ),
    books,
  };
}

async function createServer() {
  const app = express();
  const isProd = process.env.NODE_ENV === "production";
  app.disable("x-powered-by");

  const cspDirectives = [
    "default-src 'self'",
    isProd
      ? "script-src 'self' https://apis.google.com https://accounts.google.com"
      : "script-src 'self' 'unsafe-inline' https://apis.google.com https://accounts.google.com",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com data:",
    "img-src 'self' data: blob: https://raw.githubusercontent.com https://avatars.githubusercontent.com https://lh3.googleusercontent.com",
    "media-src 'self' blob: https://raw.githubusercontent.com https://drive.usercontent.google.com https://*.googleusercontent.com https://drive.google.com https://archive.org https://*.archive.org",
    "worker-src 'self' blob:",
    "connect-src 'self' https://api.github.com https://raw.githubusercontent.com https://*.googleapis.com https://*.firebaseio.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com wss://*.firebaseio.com https://archive.org https://*.archive.org",
    "frame-src 'self' https://docs.google.com https://drive.google.com https://*.firebaseapp.com https://accounts.google.com",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join("; ");

  // Security headers (omits X-Frame-Options / frame-ancestors so iframe preview works cleanly)
  app.use((req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader(
      "Permissions-Policy",
      "camera=(), microphone=(), geolocation=()"
    );
    res.setHeader("Content-Security-Policy", cspDirectives);

    // Block accidental exposure of VCS metadata, env files, dotfiles, and source maps
    const decodedPath = (() => {
      try {
        return decodeURIComponent(req.path || "").toLowerCase();
      } catch {
        return (req.path || "").toLowerCase();
      }
    })();
    const segments = decodedPath.split("/").filter(Boolean);
    const isBlockedSensitivePath =
      segments.some(
        (seg) =>
          seg === ".git" ||
          seg === ".env" ||
          seg.startsWith(".env.") ||
          seg === ".htaccess" ||
          seg === ".htpasswd"
      ) || decodedPath.endsWith(".map");

    if (isBlockedSensitivePath) {
      res.status(404).end();
      return;
    }

    next();
  });

  // Enforce the same gate for direct static paths in the dev and production server.
  app.use((req, res, next) => {
    let pathname: string;
    try { pathname = decodeURIComponent(req.path).replace(/\\/g, "/"); }
    catch { return res.status(404).end(); }
    const match = pathname.match(/(?:^|\/)assets\/(.*)$/i);
    if (match && !isPublicDiscourseAsset("public/assets/" + match[1])) {
      return res.status(404).end();
    }
    next();
  });
  app.get("/content/archive.json", (_req, res) => {
    try {
      const archive = JSON.parse(fs.readFileSync(path.resolve(PUBLIC_DIR, "content", "archive.json"), "utf8"));
      res.setHeader("Cache-Control", "no-store");
      res.json({ ...archive, discourseMeta: publicDiscourseMeta(archive.discourseMeta),
        practiceMeta: publicDiscourseMeta(archive.practiceMeta) });
    } catch { res.status(503).end(); }
  });

  // --- Public Read-Only Catalog & Transcripts ---
  // DECISION (ADR-012): Mirror static Vite dist/pali-audio-manifest.json in dev mode.
  app.get("/pali-audio-manifest.json", (_req, res) => {
    const paliAudioDir = path.resolve(ASSETS_ROOT, "pali", "audio");
    const files = fs.existsSync(paliAudioDir)
      ? fs
          .readdirSync(paliAudioDir, { withFileTypes: true })
          .filter((d) => d.isFile() && /\.(mp3|wav)$/i.test(d.name))
          .filter((d) => fs.statSync(path.join(paliAudioDir, d.name)).size > 44)
          .map((d) => d.name)
          .sort()
      : [];
    res.setHeader("Cache-Control", "no-store");
    res.json({ files });
  });

  app.get("/api/catalog", async (req, res) => {
    try {
      const forceRefresh = req.query.refresh === "1";
      const catalog = await getDiscoveredCatalog(forceRefresh);
      res.setHeader("Cache-Control", "no-store");
      res.json(catalog);
    } catch (error) {
      console.error("Catalog discovery error:", error);
      res.status(500).json({ error: "Unable to discover discourse assets." });
    }
  });

  app.get("/api/text", async (req, res) => {
    const rawPath =
      typeof req.query.path === "string" ? req.query.path.trim() : "";
    const forceRefresh = req.query.refresh === "1";

    const safeRelPath = validateSafeAssetRelativePath(rawPath);
    if (!safeRelPath || !safeRelPath.toLowerCase().endsWith(".txt")) {
      res.status(400).json({ error: "Invalid transcript path." });
      return;
    }

    if (!isPublicDiscourseAsset(safeRelPath)) return res.status(404).end();
    const resolvedLocal = resolveSafeAssetPath(safeRelPath);
    if (
      resolvedLocal &&
      fs.existsSync(resolvedLocal) &&
      fs.statSync(resolvedLocal).isFile()
    ) {
      const text = fs.readFileSync(resolvedLocal, "utf-8");
      res.setHeader("Cache-Control", "no-store");
      res.setHeader("Content-Type", "text/plain; charset=utf-8");
      res.send(text);
      return;
    }

    const cacheKey = `${DEFAULT_GITHUB_OWNER}/${DEFAULT_GITHUB_REPO}@${DEFAULT_GITHUB_BRANCH}:${safeRelPath}`;
    const cached = remoteTextCache.get(cacheKey);
    if (!forceRefresh && cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
      res.setHeader("Content-Type", "text/plain; charset=utf-8");
      res.send(cached.text);
      return;
    }

    try {
      const rawBase = `https://raw.githubusercontent.com/${encodeURIComponent(DEFAULT_GITHUB_OWNER)}/${encodeURIComponent(DEFAULT_GITHUB_REPO)}/${encodeURIComponent(DEFAULT_GITHUB_BRANCH)}`;
      const upstream = await fetch(`${rawBase}/${encodeAssetPath(safeRelPath)}`, {
        signal: AbortSignal.timeout(10000),
        headers: { "User-Agent": "vipassana-bhavana-archive" },
      });
      if (!upstream.ok) {
        res.status(upstream.status).json({
          error: `Transcript not found (HTTP ${upstream.status}).`,
        });
        return;
      }
      const text = await upstream.text();
      setBoundedCache(
        remoteTextCache,
        cacheKey,
        { fetchedAt: Date.now(), text },
        MAX_TEXT_CACHE_ENTRIES
      );
      res.setHeader("Content-Type", "text/plain; charset=utf-8");
      res.send(text);
    } catch {
      res.status(502).json({ error: "Unable to load transcript from GitHub." });
    }
  });

  // Same-origin HTTP Range streaming proxy for public Google Drive Burmese MP3s.
  // Google Drive sends `cross-origin-resource-policy: same-site` and strips CORS headers
  // on browser audio requests; proxying validated Drive file IDs enables native <audio>
  // playback and Range seeking with zero GitHub repo bloat and zero RAM buffering.
  app.get("/api/drive-audio", async (req, res) => {
    const fileId =
      typeof req.query.id === "string" ? req.query.id.trim() : "";
    if (!isValidGoogleDriveFileId(fileId)) {
      res.status(400).json({ error: "Invalid Google Drive file ID." });
      return;
    }

    const upstreamUrl = `https://drive.usercontent.google.com/download?id=${encodeURIComponent(fileId)}&export=download&confirm=t`;
    const forwardHeaders: Record<string, string> = {
      "User-Agent": "vipassana-bhavana-archive",
    };
    const rangeHeader = req.headers.range;
    if (typeof rangeHeader === "string" && /^bytes=\d*-\d*$/i.test(rangeHeader.trim())) {
      forwardHeaders.Range = rangeHeader.trim();
    }

    const controller = new AbortController();
    req.on("close", () => controller.abort());

    try {
      const upstream = await fetch(upstreamUrl, {
        headers: forwardHeaders,
        redirect: "follow",
        signal: controller.signal,
      });

      const contentType = upstream.headers.get("content-type") || "audio/mpeg";
      if (!upstream.ok || contentType.toLowerCase().includes("text/html")) {
        res.status(upstream.ok ? 502 : upstream.status).json({
          error: "Unable to stream Google Drive audio.",
        });
        return;
      }

      res.status(upstream.status);
      res.setHeader("Content-Type", contentType);
      res.setHeader("Accept-Ranges", upstream.headers.get("accept-ranges") || "bytes");
      res.setHeader("Cache-Control", "public, max-age=3600");
      const contentLength = upstream.headers.get("content-length");
      if (contentLength) res.setHeader("Content-Length", contentLength);
      const contentRange = upstream.headers.get("content-range");
      if (contentRange) res.setHeader("Content-Range", contentRange);

      if (!upstream.body) {
        res.end();
        return;
      }
      const nodeStream = Readable.fromWeb(
        upstream.body as unknown as WebReadableStream<Uint8Array>
      );
      nodeStream.on("error", () => {
        if (!res.headersSent) {
          res.status(502).end();
        } else {
          res.end();
        }
      });
      nodeStream.pipe(res);
    } catch (err) {
      if ((err as { name?: string })?.name === "AbortError") {
        return;
      }
      if (!res.headersSent) {
        res.status(502).json({ error: "Google Drive audio stream failed." });
      }
    }
  });

  // DECISION (ADR-008 — Zero Runtime AI Cost & GitHub Static Parity):
  // We intentionally DO NOT expose a runtime `/api/pali/pronounce` endpoint that calls
  // Gemini TTS on visitor clicks. Production runs on static GitHub Pages (`theartofnoting.com`),
  // and runtime AI generation would either fail on GitHub Pages or burn API quota/billing on
  // ephemeral servers. Instead, all Pāli/Burmese/English/Vietnamese audio clips are generated
  // ONCE offline via `npx tsx scripts/generate-gemini-tts.ts --pali` and committed permanently
  // to GitHub under `public/assets/pali/audio/<termId>_<lang>.wav`.

  if (!isProd) {
    const isLoopbackRequest = (req: express.Request): boolean => {
      const remoteAddr = req.socket.remoteAddress || "";
      return (
        remoteAddr === "127.0.0.1" ||
        remoteAddr === "::1" ||
        remoteAddr === "::ffff:127.0.0.1"
      );
    };

    app.use("/api/tts", express.json({ limit: "64kb" }));

    app.get("/api/tts/status", async (req, res) => {
      if (!isLoopbackRequest(req)) {
        res.status(403).json({ error: "Restricted to localhost in dev mode." });
        return;
      }
      const envNames = Object.keys(process.env)
        .filter((k) =>
          /^(GOOGLE|GEMINI|CLOUD|TTS|ARCHIVE|IA_|S3_|IAS3)/i.test(k)
        )
        .sort();
      const googleCloudKey = (process.env.GOOGLE_CLOUD_API_KEY || "").trim();
      const hasArchiveCreds = Boolean(getArchiveOrgCredentialsFromEnv());
      const payload: Record<string, unknown> = {
        ok: true,
        detectedEnvNames: envNames,
        hasGoogleCloudApiKey: googleCloudKey.length > 0,
        hasArchiveOrgCredentials: hasArchiveCreds,
      };
      if (req.query.voices === "1" && googleCloudKey) {
        try {
          const resp = await fetch(
            "https://texttospeech.googleapis.com/v1/voices",
            {
              headers: { "x-goog-api-key": googleCloudKey },
              signal: AbortSignal.timeout(15000),
            }
          );
          payload.voicesHttpStatus = resp.status;
          if (resp.ok) {
            const data = (await resp.json()) as {
              voices?: Array<{
                name: string;
                languageCodes: string[];
                ssmlGender?: string;
                naturalSampleRateHertz?: number;
              }>;
            };
            const chirpEn = (data.voices ?? [])
              .filter(
                (v) =>
                  v.name.includes("Chirp3-HD") &&
                  v.languageCodes.includes("en-US")
              )
              .map((v) => ({ name: v.name, gender: v.ssmlGender }));
            const chirpVi = (data.voices ?? [])
              .filter(
                (v) =>
                  v.name.includes("Chirp3-HD") &&
                  v.languageCodes.includes("vi-VN")
              )
              .map((v) => ({ name: v.name, gender: v.ssmlGender }));
            payload.chirpEnCount = chirpEn.length;
            payload.chirpViCount = chirpVi.length;
            payload.chirpEn = chirpEn;
            payload.chirpVi = chirpVi;
          } else {
            const errText = await resp.text();
            payload.voicesError = errText.slice(0, 500);
          }
        } catch (err) {
          payload.voicesError =
            err instanceof Error ? err.message : "Failed to query Cloud TTS voices.";
        }
      }
      res.setHeader("Cache-Control", "no-store");
      res.json(payload);
    });

    const SAMPLES_DIR = path.resolve(__dirname, "training", "tts_samples");
    const SAFE_SAMPLE_FILENAME_RE = /^[a-zA-Z0-9][a-zA-Z0-9._-]{1,120}\.mp3$/;

    const SAMPLE_DESCRIPTIONS: Record<string, { label: string; detail: string; order?: number }> = {
      "edge_pali_te_shruti_female.mp3": {
        order: 0.01,
        label: "Edge TTS Pāli 0A (Mới) — Nữ Telugu không nuốt âm -a cuối (te-IN-ShrutiNeural · -12%)",
        detail: "Chuyển Pāli sang chữ Telugu (giữ rõ âm -a cuối như tassa, dukkha, nibbāna, anicca): Namo tassa bhagavato arahato sammāsambuddhassa · Vipassanā, Satipaṭṭhāna, Saṃsāra, Paṭiccasamuppāda, Anicca, Dukkha, Anattā, Kilesa, Upādānakkhandha, Nibbāna · Sabbarasaṃ dhammaraso jināti.",
      },
      "edge_pali_te_mohan_male.mp3": {
        order: 0.02,
        label: "Edge TTS Pāli 0B (Mới) — Nam Telugu không nuốt âm -a cuối (te-IN-MohanNeural · -12%)",
        detail: "Cùng đoạn Pāli chữ Telugu trên bằng giọng nam trầm rõ (không nuốt nguyên âm -a cuối từ).",
      },
      "edge_pali_si_thilini_female.mp3": {
        order: 0.1,
        label: "Edge TTS Pāli 1A — Nữ Sinhala Theravāda (si-LK-ThiliniNeural · -12%)",
        detail: "Chuyển Pāli sang chữ Sinhala: Namo tassa bhagavato arahato sammāsambuddhassa · Vipassanā, Satipaṭṭhāna, Saṃsāra, Paṭiccasamuppāda, Anicca, Dukkha, Anattā, Kilesa, Upādānakkhandha, Nibbāna · Sabbarasaṃ dhammaraso jināti.",
      },
      "edge_pali_si_sameera_male.mp3": {
        order: 0.2,
        label: "Edge TTS Pāli 1B — Nam Sinhala Theravāda (si-LK-SameeraNeural · -12%)",
        detail: "Cùng đoạn tụng & thuật ngữ Pāli chuẩn Theravāda trên bằng giọng nam Sinhala.",
      },
      "edge_pali_hi_swara_female.mp3": {
        order: 0.3,
        label: "Edge TTS Pāli 2A — Nữ Hindi Devanagari (hi-IN-SwaraNeural · -12%)",
        detail: "Chuyển Pāli sang chữ Devanagari: Namo tassa... Vipassanā, Satipaṭṭhāna, Saṃsāra, Paṭiccasamuppāda, Nibbāna, Sabbarasaṃ dhammaraso jināti.",
      },
      "edge_pali_hi_madhur_male.mp3": {
        order: 0.4,
        label: "Edge TTS Pāli 2B — Nam Hindi Devanagari (hi-IN-MadhurNeural · -12%)",
        detail: "Cùng đoạn Pāli chữ Devanagari bằng giọng nam Hindi trầm rõ.",
      },
      "edge_pali_en_ava_multilingual.mp3": {
        order: 0.5,
        label: "Edge TTS Pāli 3 — Đa ngôn ngữ Anh-Việt (en-US-AvaMultilingualNeural · -10%)",
        detail: "Đối chiếu giọng đa ngôn ngữ đọc Pāli trong câu tiếng Anh + câu tiếng Việt (dùng phiên âm CSV) — minh họa hạn chế không có SSML IPA của Edge TTS.",
      },
      "wavenet_5001_vi_wavenet_A_088_p-25.mp3": {
        order: 1,
        label: "Mẫu 1A (Nữ trầm · WaveNet-A · tốc độ 0.88 · hạ trầm -2.5) — Bài 5.001",
        detail: "Giọng nữ tiếng Việt hạ trầm -2.5 bán cung, nhịp 0.88 (vi-VN-Wavenet-A). Êm dịu, ấm áp, phát âm rõ chữ R Pāli và giữ nguyên 100% chú thích trong ngoặc đơn.",
      },
      "wavenet_5001_vi_wavenet_C_088_p-25.mp3": {
        order: 2,
        label: "Mẫu 1B (Nữ trầm · WaveNet-C · tốc độ 0.88 · hạ trầm -2.5) — Bài 5.001",
        detail: "Giọng nữ tiếng Việt thứ hai hạ trầm -2.5 bán cung, nhịp 0.88 (vi-VN-Wavenet-C). Rõ chữ, khoan thai, dễ so sánh với WaveNet-A.",
      },
      "wavenet_5001_vi_wavenet_A_088_p0.mp3": {
        order: 3,
        label: "Mẫu 1C (Nữ nguyên cao độ · WaveNet-A · tốc độ 0.88 · pitch 0) — Bài 5.001",
        detail: "Giọng nữ WaveNet-A ở tốc độ 0.88, giữ nguyên cao độ (pitch 0) để đối chiếu trực tiếp với bản hạ trầm -2.5 ở Mẫu 1A.",
      },
      "wavenet_5001_vi_wavenet_D_088_p-30.mp3": {
        order: 4,
        label: "Mẫu 1D (Nam trầm sâu · WaveNet-D · tốc độ 0.88 · hạ trầm -3.0) — Bài 5.001",
        detail: "Giọng nam WaveNet-D hạ tốc độ xuống 0.88 và hạ trầm sâu hơn (-3.0 bán cung) — trầm ấm, đĩnh đạc, rõ chữ R Pāli.",
      },
      "wavenet_5001_en_wavenet_F_088_p-20.mp3": {
        order: 5,
        label: "Mẫu 2A (Tiếng Anh · Nữ trầm · WaveNet-F · 0.88 · hạ trầm -2.0) — Bài 5.001",
        detail: "Giọng nữ tiếng Anh trầm ấm, khoan thai (en-US-Wavenet-F, nhịp 0.88, pitch -2.0).",
      },
      "wavenet_5001_en_wavenet_J_088_p-25.mp3": {
        order: 6,
        label: "Mẫu 2B (Tiếng Anh · Nam trầm sâu · WaveNet-J · 0.88 · hạ trầm -2.5) — Bài 5.001",
        detail: "Giọng nam tiếng Anh hạ tốc độ 0.88 và trầm sâu hơn (en-US-Wavenet-J, pitch -2.5).",
      },
      "wavenet_5001_vi_wavenet_D_090.mp3": {
        order: 7,
        label: "Đối chiếu trước đó — Tiếng Việt · WaveNet-D · 0.90 (pitch 0) — Bài 5.001",
        detail: "Bản WaveNet-D tốc độ 0.90, chưa hạ trầm.",
      },
      "wavenet_5001_vi_wavenet_B_090.mp3": {
        order: 8,
        label: "Đối chiếu trước đó — Tiếng Việt · WaveNet-B · 0.90 (pitch 0) — Bài 5.001",
        detail: "Bản WaveNet-B tốc độ 0.90, chưa hạ trầm.",
      },
      "wavenet_5001_vi_charon_088.mp3": {
        order: 9,
        label: "Đối chiếu trước đó — Tiếng Việt · Chirp 3: HD Charon · 0.88 — Bài 5.001",
        detail: "Giọng Chirp 3: HD Charon (nhịp 0.88) trên đúng đoạn bài 5.001.",
      },
      "wavenet_5001_en_wavenet_J_092.mp3": {
        order: 10,
        label: "Đối chiếu trước đó — Tiếng Anh · WaveNet-J · 0.92 (pitch 0) — Bài 5.001",
        detail: "Bản WaveNet-J tốc độ 0.92, chưa hạ trầm.",
      },
      "wavenet_5001_en_wavenet_D_092.mp3": {
        order: 11,
        label: "Đối chiếu trước đó — Tiếng Anh · WaveNet-D · 0.92 (pitch 0) — Bài 5.001",
        detail: "Bản WaveNet-D tốc độ 0.92, chưa hạ trầm.",
      },
      "voice_1010_charon_ssml_open_088.mp3": {
        order: 11,
        label: "Lưu trữ 1.010 — Chirp3-HD-Charon 0.88 + SSML IPA · Mở đầu 1.010",
        detail: "Mẫu bài 1.010 dùng vi-VN-Chirp3-HD-Charon (nhịp 0.88) + SSML IPA cho từ Pāli chữ R.",
      },
      "voice_1010_charon_ssml_r_terms_088.mp3": {
        order: 12,
        label: "Lưu trữ 1.010 — Chirp3-HD-Charon 0.88 + SSML IPA · Kiểm tra từ chữ R",
        detail: "Kiểm tra dày đặc toàn bộ các từ Pāli có chữ R (arahato, Arahant, arahatta, nāma-rūpa, rūpa, saṃsāra, dvāra, ārammaṇa, Sabbarasaṃ dhammaraso, ratana).",
      },
      "voice_1010_neural2d_open_088.mp3": {
        order: 13,
        label: "Lưu trữ 1.010 — Neural2-D 0.88 · Mở đầu bài 1.010",
        detail: "Giọng vi-VN-Neural2-D (nhịp 0.88) để đối chiếu với Chirp3-HD-Charon.",
      },
      "voice_1010_enceladus_085_lp.mp3": {
        order: 14,
        label: "Lưu trữ 1.010 — Enceladus 0.85 · Mở đầu 1.010",
        detail: "Giọng Chirp 3: HD Enceladus 0.85.",
      },
      "voice_1010_story_enceladus_085.mp3": {
        order: 15,
        label: "Lưu trữ 1.010 — Enceladus 0.85 · Đoạn kể chuyện ngài Mālukyaputta",
        detail: "Cùng giọng Chirp 3: HD Enceladus 0.85 ở đoạn kể chuyện.",
      },
      "voice_1010_algieba_085_lp.mp3": {
        order: 16,
        label: "Lưu trữ 1.010 — Algieba 0.85 · Mở đầu 1.010",
        detail: "Giọng Chirp 3: HD Algieba 0.85.",
      },
      "voice_1010_story_algieba_085.mp3": {
        order: 17,
        label: "Lưu trữ 1.010 — Algieba 0.85 · Đoạn kể chuyện ngài Mālukyaputta",
        detail: "Cùng giọng Chirp 3: HD Algieba 0.85 ở đoạn kể chuyện.",
      },
      "voice_1010_charon_085_lp.mp3": {
        order: 18,
        label: "Lưu trữ 1.010 — Charon 0.85 · Mở đầu 1.010 (chất giọng 1.009)",
        detail: "Chất giọng bài 1.009 hạ nhịp từ 0.93 xuống 0.85.",
      },
      "voice_1010_story_charon_085.mp3": {
        order: 19,
        label: "Lưu trữ 1.010 — Charon 0.85 · Đoạn kể chuyện ngài Mālukyaputta",
        detail: "Cùng giọng Charon 0.85 ở đoạn kể chuyện.",
      },
      "compare_4.006_A_current_chirp.mp3": {
        order: 20,
        label: "Lưu trữ 4.006 — Phương án A (Chirp Charon cũ)",
        detail: "Mẫu đối chiếu cũ của bài 4.006.",
      },
      "compare_4.006_B_chirp_ssml_ipa.mp3": {
        order: 21,
        label: "Lưu trữ 4.006 — Phương án B (SSML IPA)",
        detail: "Mẫu đối chiếu cũ của bài 4.006.",
      },
      "compare_4.006_C_chirp_lang_en.mp3": {
        order: 22,
        label: "Lưu trữ 4.006 — Phương án C (lang en-US)",
        detail: "Mẫu đối chiếu cũ của bài 4.006.",
      },
      "compare_4.006_D_neural2d_ipa.mp3": {
        order: 23,
        label: "Lưu trữ 4.006 — Phương án D (Neural2-D)",
        detail: "Mẫu đối chiếu cũ của bài 4.006.",
      },
      "compare_4.006_E_chirp_spliced_charon.mp3": {
        order: 24,
        label: "Lưu trữ 4.006 — Phương án E (Charon ghép rūpa)",
        detail: "Mẫu đối chiếu cũ của bài 4.006.",
      },
    };

    app.get("/tts-sample", (_req, res) => {
      res.redirect(302, "/tts-samples");
    });

    app.get("/tts-samples", (_req, res) => {
      const files = fs.existsSync(SAMPLES_DIR)
        ? fs
            .readdirSync(SAMPLES_DIR, { withFileTypes: true })
            .filter((d) => d.isFile() && SAFE_SAMPLE_FILENAME_RE.test(d.name))
            .map((d) => {
              const stat = fs.statSync(path.join(SAMPLES_DIR, d.name));
              return { name: d.name, kb: Math.round(stat.size / 1024) };
            })
            .sort((a, b) => {
              const oa = SAMPLE_DESCRIPTIONS[a.name]?.order ?? 99;
              const ob = SAMPLE_DESCRIPTIONS[b.name]?.order ?? 99;
              return oa !== ob ? oa - ob : a.name.localeCompare(b.name);
            })
        : [];
      const itemsHtml = files
        .map((f, idx) => {
          const meta = SAMPLE_DESCRIPTIONS[f.name];
          const url = `/api/tts/samples/${encodeURIComponent(f.name)}`;
          return (
            `<section class="card" style="margin:16px 0;padding:18px;border:1px solid #d6d3cb;border-radius:12px;background:#fff;">` +
            `<div style="font-weight:600;margin-bottom:4px;font-size:16px;color:#142822;">${meta ? meta.label : f.name}</div>` +
            (meta ? `<p style="margin:0 0 10px;font-size:13px;color:#5c564e;">${meta.detail}</p>` : "") +
            `<div style="font-family:ui-monospace,monospace;font-size:12px;color:#6b655c;margin-bottom:10px;">${f.name} · ${f.kb} KB</div>` +
            `<audio id="audio-${idx}" data-src="${url}" controls preload="auto" style="width:100%;height:42px;" src="${url}"></audio>` +
            `<div style="margin-top:10px;display:flex;align-items:center;gap:12px;flex-wrap:wrap;font-size:13px;">` +
            `<button type="button" data-play-btn="${idx}" style="padding:7px 14px;border-radius:8px;border:1px solid #1e5b4c;background:#1e5b4c;color:#fff;font-weight:500;cursor:pointer;">▶ Nghe thử</button>` +
            `<a href="${url}" download="${f.name}" style="color:#1e5b4c;text-decoration:underline;">Tải file MP3</a>` +
            `<span id="status-${idx}" style="color:#6b655c;font-size:12px;">Đang nạp âm thanh...</span>` +
            `</div>` +
            `</section>`
          );
        })
        .join("");
      res.setHeader("Cache-Control", "no-store");
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.send(
        `<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Nghe thử phát âm Pāli (Microsoft Edge TTS) &amp; WaveNet</title></head>` +
          `<body style="font-family:system-ui,-apple-system,sans-serif;max-width:760px;margin:32px auto;padding:0 20px;background:#f8f6f1;color:#2c2823;line-height:1.5;">` +
          `<h1 style="font-size:22px;margin-bottom:6px;color:#142822;">Nghe thử phát âm Pāli — Microsoft Edge TTS (mới) &amp; Google WaveNet</h1>` +
          `<p style="color:#5c564e;margin-top:0;">2 mẫu mới nhất ở ngay đầu trang: <strong>0A/0B — Telugu (nữ &amp; nam, không nuốt âm -a cuối)</strong>. Phía dưới là các mẫu Sinhala, Hindi, Ava Multilingual và Google WaveNet để đối chiếu.</p>` +
          (itemsHtml || `<p>Chưa có file mẫu nào trong training/tts_samples/.</p>`) +
          `<p style="margin-top:24px;font-size:13px;"><a href="/" style="color:#1e5b4c;">← Quay lại trang chính</a></p>` +
          `<script>(function(){` +
          `var audios=Array.prototype.slice.call(document.querySelectorAll('audio[data-src]'));` +
          `audios.forEach(function(audio,idx){` +
          `  var url=audio.getAttribute('data-src');` +
          `  var status=document.getElementById('status-'+idx);` +
          `  var btn=document.querySelector('[data-play-btn=\"'+idx+'\"]');` +
          `  fetch(url,{credentials:'same-origin'}).then(function(r){` +
          `    if(!r.ok) throw new Error('HTTP '+r.status);` +
          `    return r.blob();` +
          `  }).then(function(blob){` +
          `    var blobUrl=URL.createObjectURL(blob);` +
          `    audio.src=blobUrl;` +
          `    audio.load();` +
          `    if(status) status.textContent='Sẵn sàng ('+Math.round(blob.size/1024)+' KB)';` +
          `  }).catch(function(err){` +
          `    if(status) status.textContent='Dùng phát trực tiếp ('+err.message+')';` +
          `  });` +
          `  audio.addEventListener('play',function(){` +
          `    audios.forEach(function(other){if(other!==audio&&!other.paused) other.pause();});` +
          `    if(btn) btn.textContent='■ Dừng';` +
          `  });` +
          `  audio.addEventListener('pause',function(){if(btn) btn.textContent='▶ Nghe thử';});` +
          `  audio.addEventListener('ended',function(){if(btn) btn.textContent='▶ Nghe thử';});` +
          `  if(btn){btn.addEventListener('click',function(){` +
          `    if(!audio.paused){audio.pause();return;}` +
          `    audio.play().catch(function(e){if(status) status.textContent='Lỗi phát: '+(e&&e.message?e.message:'Trình duyệt chặn âm thanh');});` +
          `  });}` +
          `});` +
          `})();</script>` +
          `</body></html>`
      );
    });

    app.get("/api/tts/samples", (_req, res) => {
      const files = fs.existsSync(SAMPLES_DIR)
        ? fs
            .readdirSync(SAMPLES_DIR, { withFileTypes: true })
            .filter((d) => d.isFile() && SAFE_SAMPLE_FILENAME_RE.test(d.name))
            .map((d) => {
              const full = path.join(SAMPLES_DIR, d.name);
              const stat = fs.statSync(full);
              return {
                filename: d.name,
                sizeBytes: stat.size,
                url: `/api/tts/samples/${encodeURIComponent(d.name)}`,
              };
            })
            .sort((a, b) => a.filename.localeCompare(b.filename))
        : [];
      res.setHeader("Cache-Control", "no-store");
      res.json({ samples: files });
    });

    app.get("/api/tts/samples/:filename", (req, res) => {
      const rawName = typeof req.params.filename === "string" ? req.params.filename.trim() : "";
      if (!SAFE_SAMPLE_FILENAME_RE.test(rawName) || rawName.includes("..")) {
        res.status(400).json({ error: "Invalid sample filename." });
        return;
      }
      const resolved = path.resolve(SAMPLES_DIR, rawName);
      if (
        !resolved.startsWith(SAMPLES_DIR + path.sep) ||
        !fs.existsSync(resolved) ||
        !fs.statSync(resolved).isFile()
      ) {
        res.status(404).json({ error: "Sample clip not found." });
        return;
      }
      try {
        const realRoot = fs.realpathSync(SAMPLES_DIR);
        const realFile = fs.realpathSync(resolved);
        if (!realFile.startsWith(realRoot + path.sep)) {
          res.status(403).end();
          return;
        }
      } catch {
        res.status(404).end();
        return;
      }
      res.setHeader("Cache-Control", "private, max-age=300");
      res.setHeader("Accept-Ranges", "bytes");
      res.setHeader("Content-Type", "audio/mpeg");
      res.sendFile(resolved);
    });

    app.post("/api/tts/generate-compare-samples", async (req, res) => {
      if (!isLoopbackRequest(req)) {
        res.status(403).json({ error: "Restricted to localhost in dev mode." });
        return;
      }
      const apiKey = (process.env.GOOGLE_CLOUD_API_KEY || "").trim();
      if (!apiKey) {
        res.status(500).json({ error: "Missing GOOGLE_CLOUD_API_KEY." });
        return;
      }
      fs.mkdirSync(SAMPLES_DIR, { recursive: true });
      const { execFileSync } = await import("node:child_process");

      const callSynth = async (payload: Record<string, unknown>): Promise<Buffer> => {
        const resp = await fetch("https://texttospeech.googleapis.com/v1/text:synthesize", {
          method: "POST",
          headers: { "Content-Type": "application/json; charset=utf-8", "x-goog-api-key": apiKey },
          body: JSON.stringify(payload),
          signal: AbortSignal.timeout(30000),
        });
        if (!resp.ok) {
          throw new Error(`HTTP ${resp.status}: ${(await resp.text()).slice(0, 300)}`);
        }
        const data = (await resp.json()) as { audioContent?: string };
        if (!data.audioContent) throw new Error("Empty audioContent");
        return Buffer.from(data.audioContent, "base64");
      };

      const saveNormalizedMp3 = (wavBuf: Buffer, outFilename: string) => {
        const tmpWav = path.join(SAMPLES_DIR, `.tmp_${Date.now()}_${outFilename}.wav`);
        const outMp3 = path.join(SAMPLES_DIR, outFilename);
        fs.writeFileSync(tmpWav, wavBuf);
        try {
          execFileSync("ffmpeg", [
            "-y", "-i", tmpWav,
            "-af", "silenceremove=start_periods=1:start_silence=0.05:start_threshold=-45dB,loudnorm=I=-19:TP=-2:LRA=11",
            "-ar", "24000", "-ac", "1", "-b:a", "64k",
            outMp3,
          ], { stdio: "ignore" });
        } finally {
          if (fs.existsSync(tmpWav)) fs.unlinkSync(tmpWav);
        }
        return fs.statSync(outMp3).size;
      };

      const results: Array<{ filename: string; bytes: number }> = [];
      try {
        // A: Current Chirp 3: HD with Vietnamese dictionary
        const textA =
          "Tâm không thể sanh khởi trơ trọi một mình; đi cùng với tâm còn có danh sắc, na ma ru pa. " +
          "Còn ru pa là các sắc pháp được cấu tạo từ tứ đại. " +
          "Đây chính là Quả luân, vi pa ca vắt ta, và Nghiệp luân, căm ma ba va, đang trổ quả.";
        const wavA = await callSynth({
          input: { text: textA },
          voice: { languageCode: "vi-VN", name: "vi-VN-Chirp3-HD-Charon" },
          audioConfig: { audioEncoding: "LINEAR16", sampleRateHertz: 24000, speakingRate: 0.93 },
        });
        results.push({ filename: "compare_4.006_A_current_chirp.mp3", bytes: saveNormalizedMp3(wavA, "compare_4.006_A_current_chirp.mp3") });

        // B: Chirp 3: HD + SSML IPA
        const ssmlB =
          `<speak>Tâm không thể sanh khởi trơ trọi một mình; đi cùng với tâm còn có danh sắc, ` +
          `<phoneme alphabet="ipa" ph="naːma ruːpa">nāma-rūpa</phoneme>. ` +
          `Còn <phoneme alphabet="ipa" ph="ruːpa">rūpa</phoneme> là các sắc pháp được cấu tạo từ tứ đại. ` +
          `Đây chính là Quả luân, <phoneme alphabet="ipa" ph="vɪpaːka vaʈʈa">vipāka-vaṭṭa</phoneme>, ` +
          `và Nghiệp luân, <phoneme alphabet="ipa" ph="kamma bʰava">kamma-bhava</phoneme>, đang trổ quả.</speak>`;
        const wavB = await callSynth({
          input: { ssml: ssmlB },
          voice: { languageCode: "vi-VN", name: "vi-VN-Chirp3-HD-Charon" },
          audioConfig: { audioEncoding: "LINEAR16", sampleRateHertz: 24000, speakingRate: 0.93 },
        });
        results.push({ filename: "compare_4.006_B_chirp_ssml_ipa.mp3", bytes: saveNormalizedMp3(wavB, "compare_4.006_B_chirp_ssml_ipa.mp3") });

        // C: Chirp 3: HD + <lang xml:lang="en-US">
        const ssmlC =
          `<speak>Tâm không thể sanh khởi trơ trọi một mình; đi cùng với tâm còn có danh sắc, ` +
          `<lang xml:lang="en-US">nama rupa</lang>. ` +
          `Còn <lang xml:lang="en-US">rupa</lang> là các sắc pháp được cấu tạo từ tứ đại. ` +
          `Đây chính là Quả luân, <lang xml:lang="en-US">vipaka vatta</lang>, ` +
          `và Nghiệp luân, <lang xml:lang="en-US">kamma bhava</lang>, đang trổ quả.</speak>`;
        const wavC = await callSynth({
          input: { ssml: ssmlC },
          voice: { languageCode: "vi-VN", name: "vi-VN-Chirp3-HD-Charon" },
          audioConfig: { audioEncoding: "LINEAR16", sampleRateHertz: 24000, speakingRate: 0.93 },
        });
        results.push({ filename: "compare_4.006_C_chirp_lang_en.mp3", bytes: saveNormalizedMp3(wavC, "compare_4.006_C_chirp_lang_en.mp3") });

        // D: Neural2-D + SSML IPA
        const wavD = await callSynth({
          input: { ssml: ssmlB },
          voice: { languageCode: "vi-VN", name: "vi-VN-Neural2-D" },
          audioConfig: { audioEncoding: "LINEAR16", sampleRateHertz: 24000, speakingRate: 0.93 },
        });
        results.push({ filename: "compare_4.006_D_neural2d_ipa.mp3", bytes: saveNormalizedMp3(wavD, "compare_4.006_D_neural2d_ipa.mp3") });

        // E: Same-speaker Chirp 3: HD Charon splice (vi-VN Charon prose + en-US Charon IPA only on r-initial Pāli)
        const segmentsE: Array<{ lang: "vi" | "en"; text: string; ipa?: { phrase: string; ph: string } }> = [
          { lang: "vi", text: "Tâm không thể sanh khởi trơ trọi một mình; đi cùng với tâm còn có danh sắc," },
          { lang: "en", text: "nāma-rūpa.", ipa: { phrase: "nāma-rūpa", ph: "nɑːmʌ ruːpʌ" } },
          { lang: "vi", text: "Còn" },
          { lang: "en", text: "rūpa", ipa: { phrase: "rūpa", ph: "ruːpʌ" } },
          { lang: "vi", text: "là các sắc pháp được cấu tạo từ tứ đại. Đây chính là Quả luân, vi pa ca vắt ta, và Nghiệp luân, căm ma ba va, đang trổ quả." },
        ];
        const segFiles: string[] = [];
        try {
          for (let i = 0; i < segmentsE.length; i++) {
            const seg = segmentsE[i];
            const input: Record<string, unknown> = { text: seg.text };
            if (seg.lang === "en" && seg.ipa) {
              input.customPronunciations = {
                pronunciations: [
                  { phrase: seg.ipa.phrase, phoneticEncoding: "PHONETIC_ENCODING_IPA", pronunciation: seg.ipa.ph },
                ],
              };
            }
            const wav = await callSynth({
              input,
              voice: {
                languageCode: seg.lang === "vi" ? "vi-VN" : "en-US",
                name: seg.lang === "vi" ? "vi-VN-Chirp3-HD-Charon" : "en-US-Chirp3-HD-Charon",
              },
              audioConfig: { audioEncoding: "LINEAR16", sampleRateHertz: 24000, speakingRate: seg.lang === "vi" ? 0.93 : 0.86 },
            });
            const rawF = path.join(SAMPLES_DIR, `.tmp_e_raw_${i}.wav`);
            const trimF = path.join(SAMPLES_DIR, `.tmp_e_trim_${i}.wav`);
            fs.writeFileSync(rawF, wav);
            execFileSync("ffmpeg", [
              "-y", "-i", rawF,
              "-af", "silenceremove=start_periods=1:start_silence=0.02:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_silence=0.04:start_threshold=-45dB,areverse",
              "-ar", "24000", "-ac", "1",
              trimF,
            ], { stdio: "ignore" });
            fs.unlinkSync(rawF);
            segFiles.push(trimF);
          }
          const listPath = path.join(SAMPLES_DIR, `.tmp_e_list.txt`);
          fs.writeFileSync(listPath, segFiles.map((f) => `file '${f.replace(/'/g, "'\\''")}'`).join("\n"));
          const outE = path.join(SAMPLES_DIR, "compare_4.006_E_chirp_spliced_charon.mp3");
          execFileSync("ffmpeg", [
            "-y", "-f", "concat", "-safe", "0", "-i", listPath,
            "-af", "loudnorm=I=-19:TP=-2:LRA=11",
            "-ar", "24000", "-ac", "1", "-b:a", "64k",
            outE,
          ], { stdio: "ignore" });
          fs.unlinkSync(listPath);
          results.push({ filename: "compare_4.006_E_chirp_spliced_charon.mp3", bytes: fs.statSync(outE).size });
        } finally {
          for (const f of segFiles) {
            if (fs.existsSync(f)) fs.unlinkSync(f);
          }
        }

        res.json({ ok: true, count: results.length, samples: results });
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        res.status(502).json({ ok: false, error: msg, partial: results });
      }
    });

    app.post("/api/tts/pali-batch", async (req, res) => {
      if (!isLoopbackRequest(req)) {
        res.status(403).json({ error: "Pāli flashcard batch synthesis is restricted to localhost in dev mode." });
        return;
      }
      const body = (req.body ?? {}) as {
        termIds?: unknown;
        langs?: unknown;
        concurrency?: unknown;
        paceDelayMs?: unknown;
        maxGenerate?: unknown;
      };
      const allowedLangs: PaliFlashcardLang[] = ["pali", "burm", "eng", "viet"];
      const langs: PaliFlashcardLang[] = Array.isArray(body.langs)
        ? body.langs.filter((l): l is PaliFlashcardLang =>
            typeof l === "string" && allowedLangs.includes(l as PaliFlashcardLang)
          )
        : allowedLangs;
      const filterIds =
        Array.isArray(body.termIds) && body.termIds.length > 0
          ? new Set(body.termIds.filter((id): id is string => typeof id === "string"))
          : null;
      const concurrency =
        typeof body.concurrency === "number" && body.concurrency >= 1 && body.concurrency <= 10
          ? Math.round(body.concurrency)
          : 2;
      const paceDelayMs =
        typeof body.paceDelayMs === "number" && body.paceDelayMs >= 0 && body.paceDelayMs <= 5000
          ? Math.round(body.paceDelayMs)
          : 650;
      const maxGenerate =
        typeof body.maxGenerate === "number" && body.maxGenerate >= 1
          ? Math.round(body.maxGenerate)
          : Infinity;

      const outputDir = path.resolve(ASSETS_ROOT, "pali", "audio");
      const vietLookup = loadVietPaliLookupMap();
      const targetTerms = filterIds
        ? PALI_GLOSSARY.filter((t) => filterIds.has(t.id))
        : PALI_GLOSSARY;

      const jobs: Array<{ term: (typeof PALI_GLOSSARY)[number]; lang: PaliFlashcardLang }> = [];
      for (const term of targetTerms) {
        for (const lang of langs) {
          jobs.push({ term, lang });
        }
      }

      let generated = 0;
      let skipped = 0;
      let totalBytes = 0;
      const errors: string[] = [];
      let cursor = 0;

      const worker = async () => {
        while (cursor < jobs.length) {
          if (generated >= maxGenerate) break;
          const idx = cursor++;
          const job = jobs[idx];
          try {
            const r = await synthesizePaliFlashcardMp3({
              term: job.term,
              lang: job.lang,
              outputDir,
              vietLookup,
            });
            if (r.status === "generated") {
              generated += 1;
              if (paceDelayMs > 0) {
                await new Promise((resolve) => setTimeout(resolve, paceDelayMs));
              }
            } else {
              skipped += 1;
            }
            totalBytes += r.bytes;
          } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            errors.push(`${job.term.id}_${job.lang}: ${msg}`);
          }
        }
      };

      await Promise.all(Array.from({ length: Math.min(concurrency, jobs.length) }, () => worker()));

      res.json({
        ok: errors.length === 0,
        totalJobs: jobs.length,
        generated,
        skipped,
        remainingApprox: Math.max(0, jobs.length - cursor),
        totalBytes,
        totalMB: Number((totalBytes / (1024 * 1024)).toFixed(2)),
        errorCount: errors.length,
        errors: errors.slice(0, 20),
      });
    });

    app.post("/api/tts/chirp-sample", async (req, res) => {
      if (!isLoopbackRequest(req)) {
        res.status(403).json({ error: "Chirp sample synthesis is restricted to localhost in dev mode." });
        return;
      }
      const body = (req.body ?? {}) as {
        inputPath?: unknown;
        sampleFilename?: unknown;
        lang?: unknown;
        voiceName?: unknown;
        speakingRate?: unknown;
        maxParagraphs?: unknown;
      };
      const rawInput = typeof body.inputPath === "string" ? body.inputPath.trim() : "";
      const sampleFilename =
        typeof body.sampleFilename === "string" ? body.sampleFilename.trim() : "";
      const lang: ChirpTargetLang | null =
        body.lang === "eng" || body.lang === "viet" ? body.lang : null;

      if (
        !lang ||
        !rawInput.toLowerCase().endsWith(".txt") ||
        !SAFE_SAMPLE_FILENAME_RE.test(sampleFilename)
      ) {
        res.status(400).json({
          error:
            "Valid .txt inputPath, safe .mp3 sampleFilename, and lang ('eng'|'viet') are required.",
        });
        return;
      }

      const resolvedInput = resolveSafeAssetPath(rawInput);
      if (!resolvedInput || !fs.existsSync(resolvedInput)) {
        res.status(400).json({ error: "Input transcript path is invalid or missing." });
        return;
      }

      const outputMp3Path = path.resolve(SAMPLES_DIR, sampleFilename);
      if (!outputMp3Path.startsWith(SAMPLES_DIR + path.sep)) {
        res.status(400).json({ error: "Invalid sample output path." });
        return;
      }

      const voiceName =
        typeof body.voiceName === "string" &&
        /^[a-z]{2}-[A-Z]{2}-(?:Chirp3-HD-[A-Za-z]+|Neural2-[A-Z]|Wavenet-[A-Z])$/.test(body.voiceName.trim())
          ? body.voiceName.trim()
          : DEFAULT_CHIRP_VOICES[lang];
      const speakingRate =
        typeof body.speakingRate === "number" &&
        body.speakingRate >= 0.7 &&
        body.speakingRate <= 1.25
          ? body.speakingRate
          : DEFAULT_SPEAKING_RATE[lang];
      const maxParagraphs =
        typeof body.maxParagraphs === "number" &&
        body.maxParagraphs >= 1 &&
        body.maxParagraphs <= 6
          ? Math.round(body.maxParagraphs)
          : 3;

      try {
        const result = await generateChirpDiscourseMp3({
          inputTextPath: resolvedInput,
          outputMp3Path,
          lang,
          voiceName,
          speakingRate,
          maxParagraphs,
          allowOverwrite: true,
        });
        res.json({
          ok: true,
          previewUrl: `/api/tts/samples/${encodeURIComponent(sampleFilename)}`,
          ...result,
        });
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Cloud TTS Chirp sample failed.";
        console.error("[dev-chirp-sample]", message);
        res.status(502).json({ ok: false, error: message });
      }
    });

    app.post("/api/tts/chirp-snippet", async (req, res) => {
      if (!isLoopbackRequest(req)) {
        res.status(403).json({ error: "Chirp snippet synthesis is restricted to localhost in dev mode." });
        return;
      }
      const body = (req.body ?? {}) as {
        text?: unknown;
        sampleFilename?: unknown;
        lang?: unknown;
        voiceName?: unknown;
        speakingRate?: unknown;
        pitch?: unknown;
      };
      const rawText = typeof body.text === "string" ? body.text.trim() : "";
      const sampleFilename =
        typeof body.sampleFilename === "string" ? body.sampleFilename.trim() : "";
      const lang: ChirpTargetLang | null =
        body.lang === "eng" || body.lang === "viet" ? body.lang : null;

      if (
        !lang ||
        !rawText ||
        rawText.length > 8000 ||
        !SAFE_SAMPLE_FILENAME_RE.test(sampleFilename)
      ) {
        res.status(400).json({
          error:
            "Non-empty text (<= 8000 chars), safe .mp3 sampleFilename, and lang ('eng'|'viet') are required.",
        });
        return;
      }

      fs.mkdirSync(SAMPLES_DIR, { recursive: true });
      const outputMp3Path = path.resolve(SAMPLES_DIR, sampleFilename);
      if (!outputMp3Path.startsWith(SAMPLES_DIR + path.sep)) {
        res.status(400).json({ error: "Invalid snippet output path." });
        return;
      }

      const voiceName =
        typeof body.voiceName === "string" &&
        /^[a-z]{2}-[A-Z]{2}-(?:Chirp3-HD-[A-Za-z]+|Neural2-[A-Z]|Wavenet-[A-Z])$/.test(body.voiceName.trim())
          ? body.voiceName.trim()
          : DEFAULT_CHIRP_VOICES[lang];
      const speakingRate =
        typeof body.speakingRate === "number" &&
        body.speakingRate >= 0.7 &&
        body.speakingRate <= 1.25
          ? body.speakingRate
          : DEFAULT_SPEAKING_RATE[lang];
      const pitch =
        typeof body.pitch === "number" &&
        Number.isFinite(body.pitch) &&
        body.pitch >= -8 &&
        body.pitch <= 8
          ? body.pitch
          : DEFAULT_PITCH[lang];
      const isRawSsml = Boolean((body as { rawSsml?: unknown }).rawSsml) && rawText.startsWith("<speak>");

      const tmpTxtPath = path.resolve(
        SAMPLES_DIR,
        `.snippet-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.txt`
      );
      try {
        if (isRawSsml) {
          const { synthesizeChirpChunkWav, encodeNormalizedMp3AndQa } = await import("./src/server/cloudChirpTts.ts");
          const synth = await synthesizeChirpChunkWav({
            text: rawText,
            lang,
            voiceName,
            speakingRate,
            pitch,
            ssml: true,
          });
          const qa = encodeNormalizedMp3AndQa(synth.wavBuffer, outputMp3Path);
          res.json({
            ok: true,
            previewUrl: `/api/tts/samples/${encodeURIComponent(sampleFilename)}`,
            voiceName,
            speakingRate,
            ...(pitch !== undefined ? { pitch } : {}),
            qa,
          });
          return;
        }
        fs.writeFileSync(tmpTxtPath, rawText, "utf8");
        const result = await generateChirpDiscourseMp3({
          inputTextPath: tmpTxtPath,
          outputMp3Path,
          lang,
          voiceName,
          speakingRate,
          pitch,
          allowOverwrite: true,
        });
        res.json({
          ok: true,
          previewUrl: `/api/tts/samples/${encodeURIComponent(sampleFilename)}`,
          ...result,
        });
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Cloud TTS Chirp snippet failed.";
        console.error("[dev-chirp-snippet]", message);
        res.status(502).json({ ok: false, error: message });
      } finally {
        if (fs.existsSync(tmpTxtPath)) {
          fs.unlinkSync(tmpTxtPath);
        }
      }
    });

    app.post("/api/tts/chirp-generate", async (req, res) => {
      if (!isLoopbackRequest(req)) {
        res.status(403).json({ error: "Chirp TTS generation is restricted to localhost in dev mode." });
        return;
      }
      const body = (req.body ?? {}) as {
        inputPath?: unknown;
        outputPath?: unknown;
        lang?: unknown;
        voiceName?: unknown;
        speakingRate?: unknown;
        pitch?: unknown;
        allowOverwrite?: unknown;
      };
      const rawInput = typeof body.inputPath === "string" ? body.inputPath.trim() : "";
      const rawOutput = typeof body.outputPath === "string" ? body.outputPath.trim() : "";
      const allowOverwrite = body.allowOverwrite === true;
      const lang: ChirpTargetLang | null =
        body.lang === "eng" || body.lang === "viet" ? body.lang : null;

      if (
        !lang ||
        !rawInput.toLowerCase().endsWith(".txt") ||
        !rawOutput.toLowerCase().endsWith(".mp3")
      ) {
        res.status(400).json({
          error: "Valid .txt inputPath, .mp3 outputPath, and lang ('eng'|'viet') are required.",
        });
        return;
      }

      const resolvedInput = resolveSafeAssetPath(rawInput);
      const resolvedOutput = resolveSafeAssetPath(rawOutput);
      const safeRelOutput = validateSafeAssetRelativePath(rawOutput);
      if (!resolvedInput || !resolvedOutput || !safeRelOutput || !fs.existsSync(resolvedInput)) {
        res.status(400).json({ error: "Input or output asset path is invalid or missing." });
        return;
      }

      if (!allowOverwrite) {
        if (fs.existsSync(resolvedOutput) && fs.statSync(resolvedOutput).size > 44) {
          res.status(409).json({
            ok: false,
            skipped: true,
            error: `Audio already exists locally (${path.basename(resolvedOutput)}); refusing to overwrite.`,
          });
          return;
        }

        const ghEntries = await fetchGitHubTreeEntries(
          DEFAULT_GITHUB_OWNER,
          DEFAULT_GITHUB_REPO,
          DEFAULT_GITHUB_BRANCH,
          false
        );
        if (ghEntries.some((e) => e.path === safeRelOutput)) {
          res.status(409).json({
            ok: false,
            skipped: true,
            error: `Audio already exists on GitHub main (${safeRelOutput}); refusing to overwrite.`,
          });
          return;
        }

        const existingExternalUrl = findExistingExternalAudioInArchiveJson({
          archiveJsonPath: path.resolve(PUBLIC_DIR, "content", "archive.json"),
          repoRelAudioPath: safeRelOutput,
          lang,
        });
        if (existingExternalUrl) {
          res.status(409).json({
            ok: false,
            skipped: true,
            error: `Audio already exists via archive.json externalAudioUrls (${existingExternalUrl}); refusing to re-generate.`,
          });
          return;
        }
      }

      const voiceName =
        typeof body.voiceName === "string" &&
        /^[a-z]{2}-[A-Z]{2}-(?:Chirp3-HD-[A-Za-z]+|Neural2-[A-Z]|Wavenet-[A-Z])$/.test(body.voiceName.trim())
          ? body.voiceName.trim()
          : DEFAULT_CHIRP_VOICES[lang];
      const speakingRate =
        typeof body.speakingRate === "number" &&
        body.speakingRate >= 0.7 &&
        body.speakingRate <= 1.25
          ? body.speakingRate
          : DEFAULT_SPEAKING_RATE[lang];
      const pitch =
        typeof body.pitch === "number" &&
        Number.isFinite(body.pitch) &&
        body.pitch >= -8 &&
        body.pitch <= 8
          ? body.pitch
          : DEFAULT_PITCH[lang];
      const resumeKey = path
        .basename(resolvedOutput, ".mp3")
        .replace(/[^a-zA-Z0-9._-]+/g, "_");
      const resumeDir = path.resolve(__dirname, "training", ".tts_resume", resumeKey);
      if (allowOverwrite && fs.existsSync(resumeDir)) {
        fs.rmSync(resumeDir, { recursive: true, force: true });
      }

      try {
        const result = await generateChirpDiscourseMp3({
          inputTextPath: resolvedInput,
          outputMp3Path: resolvedOutput,
          lang,
          voiceName,
          speakingRate,
          pitch,
          resumeDir,
          allowOverwrite,
        });
        res.json({ ok: true, ...result });
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Cloud TTS Chirp generation failed.";
        console.error("[dev-chirp-generate]", message);
        res.status(502).json({ ok: false, error: message });
      }
    });

    app.post("/api/tts/archive-upload", async (req, res) => {
      if (!isLoopbackRequest(req)) {
        res.status(403).json({ error: "Archive.org upload is restricted to localhost in dev mode." });
        return;
      }
      const body = (req.body ?? {}) as {
        localAssetPath?: unknown;
        itemIdentifier?: unknown;
        remoteFilename?: unknown;
        title?: unknown;
        creator?: unknown;
        description?: unknown;
        lang?: unknown;
        recordId?: unknown;
      };
      const rawPath = typeof body.localAssetPath === "string" ? body.localAssetPath.trim() : "";
      const resolvedFile = resolveSafeAssetPath(rawPath);
      if (!resolvedFile || !resolvedFile.toLowerCase().endsWith(".mp3") || !fs.existsSync(resolvedFile)) {
        res.status(400).json({ error: "Valid existing .mp3 localAssetPath is required." });
        return;
      }
      const lang =
        body.lang === "eng" || body.lang === "viet" || body.lang === "burm"
          ? body.lang
          : undefined;
      try {
        const upload = await uploadAudioToArchiveOrg({
          localFilePath: resolvedFile,
          itemIdentifier:
            typeof body.itemIdentifier === "string" && body.itemIdentifier.trim()
              ? body.itemIdentifier.trim()
              : undefined,
          remoteFilename:
            typeof body.remoteFilename === "string" && body.remoteFilename.trim()
              ? body.remoteFilename.trim()
              : undefined,
          title:
            typeof body.title === "string" && body.title.trim()
              ? body.title.trim()
              : path.basename(resolvedFile, ".mp3").replace(/_/g, " "),
          creator:
            typeof body.creator === "string" && body.creator.trim()
              ? body.creator.trim()
              : "Aung Thu Kha Sayadaw (Vipassana Bhavana Archive)",
          description:
            typeof body.description === "string" && body.description.trim()
              ? body.description.trim()
              : undefined,
          language: lang === "eng" ? "eng" : lang === "viet" ? "vie" : lang === "burm" ? "mya" : undefined,
        });

        if (typeof body.recordId === "string" && body.recordId.trim() && lang) {
          registerArchiveOrgUrlInArchiveJson({
            archiveJsonPath: path.resolve(PUBLIC_DIR, "content", "archive.json"),
            recordId: body.recordId.trim(),
            lang,
            publicUrl: upload.publicDownloadUrl,
          });
        }
        res.json(upload);
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Archive.org upload failed.";
        console.error("[dev-archive-upload]", message);
        res.status(502).json({ ok: false, error: message });
      }
    });

    app.post("/api/tts/generate", async (req, res) => {
      if (!isLoopbackRequest(req)) {
        res.status(403).json({ error: "TTS generation is restricted to localhost in dev mode." });
        return;
      }

      const body = (req.body ?? {}) as {
        inputPath?: unknown;
        outputPath?: unknown;
        lang?: unknown;
        voice?: unknown;
        model?: unknown;
        maxChars?: unknown;
        paceDelayMs?: unknown;
        resumeKey?: unknown;
        maxNewRequestsThisRun?: unknown;
      };
      const rawInput = typeof body.inputPath === "string" ? body.inputPath.trim() : "";
      const rawOutput = typeof body.outputPath === "string" ? body.outputPath.trim() : "";
      const lang: TtsTargetLang | null =
        body.lang === "eng" || body.lang === "viet" ? body.lang : null;
      const voice =
        typeof body.voice === "string" && body.voice.trim()
          ? body.voice.trim()
          : DEFAULT_GEMINI_VOICE;
      const model =
        body.model === "gemini-3.8-flash-tts"
          ? "gemini-3.8-flash-tts"
          : "gemini-3.8-flash-lite-tts";
      const isMp3Output = rawOutput.toLowerCase().endsWith(".mp3");
      const isWavOutput = rawOutput.toLowerCase().endsWith(".wav");

      if (!lang || !rawInput.toLowerCase().endsWith(".txt") || (!isMp3Output && !isWavOutput)) {
        res.status(400).json({ error: "Valid .txt inputPath, .mp3/.wav outputPath, and lang ('eng'|'viet') are required." });
        return;
      }

      const resolvedInput = resolveSafeAssetPath(rawInput);
      const resolvedOutput = resolveSafeAssetPath(rawOutput);
      if (!resolvedInput || !resolvedOutput || !fs.existsSync(resolvedInput)) {
        res.status(400).json({ error: "Input or output asset path is invalid or missing." });
        return;
      }

      if (fs.existsSync(resolvedOutput) && fs.statSync(resolvedOutput).size > 44) {
        res.status(409).json({
          ok: false,
          skipped: true,
          error: `Output audio already exists on disk (${path.basename(resolvedOutput)}); refusing to overwrite.`,
        });
        return;
      }

      try {
        if (isMp3Output) {
          const maxChars =
            typeof body.maxChars === "number" && body.maxChars >= 500 && body.maxChars <= 2400
              ? body.maxChars
              : 1800;
          const paceDelayMs =
            typeof body.paceDelayMs === "number" && body.paceDelayMs >= 0 && body.paceDelayMs <= 10000
              ? body.paceDelayMs
              : 2200;
          const maxNewRequestsThisRun =
            typeof body.maxNewRequestsThisRun === "number" &&
            body.maxNewRequestsThisRun >= 1 &&
            body.maxNewRequestsThisRun <= 100
              ? body.maxNewRequestsThisRun
              : 100;
          const safeResumeKey =
            typeof body.resumeKey === "string" && /^[a-zA-Z0-9._-]+$/.test(body.resumeKey.trim())
              ? body.resumeKey.trim()
              : path.basename(resolvedOutput, ".mp3").replace(/[^a-zA-Z0-9._-]+/g, "_");
          const resumeDir = path.resolve(__dirname, "training", ".tts_resume", safeResumeKey);
          const result = await generateDiscourseAudioResumable({
            inputTextPath: resolvedInput,
            outputAudioPath: resolvedOutput,
            resumeDir,
            lang,
            voice,
            maxChars,
            paceDelayMs,
            maxNewRequestsThisRun,
          });
          res.json({ ok: result.completed, ...result });
          return;
        }

        const maxChars =
          typeof body.maxChars === "number" && body.maxChars >= 300 && body.maxChars <= 1200
            ? body.maxChars
            : 680;
        const result = await generateDiscourseWav({
          inputTextPath: resolvedInput,
          outputWavPath: resolvedOutput,
          lang,
          voice,
          model,
          maxChars,
        });
        res.json({ ok: true, ...result });
      } catch (err) {
        const message = err instanceof Error ? err.message : "Gemini TTS generation failed.";
        const isPaymentRequired =
          /\b402\b|payment_required|prepayment credits are depleted/i.test(message);
        const isQuotaExhausted = /\b429\b|RESOURCE_EXHAUSTED/i.test(message);
        if (isPaymentRequired) {
          console.warn("[dev-tts] Gemini API prepayment credits depleted (HTTP 402).");
          res.status(402).json({
            ok: false,
            code: "payment_required",
            error:
              "The configured GEMINI_API_KEY belongs to a prepaid project with depleted credits (HTTP 402). Switch to a Free-tier API key or top up credits in AI Studio.",
          });
          return;
        }
        if (isQuotaExhausted) {
          console.warn("[dev-tts] Gemini API free-tier quota reached (HTTP 429).");
          res.status(429).json({
            ok: false,
            code: "quota_exhausted",
            error: "Gemini TTS free-tier quota reached (HTTP 429). Resume in the next quota window.",
          });
          return;
        }
        console.error("Gemini TTS generation error:", message);
        res.status(502).json({ ok: false, error: message });
      }
    });

    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir, { dotfiles: "deny" }));
    app.get("/{*splat}", (_req, res) => {
      const indexPath = path.join(distDir, "index.html");
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send("Build output not found. Run npm run build.");
      }
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, "0.0.0.0", () => {
    console.log(`Vipassanā Bhāvanā Archive listening on http://0.0.0.0:${port}`);
  });
}

createServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
