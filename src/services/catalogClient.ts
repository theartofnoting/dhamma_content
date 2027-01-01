import { sanitizeBookWarnings } from "../shared/bookWarnings";
import {
  buildLoadedTranscripts,
  type CatalogResponse,
  type DiscourseRecord,
  type LanguageKey,
  type LoadedTranscripts,
  type TextAssetRef,
} from "../data/lectures";
import {
  buildCatalogFromEntries,
  encodeAssetPath,
  isPublicDiscourseAsset,
  isDiscoursePublic,
  publicDiscourseMeta,
  type RawAssetEntry,
} from "../shared/catalog";
import type { ArchiveStoreData, GitHubRepoTarget } from "../types/archive";

const BASE_URL = (
  (typeof import.meta !== "undefined" && import.meta.env?.BASE_URL) ||
  "/"
).replace(/\/+$/, "");

/**
 * Pure, 100% idempotent URL resolver for Vite base paths (e.g. "/dhamma_content/").
 * Calling this once OR multiple times on the same URL always produces the exact same result,
 * eliminating the double-prefix bug ("/dhamma_content/dhamma_content/...") on GitHub Pages.
 */
export function resolvePublicUrlWithBase(url: string, baseUrl: string): string {
  if (!url) return "";
  if (/^(https?:|data:|blob:)/i.test(url)) return url;

  const cleanBase = baseUrl.replace(/\/+$/, "");
  const cleanUrl = url.startsWith("/") ? url : `/${url}`;

  if (!cleanBase || cleanBase === "/") {
    return cleanUrl;
  }

  // Idempotency guard: never prepend baseUrl if already present!
  if (cleanUrl === cleanBase || cleanUrl.startsWith(`${cleanBase}/`)) {
    return cleanUrl;
  }

  return `${cleanBase}${cleanUrl}`;
}

export function resolvePublicUrl(url: string): string {
  return resolvePublicUrlWithBase(url, BASE_URL);
}

/**
 * Builds a raw.githubusercontent.com fallback URL for any repository asset under `public/assets/`.
 */
export function buildRawGitHubUrl(
  target: GitHubRepoTarget,
  repoPath: string,
  cacheBust = false
): string {
  const cleanPath = repoPath.replace(/^\/+/, "");
  const encoded = encodeAssetPath(cleanPath);
  const base = `https://raw.githubusercontent.com/${encodeURIComponent(target.owner)}/${encodeURIComponent(target.repo)}/${encodeURIComponent(target.branch)}/${encoded}`;
  return cacheBust ? `${base}?_ts=${Date.now()}` : base;
}

/**
 * Resolves a Visual Guide asset URL (image or PDF) into an ordered list of
 * candidate URLs: `[localPublicUrl, rawGitHubFallbackUrl]`.
 *
 * When an admin uploads an image/PDF directly to GitHub (via PAT mode), the
 * file exists immediately on `raw.githubusercontent.com` even before GitHub
 * Pages finishes rebuilding or in local previews. Falling back seamlessly
 * prevents broken image icons across all environments.
 */
export function resolveVisualAssetCandidates(
  rawUrl: string,
  repoTarget?: GitHubRepoTarget,
  baseUrl: string = BASE_URL
): string[] {
  const trimmed = (rawUrl ?? "").trim();
  if (!trimmed) return [];
  if (/^(https?:|data:|blob:)/i.test(trimmed)) {
    return [trimmed];
  }

  const normalized = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
  const primary = resolvePublicUrlWithBase(normalized, baseUrl);
  const candidates = [primary];

  // Strip any leading Vite base path if present so we recover `/assets/...`
  const cleanBase = baseUrl.replace(/\/+$/, "");
  const withoutBase =
    cleanBase && cleanBase !== "/" && normalized.startsWith(`${cleanBase}/`)
      ? normalized.slice(cleanBase.length)
      : normalized;

  if (withoutBase.startsWith("/assets/")) {
    const target = repoTarget ?? detectDefaultRepoTarget();
    const rawFallback = buildRawGitHubUrl(target, `public${withoutBase}`, false);
    if (!candidates.includes(rawFallback)) {
      candidates.push(rawFallback);
    }
  }

  return candidates;
}

