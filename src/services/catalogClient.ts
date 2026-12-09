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
  type RawAssetEntry,
} from "../shared/catalog";
import type { ArchiveStoreData, GitHubRepoTarget } from "../types/archive";

const BASE_URL = (import.meta.env.BASE_URL || "/").replace(/\/+$/, "");

export function resolvePublicUrl(url: string): string {
  if (!url) return "";
  if (/^https?:\/\//i.test(url)) return url;
  if (!BASE_URL || BASE_URL === "/") return url.startsWith("/") ? url : `/${url}`;
  return `${BASE_URL}${url.startsWith("/") ? url : `/${url}`}`;
}

/**
 * Dynamically detects the GitHub repository from the hosted GitHub Pages URL
 * (<owner>.github.io/<repo>/), optional env vars, or falls back cleanly.
 */
export function detectDefaultRepoTarget(): GitHubRepoTarget {
  const envOwner = (import.meta.env.VITE_GITHUB_OWNER as string | undefined)?.trim();
  const envRepo = (import.meta.env.VITE_GITHUB_REPO as string | undefined)?.trim();
  const envBranch = (import.meta.env.VITE_GITHUB_BRANCH as string | undefined)?.trim();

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
  return {
    ...catalog,
    teachers: catalog.teachers.map((teacher) => ({
      ...teacher,
      discourses: teacher.discourses.map((d) => ({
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
      })),
    })),
  };
}

async function fetchGitHubCatalogDirect(
  target: GitHubRepoTarget,
  token?: string
): Promise<RawAssetEntry[]> {
  try {
    const headers: Record<string, string> = {
      Accept: "application/vnd.github+json",
    };
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
    const url = `https://api.github.com/repos/${encodeURIComponent(target.owner)}/${encodeURIComponent(target.repo)}/git/trees/${encodeURIComponent(target.branch)}?recursive=1`;
    const res = await fetch(url, { headers });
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
          !node.path.startsWith("public/assets/images/")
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

/**
 * Loads the dynamically discovered catalog.
 * Works both in local dev (/api/catalog) and 100% statically on GitHub Pages
 * (static assets-manifest.json merged with optional live GitHub tree).
 */
export async function fetchCatalog(
  forceRefresh = false,
  repoTarget?: GitHubRepoTarget,
  authToken?: string
): Promise<CatalogResponse> {
  const target = repoTarget ?? detectDefaultRepoTarget();

  // 1. Try local dev/server API if running under Express
  try {
    const qs = new URLSearchParams();
    if (forceRefresh) qs.set("refresh", "1");
    qs.set("owner", target.owner);
    qs.set("repo", target.repo);
    qs.set("branch", target.branch);
    const res = await fetch(`/api/catalog?${qs.toString()}`);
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

  // 2. Static GitHub Pages mode: load build-time manifest + optional live GitHub tree merge
  const localEntries: RawAssetEntry[] = [];
  try {
    const manifestRes = await fetch(resolvePublicUrl("/assets-manifest.json"), {
      cache: forceRefresh ? "reload" : "default",
    });
    if (manifestRes.ok) {
      const manifest = (await manifestRes.json()) as CatalogResponse;
      for (const group of manifest.teachers) {
        for (const d of group.discourses) {
          for (const ref of Object.values(d.textFiles)) {
            if (ref) {
              localEntries.push({
                path: ref.path,
                source: "local",
                url: resolvePublicUrl(ref.url),
              });
            }
          }
          for (const ref of Object.values(d.audioFiles)) {
            if (ref) {
              localEntries.push({
                path: ref.path,
                size: ref.size,
                source: "local",
                url: resolvePublicUrl(ref.url),
              });
            }
          }
        }
      }
    }
  } catch {
    // Continue to GitHub tree fallback
  }

  const shouldQueryGitHub =
    forceRefresh || Boolean(authToken) || localEntries.length === 0;
  const githubEntries = shouldQueryGitHub
    ? await fetchGitHubCatalogDirect(target, authToken)
    : [];
  const merged = buildCatalogFromEntries(
    [...localEntries, ...githubEntries],
    `${target.owner}/${target.repo}`
  );
  return normalizeCatalogUrls(merged);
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
    tips: [],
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
      if (liveArchive) return liveArchive;
    } catch {
      // Fall through to local/raw fetch
    }
  }

  try {
    const res = await fetch(resolvePublicUrl("/content/archive.json"), {
      cache: "no-store",
    });
    if (res.ok) {
      const data = (await res.json()) as Partial<ArchiveStoreData>;
      return {
        ...fallback,
        ...data,
        lineages: Array.isArray(data.lineages) ? data.lineages : [],
        sayadaws: Array.isArray(data.sayadaws) ? data.sayadaws : [],
        discourseMeta: data.discourseMeta ?? {},
        tips: Array.isArray(data.tips) ? data.tips : [],
        events: Array.isArray(data.events) ? data.events : [],
        formTabs: Array.isArray(data.formTabs) ? data.formTabs : [],
      };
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
          discourseMeta: data.discourseMeta ?? {},
          tips: Array.isArray(data.tips) ? data.tips : [],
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

async function fetchSingleText(
  ref: TextAssetRef,
  repoTarget?: GitHubRepoTarget
): Promise<string> {
  if (ref.source === "local") {
    try {
      const res = await fetch(ref.url);
      if (res.ok) {
        return (await res.text()).trim();
      }
    } catch {
      // Fall through
    }
  }

  try {
    const qs = new URLSearchParams({ path: ref.path });
    if (repoTarget) {
      qs.set("owner", repoTarget.owner);
      qs.set("repo", repoTarget.repo);
      qs.set("branch", repoTarget.branch);
    }
    const proxyRes = await fetch(`/api/text?${qs.toString()}`);
    if (proxyRes.ok) {
      const ct = proxyRes.headers.get("content-type") || "";
      if (!ct.includes("text/html")) {
        return (await proxyRes.text()).trim();
      }
    }
  } catch {
    // Fall through to direct raw URL
  }

  try {
    const directRes = await fetch(ref.url);
    if (!directRes.ok) return "";
    return (await directRes.text()).trim();
  } catch {
    return "";
  }
}

export async function fetchDiscourseTranscripts(
  discourse: DiscourseRecord,
  repoTarget?: GitHubRepoTarget
): Promise<LoadedTranscripts> {
  const langs: LanguageKey[] = ["burm", "eng", "viet"];
  const raw: Partial<Record<LanguageKey, string>> = {};

  await Promise.all(
    langs.map(async (lang) => {
      const ref = discourse.textFiles[lang];
      if (!ref) return;
      const text = await fetchSingleText(ref, repoTarget);
      if (text) {
        raw[lang] = text;
      }
    })
  );

  return buildLoadedTranscripts(raw);
}
