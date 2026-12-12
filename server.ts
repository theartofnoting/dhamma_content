import "dotenv/config";
import { GoogleGenAI, Modality, type LiveServerMessage } from "@google/genai";
import crypto from "node:crypto";
import http from "node:http";
import express, { type NextFunction, type Request, type Response } from "express";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { WebSocketServer, type WebSocket } from "ws";
import {
  buildCatalogFromEntries,
  encodeAssetPath,
  type CatalogResponse,
  type RawAssetEntry,
} from "./src/shared/catalog.ts";
import {
  buildDhammaTranslationGuidance,
  DEFAULT_LIVE_TARGET_LANGUAGE,
  isLiveTargetLanguage,
  type LiveTargetLanguage,
} from "./src/shared/liveTranslation.ts";
import {
  validateAndSanitizeArchivePayload,
  validateSafeAssetRelativePath,
} from "./src/shared/validation.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PUBLIC_DIR = path.resolve(__dirname, "public");
const ASSETS_ROOT = path.resolve(PUBLIC_DIR, "assets");
const ARCHIVE_FILE = path.resolve(PUBLIC_DIR, "content", "archive.json");
const CREDENTIALS_FILE = path.resolve(__dirname, ".admin-credentials.json");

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
const TOKEN_TTL_MS = 12 * 60 * 60 * 1000;
const MAX_TREE_CACHE_ENTRIES = 24;
const MAX_TEXT_CACHE_ENTRIES = 200;
const MAX_PASSWORD_LENGTH = 256;
const MAX_FILES_PER_REQUEST = 16;
const MAX_SINGLE_FILE_BYTES = 16 * 1024 * 1024;
const AUTH_RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const AUTH_RATE_LIMIT_MAX_ATTEMPTS = 10;
const SAFE_REPO_SEGMENT = /^[a-zA-Z0-9._-]{1,100}$/;
const LIVE_TRANSLATE_MODEL = "gemini-4-live-translate";
const MAX_CONCURRENT_LIVE_SESSIONS = 3;
const MAX_LIVE_AUDIO_CHUNK_CHARS = 300_000;

const SESSION_SIGNING_SECRET =
  process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString("hex");

// Dedicated module-scope v1beta Gemini Live API client (server-side only).
// Prefer user-added Gemini_Cloud_Console_Key if configured in Settings > Secrets.
const LIVE_API_KEY_SOURCE = process.env.Gemini_Cloud_Console_Key?.trim()
  ? "Gemini_Cloud_Console_Key"
  : process.env.GEMINI_CLOUD_CONSOLE_KEY?.trim()
    ? "GEMINI_CLOUD_CONSOLE_KEY"
    : process.env.GEMINI_API_KEY?.trim()
      ? "GEMINI_API_KEY"
      : "none";

const LIVE_API_KEY =
  process.env.Gemini_Cloud_Console_Key?.trim() ||
  process.env.GEMINI_CLOUD_CONSOLE_KEY?.trim() ||
  process.env.GEMINI_API_KEY?.trim() ||
  "";

const liveAi = LIVE_API_KEY
  ? new GoogleGenAI({
      apiKey: LIVE_API_KEY,
      apiVersion: "v1beta",
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    })
  : null;

let activeLiveSessions = 0;

const githubTreeCache = new Map<
  string,
  { fetchedAt: number; entries: RawAssetEntry[] }
>();
const remoteTextCache = new Map<string, { fetchedAt: number; text: string }>();
const authAttemptsByIp = new Map<string, number[]>();

interface StoredCredentials {
  salt: string;
  hash: string;
  createdAt: string;
}