/**
 * Rejects SPA HTML 404 fallback pages (like GitHub Pages `404.html` / `index.html`)
 * so broken HTTP responses are never mistakenly treated as transcript content.
 */
export function isValidTranscriptText(
  text: string,
  contentType = ""
): boolean {
  const trimmed = text.trim();
  if (!trimmed) return false;
  if (contentType.toLowerCase().includes("text/html")) return false;
  if (/^<!doctype\s+html/i.test(trimmed)) return false;
  if (/^<html[\s>]/i.test(trimmed)) return false;
  return true;
}

/**
 * Dynamically detects the GitHub repository from the hosted GitHub Pages URL
 * (<owner>.github.io/<repo>/), optional env vars, or falls back cleanly.
 */
export function detectDefaultRepoTarget(): GitHubRepoTarget {
  const envOwner = (import.meta.env?.VITE_GITHUB_OWNER as string | undefined)?.trim();
  const envRepo = (import.meta.env?.VITE_GITHUB_REPO as string | undefined)?.trim();
  const envBranch = (import.meta.env?.VITE_GITHUB_BRANCH as string | undefined)?.trim();

  if (typeof window !== "undefined") {
    const hostMatch = window.location.hostname.match(/^([a-zA-Z0-9-]+)\.github\.io$/i);
    if (hostMatch) {
      const detectedOwner = hostMatch[1];
      const pathSegments = window.location.pathname.split("/").filter(Boolean);
      const detectedRepo = pathSegments[0] || envRepo || "dhamma_content";
      return {
        owner: envOwner || detectedOwner,
        repo: envRepo || detectedRepo,
        branch: envBranch || "main",
      };
    }
  }

  return {
    owner: envOwner || "theartofnoting",
    repo: envRepo || "dhamma_content",
    branch: envBranch || "main",
  };
}

function normalizeCatalogUrls(catalog: CatalogResponse): CatalogResponse {
  const normalizeRecord = (d: DiscourseRecord): DiscourseRecord => ({
    ...d,
    textFiles: Object.fromEntries(
      Object.entries(d.textFiles).map(([lang, ref]) => [
        lang,
        ref ? { ...ref, url: resolvePublicUrl(ref.url) } : ref,
      ])
    ),
    audioFiles: Object.fromEntries(
      Object.entries(d.audioFiles).map(([lang, ref]) => [
        lang,
        ref ? { ...ref, url: resolvePublicUrl(ref.url) } : ref,
      ])
    ),
    ...(d.images && {
      images: d.images.map((ref) => ({ ...ref, url: resolvePublicUrl(ref.url) })),
    }),
  });
  return {
    ...catalog,
    teachers: catalog.teachers.map((teacher) => ({
      ...teacher,
      discourses: teacher.discourses.filter((record) => isDiscoursePublic(record.id, record.lineage)).map(normalizeRecord),
    })),
    books: (catalog.books ?? []).map((item) => ({
      ...item,
      records: item.records.map(normalizeRecord),
    })),
  };
}

async function fetchGitHubCatalogDirect(
  target: GitHubRepoTarget,
  token?: string,
  cacheBust = false
): Promise<RawAssetEntry[]> {
  try {
    const headers: Record<string, string> = {
      Accept: "application/vnd.github+json",
    };
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
    const qs = cacheBust ? `recursive=1&_ts=${Date.now()}` : "recursive=1";
    const url = `https://api.github.com/repos/${encodeURIComponent(target.owner)}/${encodeURIComponent(target.repo)}/git/trees/${encodeURIComponent(target.branch)}?${qs}`;
    const res = await fetch(url, { headers, cache: "no-store" });
    if (!res.ok) return [];
    const payload = (await res.json()) as {
      tree?: Array<{ path: string; type: string; size?: number }>;
    };
    const rawBase = `https://raw.githubusercontent.com/${encodeURIComponent(target.owner)}/${encodeURIComponent(target.repo)}/${encodeURIComponent(target.branch)}`;
    return (payload.tree ?? [])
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
  } catch {
    return [];
  }
}

