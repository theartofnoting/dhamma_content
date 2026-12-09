import "dotenv/config";
import crypto from "node:crypto";
import express, { type NextFunction, type Request, type Response } from "express";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  buildCatalogFromEntries,
  encodeAssetPath,
  type CatalogResponse,
  type RawAssetEntry,
} from "./src/shared/catalog.ts";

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
const SAFE_REPO_SEGMENT = /^[a-zA-Z0-9._-]{1,100}$/;
const ALLOWED_ASSET_EXTENSIONS = new Set([
  ".txt",
  ".mp3",
  ".m4a",
  ".wav",
  ".ogg",
  ".opus",
]);

const SESSION_SIGNING_SECRET =
  process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString("hex");

const githubTreeCache = new Map<
  string,
  { fetchedAt: number; entries: RawAssetEntry[] }
>();
const remoteTextCache = new Map<string, { fetchedAt: number; text: string }>();

interface StoredCredentials {
  salt: string;
  hash: string;
  createdAt: string;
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
  return crypto.scryptSync(password, Buffer.from(saltHex, "hex"), 64).toString("hex");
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

function requireAdminAuth(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization || "";
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  const token = match ? match[1].trim() : "";

  if (!token || !verifyAdminToken(token)) {
    res.status(401).json({ error: "Admin authentication required." });
    return;
  }
  next();
}

function resolveSafeAssetPath(rawPath: string): string | null {
  const clean = rawPath.replace(/^\/+/, "").trim();
  if (
    !clean.startsWith("public/assets/") ||
    clean.includes("..") ||
    clean.includes("\\") ||
    clean.includes("\0")
  ) {
    return null;
  }
  const ext = path.extname(clean).toLowerCase();
  if (!ALLOWED_ASSET_EXTENSIONS.has(ext)) {
    return null;
  }
  const relativeToPublic = clean.slice("public/".length);
  const resolved = path.resolve(PUBLIC_DIR, relativeToPublic);
  if (!resolved.startsWith(ASSETS_ROOT + path.sep)) {
    return null;
  }
  return resolved;
}

function resolveSafeRepoParams(query: Record<string, unknown>): {
  owner: string;
  repo: string;
  branch: string;
} {
  const rawOwner = typeof query.owner === "string" ? query.owner.trim() : "";
  const rawRepo = typeof query.repo === "string" ? query.repo.trim() : "";
  const rawBranch = typeof query.branch === "string" ? query.branch.trim() : "";

  return {
    owner: SAFE_REPO_SEGMENT.test(rawOwner) ? rawOwner : DEFAULT_GITHUB_OWNER,
    repo: SAFE_REPO_SEGMENT.test(rawRepo) ? rawRepo : DEFAULT_GITHUB_REPO,
    branch: SAFE_REPO_SEGMENT.test(rawBranch) ? rawBranch : DEFAULT_GITHUB_BRANCH,
  };
}

function scanLocalAssets(dir: string, entries: RawAssetEntry[]): void {
  if (!fs.existsSync(dir)) return;
  for (const dirent of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, dirent.name);
    if (dirent.isDirectory()) {
      if (dirent.name.toLowerCase() === "images" && dir === ASSETS_ROOT) {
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
          !node.path.startsWith("public/assets/images/")
      )
      .map((node) => ({
        path: node.path,
        size: node.size ?? 0,
        source: "github" as const,
        url: `${rawBase}/${encodeAssetPath(node.path)}`,
      }));

    githubTreeCache.set(cacheKey, { fetchedAt: Date.now(), entries });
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

  const shouldFetchGitHub = forceRefresh || localEntries.length === 0;
  const githubEntries = shouldFetchGitHub
    ? await fetchGitHubTreeEntries(owner, repo, branch, forceRefresh)
    : [];

  return buildCatalogFromEntries(
    [...localEntries, ...githubEntries],
    `${owner}/${repo}`
  );
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: "15mb" }));

  // --- Public Catalog & Transcripts ---
  app.get("/api/catalog", async (req, res) => {
    try {
      const forceRefresh = req.query.refresh === "1";
      const { owner, repo, branch } = resolveSafeRepoParams(req.query);
      const catalog = await getDiscoveredCatalog(owner, repo, branch, forceRefresh);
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
    const { owner, repo, branch } = resolveSafeRepoParams(req.query);

    if (
      !rawPath.startsWith("public/assets/") ||
      !rawPath.toLowerCase().endsWith(".txt") ||
      rawPath.includes("..") ||
      rawPath.includes("\\")
    ) {
      res.status(400).json({ error: "Invalid transcript path." });
      return;
    }

    const relativeToPublic = rawPath.slice("public/".length);
    const resolvedLocal = path.resolve(PUBLIC_DIR, relativeToPublic);

    if (
      resolvedLocal.startsWith(ASSETS_ROOT + path.sep) &&
      fs.existsSync(resolvedLocal) &&
      fs.statSync(resolvedLocal).isFile()
    ) {
      const text = fs.readFileSync(resolvedLocal, "utf-8");
      res.setHeader("Content-Type", "text/plain; charset=utf-8");
      res.send(text);
      return;
    }

    const cacheKey = `${owner}/${repo}@${branch}:${rawPath}`;
    const cached = remoteTextCache.get(cacheKey);
    if (!forceRefresh && cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
      res.setHeader("Content-Type", "text/plain; charset=utf-8");
      res.send(cached.text);
      return;
    }

    try {
      const rawBase = `https://raw.githubusercontent.com/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/${encodeURIComponent(branch)}`;
      const upstream = await fetch(`${rawBase}/${encodeAssetPath(rawPath)}`, {
        headers: { "User-Agent": "vipassana-bhavana-archive" },
      });
      if (!upstream.ok) {
        res.status(upstream.status).json({
          error: `Transcript not found (HTTP ${upstream.status}).`,
        });
        return;
      }
      const text = await upstream.text();
      remoteTextCache.set(cacheKey, { fetchedAt: Date.now(), text });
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
    const envPasscode = getEnvAdminPasscode();
    if (envPasscode.length > 0 || readStoredCredentials()) {
      res.status(409).json({
        error: "Admin password is already configured. Please sign in instead.",
      });
      return;
    }

    const password =
      typeof req.body?.password === "string" ? req.body.password : "";
    if (password.trim().length < 8) {
      res.status(400).json({
        error: "Please choose an admin password of at least 8 characters.",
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
      const token = signAdminToken();
      res.json({ token });
    } catch {
      res.status(409).json({
        error: "Admin password has already been claimed.",
      });
    }
  });

  app.post("/api/admin/login", (req, res) => {
    const password =
      typeof req.body?.password === "string" ? req.body.password : "";
    if (!password) {
      res.status(400).json({ error: "Please enter your admin password." });
      return;
    }

    const envPasscode = getEnvAdminPasscode();
    if (envPasscode.length > 0) {
      if (!verifyPasswordConstantTime(password, envPasscode)) {
        res.status(401).json({ error: "Invalid admin password." });
        return;
      }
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

    res.json({ token: signAdminToken() });
  });

  app.put("/api/admin/archive", requireAdminAuth, (req, res) => {
    const payload = req.body?.archive;
    if (
      !payload ||
      typeof payload !== "object" ||
      !Array.isArray(payload.lineages) ||
      !Array.isArray(payload.sayadaws) ||
      !Array.isArray(payload.tips) ||
      !Array.isArray(payload.events) ||
      !Array.isArray(payload.formTabs)
    ) {
      res.status(400).json({ error: "Invalid archive payload structure." });
      return;
    }

    const nextArchive = {
      ...payload,
      version: typeof payload.version === "number" ? payload.version : 2,
      updatedAt: new Date().toISOString(),
      discourseMeta:
        payload.discourseMeta && typeof payload.discourseMeta === "object"
          ? payload.discourseMeta
          : {},
    };

    try {
      fs.mkdirSync(path.dirname(ARCHIVE_FILE), { recursive: true });
      fs.writeFileSync(
        ARCHIVE_FILE,
        JSON.stringify(nextArchive, null, 2) + "\n",
        "utf-8"
      );
      res.json({ ok: true, updatedAt: nextArchive.updatedAt });
    } catch (error) {
      console.error("Archive save error:", error);
      res.status(500).json({ error: "Unable to save archive content." });
    }
  });

  app.put("/api/admin/discourse", requireAdminAuth, (req, res) => {
    const files = Array.isArray(req.body?.files) ? req.body.files : [];
    if (files.length === 0) {
      res.status(400).json({ error: "No discourse files provided." });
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
          fs.writeFileSync(resolved, item.text, "utf-8");
        } else if (typeof item.base64 === "string") {
          fs.writeFileSync(resolved, Buffer.from(item.base64, "base64"));
        } else {
          res.status(400).json({ error: `Missing file content for ${item.path}` });
          return;
        }
        writtenPaths.push(item.path);
      }

      githubTreeCache.clear();
      remoteTextCache.clear();
      res.json({ ok: true, writtenPaths });
    } catch (error) {
      console.error("Discourse save error:", error);
      res.status(500).json({ error: "Unable to save discourse files." });
    }
  });

  app.delete("/api/admin/discourse", requireAdminAuth, (req, res) => {
    const paths = Array.isArray(req.body?.paths) ? req.body.paths : [];
    if (paths.length === 0) {
      res.status(400).json({ error: "No file paths provided." });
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
    app.use(express.static(distDir));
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
    console.log(
      `Vipassana Bhavana Static Archive listening on http://0.0.0.0:${port}`
    );
  });
}

createServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