function setBoundedCache<K, V>(map: Map<K, V>, key: K, value: V, maxSize: number): void {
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

function getClientIp(req: Request): string {
  const fwd = req.headers["x-forwarded-for"];
  if (typeof fwd === "string" && fwd.trim()) {
    return fwd.split(",")[0].trim();
  }
  return req.socket.remoteAddress || "unknown";
}

function checkAuthRateLimit(req: Request, res: Response): boolean {
  const ip = getClientIp(req);
  const now = Date.now();
  const windowStart = now - AUTH_RATE_LIMIT_WINDOW_MS;
  const recent = (authAttemptsByIp.get(ip) ?? []).filter((ts) => ts > windowStart);

  if (recent.length >= AUTH_RATE_LIMIT_MAX_ATTEMPTS) {
    const retryAfterSec = Math.max(
      1,
      Math.ceil((recent[0] + AUTH_RATE_LIMIT_WINDOW_MS - now) / 1000)
    );
    res.setHeader("Retry-After", String(retryAfterSec));
    res.status(429).json({
      error: "Too many sign-in attempts. Please wait a few minutes and try again.",
    });
    return false;
  }

  recent.push(now);
  setBoundedCache(authAttemptsByIp, ip, recent, 1000);
  return true;
}

function clearAuthRateLimit(req: Request): void {
  authAttemptsByIp.delete(getClientIp(req));
}

function getEnvAdminPasscode(): string {
  return (process.env.ADMIN_PASSCODE || "").trim();
}

function readStoredCredentials(): StoredCredentials | null {
  try {
    if (!fs.existsSync(CREDENTIALS_FILE)) return null;
    const raw = fs.readFileSync(CREDENTIALS_FILE, "utf-8");
    const parsed = JSON.parse(raw) as Partial<StoredCredentials>;
    if (
      typeof parsed.salt === "string" &&
      typeof parsed.hash === "string" &&
      parsed.salt.length > 0 &&
      parsed.hash.length > 0
    ) {
      return {
        salt: parsed.salt,
        hash: parsed.hash,
        createdAt: parsed.createdAt || new Date().toISOString(),
      };
    }
    return null;
  } catch {
    return null;
  }
}

function hashPasswordWithSalt(password: string, saltHex: string): string {
  return crypto
    .scryptSync(password, Buffer.from(saltHex, "hex"), 64)
    .toString("hex");
}

function verifyPasswordConstantTime(candidate: string, expected: string): boolean {
  const a = crypto.createHash("sha256").update(candidate).digest();
  const b = crypto.createHash("sha256").update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}

function verifyPasswordAgainstCredentials(
  candidate: string,
  creds: StoredCredentials
): boolean {
  const derivedHex = hashPasswordWithSalt(candidate, creds.salt);
  const a = Buffer.from(derivedHex, "hex");
  const b = Buffer.from(creds.hash, "hex");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function signAdminToken(): string {
  const payload = Buffer.from(
    JSON.stringify({
      role: "admin",
      iat: Date.now(),
      exp: Date.now() + TOKEN_TTL_MS,
      nonce: crypto.randomBytes(8).toString("hex"),
    }),
    "utf-8"
  ).toString("base64url");

  const sig = crypto
    .createHmac("sha256", SESSION_SIGNING_SECRET)
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

function verifyAdminToken(token: string): boolean {
  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  if (!payload || !sig) return false;

  const expectedSig = crypto
    .createHmac("sha256", SESSION_SIGNING_SECRET)
    .update(payload)
    .digest("base64url");

  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return false;
  }

  try {
    const decoded = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf-8")
    ) as { role?: string; exp?: number };
    return (
      decoded.role === "admin" &&
      typeof decoded.exp === "number" &&
      decoded.exp > Date.now()
    );
  } catch {
    return false;
  }
}

function extractBearerToken(req: Request): string {
  const authHeader = req.headers.authorization || "";
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : "";
}

function requireAdminAuth(req: Request, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!token || !verifyAdminToken(token)) {
    res.status(401).json({ error: "Admin authentication required." });
    return;
  }
  next();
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

/**
 * Unauthenticated callers are always pinned to the configured default repository
 * to prevent open proxy abuse and cache exhaustion. Authenticated admins may
 * inspect an alternate validated repository target.
 */
function resolveSafeRepoParams(req: Request): {
  owner: string;
  repo: string;
  branch: string;
} {
  const defaults = {
    owner: DEFAULT_GITHUB_OWNER,
    repo: DEFAULT_GITHUB_REPO,
    branch: DEFAULT_GITHUB_BRANCH,
  };

  const token = extractBearerToken(req);
  if (!token || !verifyAdminToken(token)) {
    return defaults;
  }

  const query = req.query as Record<string, unknown>;
  const rawOwner = typeof query.owner === "string" ? query.owner.trim() : "";
  const rawRepo = typeof query.repo === "string" ? query.repo.trim() : "";
  const rawBranch = typeof query.branch === "string" ? query.branch.trim() : "";

  return {
    owner: SAFE_REPO_SEGMENT.test(rawOwner) ? rawOwner : defaults.owner,
    repo: SAFE_REPO_SEGMENT.test(rawRepo) ? rawRepo : defaults.repo,
    branch: SAFE_REPO_SEGMENT.test(rawBranch) ? rawBranch : defaults.branch,
  };
}

function writeFileAtomically(filePath: string, content: string): void {
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, { recursive: true });
  const tempPath = path.join(
    dir,
    `.${path.basename(filePath)}.${crypto.randomBytes(6).toString("hex")}.tmp`
  );
  fs.writeFileSync(tempPath, content, "utf-8");
  fs.renameSync(tempPath, filePath);
}