function isStaticProductionBuild(): boolean {
  return Boolean(typeof import.meta !== "undefined" && import.meta.env?.PROD);
}

/**
 * Loads the dynamically discovered catalog.
 * Works both in local dev (/api/catalog) and 100% statically on GitHub Pages
 * (static assets-manifest.json, plus live GitHub tree when Admin/forced/fallback).
 */
export async function fetchCatalog(
  forceRefresh = false,
  repoTarget?: GitHubRepoTarget,
  authToken?: string
): Promise<CatalogResponse> {
  const target = repoTarget ?? detectDefaultRepoTarget();

  // 1. Try local dev/server API only when NOT running static GitHub Pages bundle
  // DECISION (ADR-012): Avoid guaranteed 404 console error on /api/catalog in production Pages.
  if (!isStaticProductionBuild()) {
    try {
      const qs = new URLSearchParams();
      if (forceRefresh) qs.set("refresh", "1");
      qs.set("owner", target.owner);
      qs.set("repo", target.repo);
      qs.set("branch", target.branch);
      const res = await fetch(`/api/catalog?${qs.toString()}`, {
        cache: forceRefresh ? "no-store" : "default",
      });
      if (res.ok) {
        const contentType = res.headers.get("content-type") || "";
        if (contentType.includes("application/json")) {
          const data = (await res.json()) as CatalogResponse;
          return normalizeCatalogUrls(data);
        }
      }
    } catch {
      // Static GitHub Pages mode: fall through cleanly
    }
  }

  // 2. Static GitHub Pages mode: load build-time manifest + conditional live GitHub tree merge
  const localEntries: RawAssetEntry[] = [];
  let books: CatalogResponse["books"];
  try {
    const manifestRes = await fetch(resolvePublicUrl("/assets-manifest.json"), {
      cache: forceRefresh ? "no-store" : "default",
    });
    if (manifestRes.ok) {
      const ct = manifestRes.headers.get("content-type") || "";
      if (ct.includes("application/json")) {
        const manifest = (await manifestRes.json()) as CatalogResponse;
        books = manifest.books;
        for (const group of manifest.teachers) {
          for (const d of group.discourses) {
            for (const ref of Object.values(d.textFiles)) {
              if (ref) {
                localEntries.push({
                  path: ref.path,
                  source: "local",
                  url: ref.url,
                });
              }
            }
            for (const ref of Object.values(d.audioFiles)) {
              if (ref) {
                localEntries.push({
                  path: ref.path,
                  size: ref.size,
                  source: "local",
                  url: ref.url,
                });
              }
            }
          }
        }
      }
    }
  } catch {
    // Continue to GitHub tree fallback
  }

  // DECISION (ADR-012): Build-time assets-manifest.json already contains all committed
  // discourse assets on GitHub Pages. Only hit api.github.com when authenticated in Admin,
  // explicitly refreshing, or if assets-manifest.json failed/returned empty (prevents 60/hr rate-limit & offline errors).
  const shouldFetchGitHubTree =
    Boolean(authToken) || forceRefresh || localEntries.length === 0;
  const githubEntries = shouldFetchGitHubTree
    ? await fetchGitHubCatalogDirect(
        target,
        authToken,
        forceRefresh || Boolean(authToken)
      )
    : [];
  const merged = buildCatalogFromEntries(
    [...localEntries, ...githubEntries],
    `${target.owner}/${target.repo}`
  );
  return normalizeCatalogUrls({ ...merged, books });
}

