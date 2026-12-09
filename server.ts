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

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PUBLIC_DIR = path.resolve(__dirname, "public");
const ASSETS_ROOT = path.resolve(PUBLIC_DIR, "assets");

const DEFAULT_GITHUB_OWNER = (process.env.VITE_GITHUB_OWNER || "theartofnoting").trim();
const DEFAULT_GITHUB_REPO = (process.env.VITE_GITHUB_REPO || "dhamma_pro").trim();
const DEFAULT_GITHUB_BRANCH = (process.env.VITE_GITHUB_BRANCH || "main").trim();

const CACHE_TTL_MS = 5 * 60 * 1000;
const SAFE_REPO_SEGMENT = /^[a-zA-Z0-9._-]{1,100}$/;

const githubTreeCache = new Map<
  string,
  { fetchedAt: number; entries: RawAssetEntry[] }
>();
const remoteTextCache = new Map<string, { fetchedAt: number; text: string }>();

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