function scanLocalAssets(dir: string, entries: RawAssetEntry[]): void {
  if (!fs.existsSync(dir)) return;
  for (const dirent of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, dirent.name);
    if (dirent.isDirectory()) {
      const dirLower = dirent.name.toLowerCase();
      if (
        (dirLower === "images" || dirLower === "aistudio") &&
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
          !node.path.startsWith("public/assets/aistudio/")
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
  owner: string,
  repo: string,
  branch: string,
  forceRefresh = false
): Promise<CatalogResponse> {
  const localEntries: RawAssetEntry[] = [];
  scanLocalAssets(ASSETS_ROOT, localEntries);

  // Always merge live GitHub repository tree (cached for CACHE_TTL_MS unless
  // forceRefresh=true) with local disk files so large audio assets (>10MB)
  // hosted on GitHub (such as 3_burmese/*.mp3 and 001 EN/VI .wav) are never dropped.
  const githubEntries = await fetchGitHubTreeEntries(
    owner,
    repo,
    branch,
    forceRefresh
  );

  return buildCatalogFromEntries(
    [...localEntries, ...githubEntries],
    `${owner}/${repo}`
  );
}

async function createServer() {
  const app = express();
  app.disable("x-powered-by");

  // Security headers (omits X-Frame-Options so AI Studio iframe preview works cleanly)
  app.use((req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader(
      "Permissions-Policy",
      "camera=(), microphone=(self), display-capture=(self), geolocation=()"
    );

    // Explicitly block accidental exposure of VCS metadata, env files, credentials, dotfiles, and source maps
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
          seg === ".admin-credentials.json" ||
          seg === ".htaccess" ||
          seg === ".htpasswd"
      ) || decodedPath.endsWith(".map");

    if (isBlockedSensitivePath) {
      res.status(404).end();
      return;
    }

    next();
  });

  app.use(express.json({ limit: "15mb" }));

  // --- Live Translation Backend Status ---
  app.get("/api/live/status", (_req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.json({
      liveApiAvailable: Boolean(liveAi),
      keySource: LIVE_API_KEY_SOURCE,
      model: LIVE_TRANSLATE_MODEL,
      defaultTargetLanguage: DEFAULT_LIVE_TARGET_LANGUAGE,
      activeSessions: activeLiveSessions,
    });
  });

  // --- Public Catalog & Transcripts ---
  app.get("/api/catalog", async (req, res) => {
    try {
      const forceRefresh = req.query.refresh === "1";
      const { owner, repo, branch } = resolveSafeRepoParams(req);
      const catalog = await getDiscoveredCatalog(
        owner,
        repo,
        branch,
        forceRefresh
      );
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
    const { owner, repo, branch } = resolveSafeRepoParams(req);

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

    const cacheKey = `${owner}/${repo}@${branch}:${safeRelPath}`;
    const cached = remoteTextCache.get(cacheKey);
    if (!forceRefresh && cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
      res.setHeader("Content-Type", "text/plain; charset=utf-8");
      res.send(cached.text);
      return;
    }

    try {
      const rawBase = `https://raw.githubusercontent.com/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/${encodeURIComponent(branch)}`;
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

  // --- Admin Auth & Content Management Endpoints ---
  app.get("/api/admin/status", (_req, res) => {
    const envPasscode = getEnvAdminPasscode();
    const stored = readStoredCredentials();
    res.setHeader("Cache-Control", "no-store");
    res.json({
      backendAvailable: true,
      envConfigured: envPasscode.length > 0,
      needsSetup: envPasscode.length === 0 && !stored,
    });
  });

  app.post("/api/admin/setup", (req, res) => {
    if (!checkAuthRateLimit(req, res)) return;

    const envPasscode = getEnvAdminPasscode();
    if (envPasscode.length > 0 || readStoredCredentials()) {
      res.status(409).json({
        error: "Admin password is already configured. Please sign in instead.",
      });
      return;
    }

    const password =
      typeof req.body?.password === "string" ? req.body.password : "";
    if (password.trim().length < 8 || password.length > MAX_PASSWORD_LENGTH) {
      res.status(400).json({
        error: "Please choose an admin password between 8 and 256 characters.",
      });
      return;
    }

    const salt = crypto.randomBytes(16).toString("hex");
    const hash = hashPasswordWithSalt(password, salt);
    const payload: StoredCredentials = {
      salt,
      hash,
      createdAt: new Date().toISOString(),
    };

    try {
      fs.writeFileSync(CREDENTIALS_FILE, JSON.stringify(payload, null, 2), {
        encoding: "utf-8",
        mode: 0o600,
        flag: "wx",
      });
      clearAuthRateLimit(req);
      const token = signAdminToken();
      res.setHeader("Cache-Control", "no-store");
      res.json({ token });
    } catch {
      res.status(409).json({
        error: "Admin password has already been claimed.",
      });
    }
  });

  app.post("/api/admin/login", (req, res) => {
    if (!checkAuthRateLimit(req, res)) return;

    const password =
      typeof req.body?.password === "string" ? req.body.password : "";
    if (!password || password.length > MAX_PASSWORD_LENGTH) {
      res.status(400).json({ error: "Please enter a valid admin password." });
      return;
    }

    const envPasscode = getEnvAdminPasscode();
    if (envPasscode.length > 0) {
      if (!verifyPasswordConstantTime(password, envPasscode)) {
        res.status(401).json({ error: "Invalid admin password." });
        return;
      }
      clearAuthRateLimit(req);
      res.setHeader("Cache-Control", "no-store");
      res.json({ token: signAdminToken() });
      return;
    }

    const stored = readStoredCredentials();
    if (!stored) {
      res.status(409).json({
        error: "Admin password has not been set up yet.",
      });
      return;
    }

    if (!verifyPasswordAgainstCredentials(password, stored)) {
      res.status(401).json({ error: "Invalid admin password." });
      return;
    }

    clearAuthRateLimit(req);
    res.setHeader("Cache-Control", "no-store");
    res.json({ token: signAdminToken() });
  });

  app.put("/api/admin/archive", requireAdminAuth, (req, res) => {
    const validated = validateAndSanitizeArchivePayload(req.body?.archive);
    if (!validated.valid || !validated.archive) {
      res.status(400).json({
        error: validated.error || "Invalid archive payload structure.",
      });
      return;
    }

    try {
      writeFileAtomically(
        ARCHIVE_FILE,
        JSON.stringify(validated.archive, null, 2) + "\n"
      );
      res.setHeader("Cache-Control", "no-store");
      res.json({ ok: true, updatedAt: validated.archive.updatedAt });
    } catch (error) {
      console.error("Archive save error:", error);
      res.status(500).json({ error: "Unable to save archive content." });
    }
  });

  app.put("/api/admin/discourse", requireAdminAuth, (req, res) => {
    const files = Array.isArray(req.body?.files) ? req.body.files : [];
    if (files.length === 0 || files.length > MAX_FILES_PER_REQUEST) {
      res.status(400).json({
        error: `Provide between 1 and ${MAX_FILES_PER_REQUEST} discourse files.`,
      });
      return;
    }

    const writtenPaths: string[] = [];
    try {
      for (const item of files) {
        if (!item || typeof item.path !== "string") {
          res.status(400).json({ error: "Invalid file entry." });
          return;
        }
        const resolved = resolveSafeAssetPath(item.path);
        if (!resolved) {
          res.status(400).json({ error: `Disallowed file path: ${item.path}` });
          return;
        }

        fs.mkdirSync(path.dirname(resolved), { recursive: true });
        if (typeof item.text === "string") {
          if (Buffer.byteLength(item.text, "utf-8") > MAX_SINGLE_FILE_BYTES) {
            res.status(413).json({ error: `Text file exceeds size limit: ${item.path}` });
            return;
          }
          fs.writeFileSync(resolved, item.text, "utf-8");
        } else if (typeof item.base64 === "string") {
          const buf = Buffer.from(item.base64, "base64");
          if (buf.byteLength === 0 || buf.byteLength > MAX_SINGLE_FILE_BYTES) {
            res.status(413).json({ error: `Audio file exceeds size limit: ${item.path}` });
            return;
          }
          fs.writeFileSync(resolved, buf);
        } else {
          res
            .status(400)
            .json({ error: `Missing file content for ${item.path}` });
          return;
        }
        writtenPaths.push(item.path);
      }

      githubTreeCache.clear();
      remoteTextCache.clear();
      res.setHeader("Cache-Control", "no-store");
      res.json({ ok: true, writtenPaths });
    } catch (error) {
      console.error("Discourse save error:", error);
      res.status(500).json({ error: "Unable to save discourse files." });
    }
  });

  app.delete("/api/admin/discourse", requireAdminAuth, (req, res) => {
    const paths = Array.isArray(req.body?.paths) ? req.body.paths : [];
    if (paths.length === 0 || paths.length > MAX_FILES_PER_REQUEST) {
      res.status(400).json({
        error: `Provide between 1 and ${MAX_FILES_PER_REQUEST} file paths.`,
      });
      return;
    }

    const deletedPaths: string[] = [];
    try {
      for (const rawPath of paths) {
        if (typeof rawPath !== "string") continue;
        const resolved = resolveSafeAssetPath(rawPath);
        if (!resolved) {
          res.status(400).json({ error: `Disallowed file path: ${rawPath}` });
          return;
        }
        if (fs.existsSync(resolved) && fs.statSync(resolved).isFile()) {
          fs.unlinkSync(resolved);
          deletedPaths.push(rawPath);
        }
      }
      githubTreeCache.clear();
      remoteTextCache.clear();
      res.setHeader("Cache-Control", "no-store");
      res.json({ ok: true, deletedPaths });
    } catch (error) {
      console.error("Discourse delete error:", error);
      res.status(500).json({ error: "Unable to delete discourse files." });
    }
  });

  const isProd = process.env.NODE_ENV === "production";
  if (!isProd) {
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

  const server = http.createServer(app);
  const liveWss = new WebSocketServer({ noServer: true });

  server.on("upgrade", (req, socket, head) => {
    try {
      const reqUrl = new URL(req.url || "/", "http://localhost");
      if (reqUrl.pathname !== "/ws/live-translate") {
        socket.destroy();
        return;
      }
      liveWss.handleUpgrade(req, socket, head, (ws) => {
        liveWss.emit("connection", ws, req);
      });
    } catch {
      socket.destroy();
    }
  });

  liveWss.on("connection", (clientWs: WebSocket) => {
    const sendJson = (payload: Record<string, unknown>) => {
      if (clientWs.readyState === clientWs.OPEN) {
        clientWs.send(JSON.stringify(payload));
      }
    };

    if (!liveAi) {
      sendJson({
        type: "error",
        message:
          "GEMINI_API_KEY is not configured on this server. Add it in Settings > Secrets to enable Gemini Live Translate.",
      });
      clientWs.close();
      return;
    }

    if (activeLiveSessions >= MAX_CONCURRENT_LIVE_SESSIONS) {
      sendJson({
        type: "error",
        message:
          "Live translation capacity reached. Please close an existing broadcast session first.",
      });
      clientWs.close();
      return;
    }

    activeLiveSessions += 1;
    let sessionPromise: ReturnType<typeof liveAi.live.connect> | null = null;
    let closed = false;

    const cleanupSession = () => {
      if (closed) return;
      closed = true;
      activeLiveSessions = Math.max(0, activeLiveSessions - 1);
      if (sessionPromise) {
        const pending = sessionPromise;
        sessionPromise = null;
        void pending
          .then((session) => {
            try {
              session.close();
            } catch {
              // ignore close errors
            }
          })
          .catch(() => {
            // ignore rejected connect
          });
      }
    };

    clientWs.on("message", (raw) => {
      if (closed) return;
      let msg: {
        type?: string;
        targetLanguageCode?: string;
        voiceName?: string;
        data?: string;
        audio?: string;
      };
      try {
        msg = JSON.parse(raw.toString()) as typeof msg;
      } catch {
        return;
      }

      if (msg.type === "start") {
        if (sessionPromise) return;
        const targetLang: LiveTargetLanguage =
          typeof msg.targetLanguageCode === "string" &&
          isLiveTargetLanguage(msg.targetLanguageCode)
            ? msg.targetLanguageCode
            : DEFAULT_LIVE_TARGET_LANGUAGE;

        const safeVoice =
          typeof msg.voiceName === "string" &&
          /^[a-zA-Z0-9_-]{2,40}$/.test(msg.voiceName.trim())
            ? msg.voiceName.trim()
            : "";

        sessionPromise = liveAi.live.connect({
          model: LIVE_TRANSLATE_MODEL,
          config: {
            responseModalities: [Modality.AUDIO],
            inputAudioTranscription: {},
            outputAudioTranscription: {},
            translationConfig: {
              targetLanguageCode: targetLang,
              echoTargetLanguage: false,
            },
            systemInstruction: buildDhammaTranslationGuidance(targetLang),
            ...(safeVoice
              ? {
                  speechConfig: {
                    voiceConfig: {
                      prebuiltVoiceConfig: { voiceName: safeVoice },
                    },
                  },
                }
              : {}),
          },
          callbacks: {
            onopen: () => {
              // Wait for message.setupComplete before signaling ready to client
            },
            onmessage: (message: LiveServerMessage) => {
              if (message.setupComplete) {
                sendJson({
                  type: "ready",
                  model: LIVE_TRANSLATE_MODEL,
                  targetLanguageCode: targetLang,
                });
              }
              const content = message.serverContent;
              if (content?.inputTranscription?.text) {
                sendJson({
                  type: "inputTranscript",
                  text: content.inputTranscription.text,
                });
              }
              if (content?.outputTranscription?.text) {
                sendJson({
                  type: "outputTranscript",
                  text: content.outputTranscription.text,
                });
              }
              for (const part of content?.modelTurn?.parts ?? []) {
                if (part.inlineData?.data) {
                  sendJson({
                    type: "audio",
                    data: part.inlineData.data,
                  });
                }
              }
              if (content?.interrupted) {
                sendJson({ type: "interrupted" });
              }
              if (content?.turnComplete) {
                sendJson({ type: "turnComplete" });
              }
            },
            onerror: (err) => {
              const messageText =
                err instanceof Error
                  ? err.message
                  : typeof err === "object" && err !== null && "message" in err
                    ? String((err as { message?: unknown }).message)
                    : "Gemini Live translation connection error.";
              sendJson({ type: "error", message: messageText });
            },
            onclose: (event) => {
              sendJson({
                type: "closed",
                reason: event?.reason || "Live session ended.",
              });
            },
          },
        });

        sessionPromise.catch((err) => {
          sendJson({
            type: "error",
            message:
              err instanceof Error
                ? err.message
                : "Failed to connect to Gemini Live Translate.",
          });
          cleanupSession();
          clientWs.close();
        });
        return;
      }

      if (msg.type === "stop") {
        cleanupSession();
        clientWs.close();
        return;
      }

      const audioBase64 =
        typeof msg.data === "string"
          ? msg.data
          : typeof msg.audio === "string"
            ? msg.audio
            : "";

      if (
        audioBase64 &&
        audioBase64.length <= MAX_LIVE_AUDIO_CHUNK_CHARS &&
        sessionPromise
      ) {
        void sessionPromise
          .then((session) => {
            if (!closed) {
              session.sendRealtimeInput({
                audio: {
                  data: audioBase64,
                  mimeType: "audio/pcm;rate=16000",
                },
              });
            }
          })
          .catch(() => {
            // handled above
          });
      }
    });

    clientWs.on("close", cleanupSession);
    clientWs.on("error", cleanupSession);
  });

  const port = Number(process.env.PORT) || 3000;
  server.listen(port, "0.0.0.0", () => {
    console.log(
      `Vipassana Bhavana Archive + Live Translate listening on http://0.0.0.0:${port}`
    );
  });
}

createServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