export async function fetchArchiveStore(
  repoTarget?: GitHubRepoTarget,
  authToken?: string
): Promise<ArchiveStoreData> {
  const fallback: ArchiveStoreData = {
    version: 2,
    updatedAt: new Date().toISOString(),
    lineages: [],
    sayadaws: [],
    discourseMeta: {},
    practiceMeta: {},
    tips: [],
    visualGuides: [],
    audioBooks: [],
    bookWarnings: [],
    events: [],
    formTabs: [],
  };

  // When authenticated with GitHub, read live archive.json directly via GitHub API
  // so Admin never overwrites newer commits with a stale CDN/Pages cached file.
  if (authToken && repoTarget) {
    try {
      const { fetchArchiveStoreFromGitHub } = await import("./githubAdmin");
      const liveArchive = await fetchArchiveStoreFromGitHub({
        token: authToken,
        target: repoTarget,
      });
      if (liveArchive) {
        return {
          ...fallback,
          ...liveArchive,
          discourseMeta: publicDiscourseMeta(liveArchive.discourseMeta),
          practiceMeta: publicDiscourseMeta(liveArchive.practiceMeta),
          visualGuides: Array.isArray(liveArchive.visualGuides)
            ? liveArchive.visualGuides
            : [],
        };
      }
    } catch {
      // Fall through to local/raw fetch
    }
  }

  try {
    const res = await fetch(resolvePublicUrl("/content/archive.json"), {
      cache: "no-store",
    });
    if (res.ok) {
      const ct = res.headers.get("content-type") || "";
      if (ct.includes("application/json")) {
        const data = (await res.json()) as Partial<ArchiveStoreData>;
        return {
          ...fallback,
          ...data,
          lineages: Array.isArray(data.lineages) ? data.lineages : [],
          sayadaws: Array.isArray(data.sayadaws) ? data.sayadaws : [],
          discourseMeta: publicDiscourseMeta(data.discourseMeta),
          practiceMeta: publicDiscourseMeta(data.practiceMeta),
          tips: Array.isArray(data.tips) ? data.tips : [],
          visualGuides: Array.isArray(data.visualGuides)
            ? data.visualGuides
            : [],
          audioBooks: Array.isArray(data.audioBooks) ? data.audioBooks : [],
          bookWarnings: sanitizeBookWarnings(data.bookWarnings),
          events: Array.isArray(data.events) ? data.events : [],
          formTabs: Array.isArray(data.formTabs) ? data.formTabs : [],
        };
      }
    }
  } catch {
    // Try raw GitHub fallback
  }

  if (repoTarget) {
    try {
      const rawUrl = `https://raw.githubusercontent.com/${encodeURIComponent(repoTarget.owner)}/${encodeURIComponent(repoTarget.repo)}/${encodeURIComponent(repoTarget.branch)}/public/content/archive.json?_ts=${Date.now()}`;
      const res = await fetch(rawUrl, { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as Partial<ArchiveStoreData>;
        return {
          ...fallback,
          ...data,
          lineages: Array.isArray(data.lineages) ? data.lineages : [],
          sayadaws: Array.isArray(data.sayadaws) ? data.sayadaws : [],
          discourseMeta: publicDiscourseMeta(data.discourseMeta),
          practiceMeta: publicDiscourseMeta(data.practiceMeta),
          tips: Array.isArray(data.tips) ? data.tips : [],
          visualGuides: Array.isArray(data.visualGuides)
            ? data.visualGuides
            : [],
          audioBooks: Array.isArray(data.audioBooks) ? data.audioBooks : [],
          bookWarnings: sanitizeBookWarnings(data.bookWarnings),
          events: Array.isArray(data.events) ? data.events : [],
          formTabs: Array.isArray(data.formTabs) ? data.formTabs : [],
        };
      }
    } catch {
      // Return empty fallback
    }
  }

  return fallback;
}

async function tryFetchPlainText(
  url: string,
  cacheMode: RequestCache = "default"
): Promise<string> {
  try {
    const res = await fetch(url, { cache: cacheMode });
    if (!res.ok) return "";
    const ct = res.headers.get("content-type") || "";
    const text = await res.text();
    if (!isValidTranscriptText(text, ct)) return "";
    return text.trim();
  } catch {
    return "";
  }
}

/** The text file as committed, or "" when it cannot be read. */
export async function fetchSingleText(
  ref: TextAssetRef,
  repoTarget?: GitHubRepoTarget,
  authToken?: string,
  forceRefresh = false
): Promise<string> {
  if (!isPublicDiscourseAsset(ref.path)) return "";
  const target = repoTarget ?? detectDefaultRepoTarget();

  // 1. In GitHub Admin mode, read live uncached text directly from GitHub API
  //    so Admin always sees exact repository files immediately after commits.
  if (authToken && target && ref.path.startsWith("public/assets/")) {
    try {
      const { fetchTextFileFromGitHub } = await import("./githubAdmin");
      const liveText = await fetchTextFileFromGitHub({
        token: authToken,
        target,
        filePath: ref.path,
      });
      if (liveText && isValidTranscriptText(liveText)) {
        return liveText;
      }
    } catch {
      // Fall through to static/raw candidates
    }
  }

  // 2. Primary resolved static/local URL (now guaranteed idempotent, never double-prefixed)
  const resolvedUrl = resolvePublicUrl(ref.url);
  if (resolvedUrl) {
    const text = await tryFetchPlainText(
      resolvedUrl,
      forceRefresh ? "no-store" : "default"
    );
    if (text) return text;
  }

  // 3. Express dev/server proxy route (/api/text — dev/Node server only)
  if (!isStaticProductionBuild() && ref.path) {
    const qs = new URLSearchParams({ path: ref.path });
    if (target) {
      qs.set("owner", target.owner);
      qs.set("repo", target.repo);
      qs.set("branch", target.branch);
    }
    const proxyText = await tryFetchPlainText(
      `/api/text?${qs.toString()}`,
      forceRefresh ? "no-store" : "default"
    );
    if (proxyText) return proxyText;
  }

  // 4. Direct raw.githubusercontent.com fallback (recovers cleanly if GitHub Pages CDN/base path lags)
  if (target && ref.path.startsWith("public/assets/")) {
    const rawUrl = buildRawGitHubUrl(target, ref.path, forceRefresh);
    const rawText = await tryFetchPlainText(
      rawUrl,
      forceRefresh ? "no-store" : "default"
    );
    if (rawText) return rawText;
  }

  return "";
}

export async function fetchDiscourseTranscripts(
  discourse: DiscourseRecord,
  repoTarget?: GitHubRepoTarget,
  authToken?: string,
  forceRefresh = false
): Promise<LoadedTranscripts> {
  const langs: LanguageKey[] = ["burm", "eng", "viet"];
  const raw: Partial<Record<LanguageKey, string>> = {};

  await Promise.all(
    langs.map(async (lang) => {
      const ref = discourse.textFiles[lang];
      if (!ref) return;
      const text = await fetchSingleText(ref, repoTarget, authToken, forceRefresh);
      if (text) {
        raw[lang] = text;
      }
    })
  );

  // DECISION (ADR-009): Overlay active PII-free Burmese highlight patches from
  // Firestore so Sayadaw's fixes appear LIVE immediately with zero PR review.
  const burmPath = discourse.textFiles.burm?.path;
  if (raw.burm && burmPath) {
    try {
      const [{ applyBurmeseLivePatches }, { listActiveBurmesePatchesForFile }] =
        await Promise.all([
          import("../shared/burmeseProofread"),
          import("./proofreadStore"),
        ]);
      const livePatches = await listActiveBurmesePatchesForFile(
        burmPath,
        forceRefresh
      );
      if (livePatches.length > 0) {
        raw.burm = applyBurmeseLivePatches(raw.burm, livePatches);
      }
    } catch {
      // Graceful static fallback when Firebase is unconfigured or offline
    }
  }

  return buildLoadedTranscripts(raw, discourse.transcriptAlignment);
}
