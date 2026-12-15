import "dotenv/config";
import express from "express";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  buildCatalogFromEntries,
  encodeAssetPath,
  type CatalogResponse,
  type RawAssetEntry,
} from "./src/shared/catalog.ts";
import { getPaliTermById } from "./src/data/paliGlossary.ts";
import { validateSafeAssetRelativePath } from "./src/shared/validation.ts";
import {
  DEFAULT_GEMINI_VOICE,
  generateDiscourseWav,
  synthesizePaliTermAudio,
  type PaliPronounceLang,
  type TtsTargetLang,
} from "./src/server/geminiTts.ts";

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

  return buildCatalogFromEntries(
    [...localEntries, ...githubEntries],
    `${DEFAULT_GITHUB_OWNER}/${DEFAULT_GITHUB_REPO}`
  );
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
    "media-src 'self' blob: https://raw.githubusercontent.com",
    "worker-src 'self' blob:",
    "connect-src 'self' https://api.github.com https://raw.githubusercontent.com https://*.googleapis.com https://*.firebaseio.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com wss://*.firebaseio.com",
    "frame-src 'self' https://docs.google.com https://*.firebaseapp.com https://accounts.google.com",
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

  // --- Public Read-Only Catalog & Transcripts ---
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

  // --- Cached 4-Language Pāli Flashcard Pronunciation Audio ---
  app.get("/api/pali/pronounce", async (req, res) => {
    const rawTermId =
      typeof req.query.termId === "string" ? req.query.termId.trim() : "";
    const rawLang =
      typeof req.query.lang === "string" ? req.query.lang.trim() : "";

    const term = getPaliTermById(rawTermId);
    const lang: PaliPronounceLang | null =
      rawLang === "pali" ||
      rawLang === "burm" ||
      rawLang === "eng" ||
      rawLang === "viet"
        ? rawLang
        : null;

    if (!term || !lang) {
      res.status(400).json({ error: "Invalid Pāli termId or language." });
      return;
    }

    const cachePath = path.resolve(
      ASSETS_ROOT,
      "pali",
      "audio",
      `${term.id}_${lang}.wav`
    );
    if (!cachePath.startsWith(path.resolve(ASSETS_ROOT, "pali", "audio") + path.sep)) {
      res.status(400).json({ error: "Invalid audio cache path." });
      return;
    }

    try {
      const wavBuf = await synthesizePaliTermAudio({
        term,
        lang,
        outputWavPath: cachePath,
      });
      res.setHeader("Content-Type", "audio/wav");
      res.setHeader("Cache-Control", "public, max-age=86400");
      res.send(wavBuf);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.warn(`Pāli pronunciation fallback (${term.id}/${lang}):`, msg);
      res.status(503).json({
        fallback: "speech",
        error: "Server pronunciation audio is temporarily unavailable.",
      });
    }
  });

  if (!isProd) {
    app.use("/api/tts", express.json({ limit: "64kb" }));
    app.post("/api/tts/generate", async (req, res) => {
      const remoteAddr = req.socket.remoteAddress || "";
      const isLoopback =
        remoteAddr === "127.0.0.1" ||
        remoteAddr === "::1" ||
        remoteAddr === "::ffff:127.0.0.1";
      if (!isLoopback) {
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
      const maxChars =
        typeof body.maxChars === "number" && body.maxChars >= 300 && body.maxChars <= 1200
          ? body.maxChars
          : 680;

      if (!lang || !rawInput.toLowerCase().endsWith(".txt") || !rawOutput.toLowerCase().endsWith(".wav")) {
        res.status(400).json({ error: "Valid .txt inputPath, .wav outputPath, and lang ('eng'|'viet') are required." });
        return;
      }

      const resolvedInput = resolveSafeAssetPath(rawInput);
      const resolvedOutput = resolveSafeAssetPath(rawOutput);
      if (!resolvedInput || !resolvedOutput || !fs.existsSync(resolvedInput)) {
        res.status(400).json({ error: "Input or output asset path is invalid or missing." });
        return;
      }

      try {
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
        console.error("Gemini TTS generation error:", err);
        res.status(502).json({ error: message });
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
    console.log(`Vipassana Bhavana Archive listening on http://0.0.0.0:${port}`);
  });
}

createServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
