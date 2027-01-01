import {
  buildGeminiBurmeseCorrectionGuideMarkdown,
  GEMINI_CORRECTIONS_GUIDE_PATH,
  GEMINI_CORRECTIONS_JSONL_PATH,
  mergeBurmeseCorrectionsJsonl,
  parseBurmeseCorrectionsJsonl,
  type BatchedBurmeseFileUpdate,
  type BurmeseCorrectionEntry,
} from "../shared/burmeseCorrectionLog";
import { sanitizeBookWarnings } from "../shared/bookWarnings";
import type {
  ArchiveStoreData,
  GitHubAuthUser,
  GitHubRepoTarget,
} from "../types/archive";
import { utf8ToBase64 } from "../utils/helpers";

export interface WritableRepoSummary {
  fullName: string;
  owner: string;
  name: string;
  defaultBranch: string;
}

/**
 * In-memory cache of the latest committed blob SHA per (owner/repo/branch/path)
 * so rapid consecutive edits never depend on a stale browser GET cache.
 */
const knownFileShas = new Map<string, string>();

/**
 * Promise queue that serializes repository writes so two quick edits
 * never race and produce a 409 SHA mismatch against the same file.
 */
let writeQueue: Promise<unknown> = Promise.resolve();

function enqueueGitHubWrite<T>(task: () => Promise<T>): Promise<T> {
  const next = writeQueue.then(task, task);
  writeQueue = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}

export function resetGitHubAdminCaches(): void {
  knownFileShas.clear();
  writeQueue = Promise.resolve();
}

function shaCacheKey(target: GitHubRepoTarget, cleanPath: string): string {
  return `${target.owner}/${target.repo}@${target.branch}:${cleanPath}`.toLowerCase();
}

function encodeRepoPath(cleanPath: string): string {
  return cleanPath
    .split("/")
    .map((s) => encodeURIComponent(s))
    .join("/");
}

/**
 * Verifies a GitHub Personal Access Token directly against the GitHub API
 * and lists repositories the authenticated user can push to (including the target repo).
 * Token is never persisted to localStorage or sessionStorage.
 */
export async function verifyGitHubToken(
  token: string,
  preferredTarget?: GitHubRepoTarget
): Promise<{
  user: GitHubAuthUser;
  writableRepos: WritableRepoSummary[];
}> {
  const cleaned = token.trim();
  if (!cleaned) {
    throw new Error("Please enter your GitHub Personal Access Token.");
  }

  const headers = {
    Authorization: `Bearer ${cleaned}`,
    Accept: "application/vnd.github+json",
  };

  const userRes = await fetch("https://api.github.com/user", {
    headers,
    cache: "no-store",
  });
  if (!userRes.ok) {
    throw new Error(
      userRes.status === 401
        ? "GitHub rejected this token. Please check that it is valid and has not expired."
        : `GitHub verification failed (HTTP ${userRes.status}).`
    );
  }

  const userPayload = (await userRes.json()) as {
    login: string;
    name: string | null;
    avatar_url: string;
  };

  const reposRes = await fetch(
    "https://api.github.com/user/repos?per_page=100&sort=updated",
    { headers, cache: "no-store" }
  );

  let writableRepos: WritableRepoSummary[] = [];
  if (reposRes.ok) {
    const reposData = (await reposRes.json()) as Array<{
      full_name: string;
      owner: { login: string };
      name: string;
      default_branch: string;
      permissions?: { push?: boolean; admin?: boolean };
    }>;

    writableRepos = reposData
      .filter((r) => !r.permissions || r.permissions.push || r.permissions.admin)
      .map((r) => ({
        fullName: r.full_name,
        owner: r.owner.login,
        name: r.name,
        defaultBranch: r.default_branch || "main",
      }));
  }

  // Also check preferred target directly (supports fine-grained PATs scoped to one repo or org repos)
  if (
    preferredTarget &&
    !writableRepos.some(
      (r) =>
        r.owner.toLowerCase() === preferredTarget.owner.toLowerCase() &&
        r.name.toLowerCase() === preferredTarget.repo.toLowerCase()
    )
  ) {
    const directRes = await fetch(
      `https://api.github.com/repos/${encodeURIComponent(preferredTarget.owner)}/${encodeURIComponent(preferredTarget.repo)}`,
      { headers, cache: "no-store" }
    );
    if (directRes.ok) {
      const repoData = (await directRes.json()) as {
        full_name: string;
        owner: { login: string };
        name: string;
        default_branch: string;
        permissions?: { push?: boolean; admin?: boolean };
      };
      if (
        !repoData.permissions ||
        repoData.permissions.push ||
        repoData.permissions.admin
      ) {
        writableRepos.unshift({
          fullName: repoData.full_name,
          owner: repoData.owner.login,
          name: repoData.name,
          defaultBranch: repoData.default_branch || "main",
        });
      }
    }
  }

  return {
    user: {
      login: userPayload.login,
      name: userPayload.name,
      avatar_url: userPayload.avatar_url,
    },
    writableRepos,
  };
}

function assertSafeRepoPath(filePath: string): string {
  const cleanPath = filePath.replace(/^\/+/, "");
  if (
    !cleanPath ||
    cleanPath.includes("..") ||
    cleanPath.includes("\\") ||
    cleanPath.includes("\0") ||
    !(
      cleanPath.startsWith("public/assets/") ||
      cleanPath === "public/content/archive.json" ||
      cleanPath === "content/archive.json" ||
      cleanPath === GEMINI_CORRECTIONS_JSONL_PATH ||
      cleanPath === GEMINI_CORRECTIONS_GUIDE_PATH
    )
  ) {
    throw new Error(`Disallowed repository file path: ${filePath}`);
  }
  return cleanPath;
}

/**
 * Fetches the current live blob SHA for a file directly from GitHub,
 * bypassing browser HTTP caching (`cache: "no-store"` + unique query param).
 */
async function fetchLiveFileSha(params: {
  token: string;
  target: GitHubRepoTarget;
  cleanPath: string;
}): Promise<string | undefined> {
  const { token, target, cleanPath } = params;
  const encodedPath = encodeRepoPath(cleanPath);
  const apiUrl = `https://api.github.com/repos/${encodeURIComponent(target.owner)}/${encodeURIComponent(target.repo)}/contents/${encodedPath}?ref=${encodeURIComponent(target.branch)}&_ts=${Date.now()}`;

  const res = await fetch(apiUrl, {
    cache: "no-store",
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
    },
  });

  if (res.status === 404) {
    return undefined;
  }
  if (!res.ok) {
    const errBody = (await res.json().catch(() => ({}))) as {
      message?: string;
    };
    throw new Error(
      errBody.message ||
        `Unable to read ${cleanPath} from GitHub (HTTP ${res.status}).`
    );
  }
  const existing = (await res.json()) as { sha?: string };
  return existing.sha;
}

/**
 * Fetches the fresh, uncached `public/content/archive.json` directly from the GitHub API
 * so Admin edits always start from the real latest branch commit (not a stale CDN copy).
 */
export async function fetchArchiveStoreFromGitHub(params: {
  token: string;
  target: GitHubRepoTarget;
}): Promise<ArchiveStoreData | null> {
  const { token, target } = params;
  const cleanPath = "public/content/archive.json";
  const encodedPath = encodeRepoPath(cleanPath);
  const apiUrl = `https://api.github.com/repos/${encodeURIComponent(target.owner)}/${encodeURIComponent(target.repo)}/contents/${encodedPath}?ref=${encodeURIComponent(target.branch)}&_ts=${Date.now()}`;

  const res = await fetch(apiUrl, {
    cache: "no-store",
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
    },
  });

  if (!res.ok) return null;
  const payload = (await res.json()) as { content?: string; sha?: string };
  if (payload.sha) {
    knownFileShas.set(shaCacheKey(target, cleanPath), payload.sha);
  }
  if (!payload.content) return null;

  const cleanedB64 = payload.content.replace(/\s+/g, "");
  const binary = atob(cleanedB64);
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  const jsonText = new TextDecoder().decode(bytes);
  const parsed = JSON.parse(jsonText) as Partial<ArchiveStoreData>;

  return {
    version: typeof parsed.version === "number" ? parsed.version : 2,
    updatedAt: parsed.updatedAt || new Date().toISOString(),
    lineages: Array.isArray(parsed.lineages) ? parsed.lineages : [],
    sayadaws: Array.isArray(parsed.sayadaws) ? parsed.sayadaws : [],
    discourseMeta: parsed.discourseMeta ?? {},
    practiceMeta: parsed.practiceMeta ?? {},
    tips: Array.isArray(parsed.tips) ? parsed.tips : [],
    visualGuides: Array.isArray(parsed.visualGuides) ? parsed.visualGuides : [],
    audioBooks: Array.isArray(parsed.audioBooks) ? parsed.audioBooks : [],
    bookWarnings: sanitizeBookWarnings(parsed.bookWarnings),
    events: Array.isArray(parsed.events) ? parsed.events : [],
    formTabs: Array.isArray(parsed.formTabs) ? parsed.formTabs : [],
  };
}

/**
 * Fetches a live, uncached UTF-8 text file directly from the GitHub Contents API
 * so Admin edits always see the real latest repository text even before GitHub Pages redeploys.
 */
export async function fetchTextFileFromGitHub(params: {
  token: string;
  target: GitHubRepoTarget;
  filePath: string;
}): Promise<string | null> {
  try {
    const cleanPath = assertSafeRepoPath(params.filePath);
    const encodedPath = encodeRepoPath(cleanPath);
    const apiUrl = `https://api.github.com/repos/${encodeURIComponent(params.target.owner)}/${encodeURIComponent(params.target.repo)}/contents/${encodedPath}?ref=${encodeURIComponent(params.target.branch)}&_ts=${Date.now()}`;

    const res = await fetch(apiUrl, {
      cache: "no-store",
      headers: {
        Authorization: `Bearer ${params.token}`,
        Accept: "application/vnd.github+json",
      },
    });

    if (!res.ok) return null;
    const payload = (await res.json()) as {
      content?: string;
      sha?: string;
      download_url?: string;
    };
    if (payload.sha) {
      knownFileShas.set(shaCacheKey(params.target, cleanPath), payload.sha);
    }

    if (payload.content) {
      const cleanedB64 = payload.content.replace(/\s+/g, "");
      const binary = atob(cleanedB64);
      const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
      return new TextDecoder().decode(bytes).trim();
    }

    // Large files (>1 MB) omit inline content and provide download_url
    if (payload.download_url) {
      const rawRes = await fetch(payload.download_url, { cache: "no-store" });
      if (rawRes.ok) {
        return (await rawRes.text()).trim();
      }
    }

    return null;
  } catch {
    return null;
  }
}

/**
 * Commits or updates a single file in the target GitHub repository using the Contents API.
 * Uses a serialized write queue, cache-busted SHA lookups, SHA tracking from responses,
 * and automatic retry on HTTP 409 SHA conflict so rapid edits never fail with stale-SHA errors.
 */
export async function commitFileToGitHub(params: {
  token: string;
  target: GitHubRepoTarget;
  filePath: string;
  base64Content: string;
  commitMessage: string;
}): Promise<{ htmlUrl: string; sha?: string }> {
  return enqueueGitHubWrite(async () => {
    const { token, target, filePath, base64Content, commitMessage } = params;
    const cleanPath = assertSafeRepoPath(filePath);
    const cacheKey = shaCacheKey(target, cleanPath);

    const encodedPath = encodeRepoPath(cleanPath);
    const apiUrl = `https://api.github.com/repos/${encodeURIComponent(target.owner)}/${encodeURIComponent(target.repo)}/contents/${encodedPath}`;
    const headers = {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "Content-Type": "application/json",
    };

    // Always prefer our freshly tracked SHA or fetch uncached live SHA
    let currentSha =
      knownFileShas.get(cacheKey) ??
      (await fetchLiveFileSha({ token, target, cleanPath }));

    const maxAttempts = 3;
    let lastError = "GitHub commit failed.";

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      const putRes = await fetch(apiUrl, {
        method: "PUT",
        cache: "no-store",
        headers,
        body: JSON.stringify({
          message: commitMessage,
          content: base64Content,
          branch: target.branch,
          ...(currentSha ? { sha: currentSha } : {}),
        }),
      });

      if (putRes.ok) {
        const result = (await putRes.json()) as {
          content?: { html_url?: string; sha?: string };
        };
        if (result.content?.sha) {
          knownFileShas.set(cacheKey, result.content.sha);
        }
        return {
          htmlUrl:
            result.content?.html_url ||
            `https://github.com/${target.owner}/${target.repo}/blob/${target.branch}/${cleanPath}`,
          sha: result.content?.sha,
        };
      }

      const errBody = (await putRes.json().catch(() => ({}))) as {
        message?: string;
      };
      lastError = errBody.message || `GitHub commit failed (HTTP ${putRes.status}).`;

      // Auto-recover from 409 Conflict (stale SHA) or 422 missing/wrong SHA
      if (
        (putRes.status === 409 || putRes.status === 422) &&
        attempt < maxAttempts - 1
      ) {
        knownFileShas.delete(cacheKey);
        currentSha = await fetchLiveFileSha({ token, target, cleanPath });
        continue;
      }

      throw new Error(lastError);
    }

    throw new Error(lastError);
  });
}

/**
 * Deletes an existing asset file in the target GitHub repository using the Contents API.
 */
export async function deleteFileFromGitHub(params: {
  token: string;
  target: GitHubRepoTarget;
  filePath: string;
  commitMessage: string;
}): Promise<void> {
  return enqueueGitHubWrite(async () => {
    const { token, target, filePath, commitMessage } = params;
    const cleanPath = assertSafeRepoPath(filePath);
    if (!cleanPath.startsWith("public/assets/")) {
      throw new Error("Only asset files may be deleted.");
    }

    const cacheKey = shaCacheKey(target, cleanPath);
    const encodedPath = encodeRepoPath(cleanPath);
    const apiUrl = `https://api.github.com/repos/${encodeURIComponent(target.owner)}/${encodeURIComponent(target.repo)}/contents/${encodedPath}`;
    const headers = {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "Content-Type": "application/json",
    };

    for (let attempt = 0; attempt < 2; attempt++) {
      const liveSha = await fetchLiveFileSha({ token, target, cleanPath });
      if (!liveSha) {
        knownFileShas.delete(cacheKey);
        return;
      }

      const delRes = await fetch(apiUrl, {
        method: "DELETE",
        cache: "no-store",
        headers,
        body: JSON.stringify({
          message: commitMessage,
          sha: liveSha,
          branch: target.branch,
        }),
      });

      if (delRes.ok || delRes.status === 404) {
        knownFileShas.delete(cacheKey);
        return;
      }

      if (delRes.status === 409 && attempt === 0) {
        knownFileShas.delete(cacheKey);
        continue;
      }

      const errBody = (await delRes.json().catch(() => ({}))) as {
        message?: string;
      };
      throw new Error(
        errBody.message || `GitHub delete failed (HTTP ${delRes.status}).`
      );
    }
  });
}

export async function publishArchiveStoreToGitHub(params: {
  token: string;
  target: GitHubRepoTarget;
  archive: ArchiveStoreData;
  commitMessage?: string;
}): Promise<{ actionsUrl: string }> {
  const payload: ArchiveStoreData = {
    ...params.archive,
    updatedAt: new Date().toISOString(),
  };
  const jsonBase64 = utf8ToBase64(JSON.stringify(payload, null, 2) + "\n");

  await commitFileToGitHub({
    token: params.token,
    target: params.target,
    filePath: "public/content/archive.json",
    base64Content: jsonBase64,
    commitMessage:
      params.commitMessage || "Update Vipassanā Bhāvanā archive data",
  });

  return {
    actionsUrl: `https://github.com/${params.target.owner}/${params.target.repo}/actions`,
  };
}

function assertSafeBurmeseTranscriptPath(filePath: string): string {
  const cleanPath = filePath.replace(/^\/+/, "").trim();
  const allowedPattern =
    /^public\/assets\/(discourses|practice)\/[a-zA-Z0-9._/\- ]+_burm\.txt$/;
  if (
    !allowedPattern.test(cleanPath) ||
    cleanPath.includes("..") ||
    cleanPath.includes("\\") ||
    cleanPath.includes("\0") ||
    cleanPath.includes("/audio/") ||
    cleanPath.includes("/visuals/")
  ) {
    throw new Error(
      `Disallowed file path for Burmese proofreading PR: ${cleanPath}`
    );
  }
  return cleanPath;
}

/**
 * Creates ONE dedicated `proofread/burmese-*` branch from the repository's base branch,
 * commits one or more allowlisted Burmese transcripts (`*_burm.txt`), optionally updates
 * the cumulative Gemini correction dataset (`training/burmese_corrections.jsonl` and
 * `training/gemini_burmese_correction_guide.md`), and opens a SINGLE GitHub Pull Request
 * so merging triggers only ONE GitHub Pages build regardless of how many edits were made.
 */
export async function createBatchedBurmeseProofreadPullRequest(params: {
  token: string;
  target: GitHubRepoTarget;
  fileUpdates: BatchedBurmeseFileUpdate[];
  correctionEntries?: BurmeseCorrectionEntry[];
  includeGeminiTrainingFiles?: boolean;
}): Promise<{
  prUrl: string;
  prNumber: number;
  branch: string;
  trainingFilesUpdated: boolean;
  totalCumulativeCorrections: number;
}> {
  if (params.fileUpdates.length === 0) {
    throw new Error("Select at least one Burmese revision to include in the PR.");
  }

  // Validate every target file path BEFORE creating a branch on GitHub
  const validatedUpdates = params.fileUpdates.map((item) => ({
    ...item,
    targetFilePath: assertSafeBurmeseTranscriptPath(item.targetFilePath),
  }));

  const headers = {
    Authorization: `Bearer ${params.token.trim()}`,
    Accept: "application/vnd.github+json",
    "Content-Type": "application/json",
  };
  const ownerEnc = encodeURIComponent(params.target.owner);
  const repoEnc = encodeURIComponent(params.target.repo);
  const baseBranch = params.target.branch || "main";

  // 1. Fetch latest HEAD commit SHA of base branch
  const refRes = await fetch(
    `https://api.github.com/repos/${ownerEnc}/${repoEnc}/git/ref/heads/${encodeURIComponent(baseBranch)}`,
    { headers, cache: "no-store" }
  );
  if (!refRes.ok) {
    const errBody = (await refRes.json().catch(() => ({}))) as {
      message?: string;
    };
    throw new Error(
      errBody.message ||
        `Unable to read base branch "${baseBranch}" on GitHub (HTTP ${refRes.status}).`
    );
  }
  const refData = (await refRes.json()) as { object?: { sha?: string } };
  const baseSha = refData.object?.sha;
  if (!baseSha) {
    throw new Error(`Missing commit SHA for base branch "${baseBranch}".`);
  }

  // 2. Create ONE dedicated proofread branch
  const isSingleFile = validatedUpdates.length === 1;
  const safeSlug = isSingleFile
    ? validatedUpdates[0].urlSlug
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 48)
    : `batch-${validatedUpdates.length}files`;
  const stamp = new Date()
    .toISOString()
    .replace(/[-:T.Z]/g, "")
    .slice(0, 14);
  const branch = `proofread/burmese-${safeSlug || "text"}-${stamp}`;

  const createBranchRes = await fetch(
    `https://api.github.com/repos/${ownerEnc}/${repoEnc}/git/refs`,
    {
      method: "POST",
      headers,
      body: JSON.stringify({
        ref: `refs/heads/${branch}`,
        sha: baseSha,
      }),
    }
  );
  if (!createBranchRes.ok) {
    const errBody = (await createBranchRes.json().catch(() => ({}))) as {
      message?: string;
    };
    throw new Error(
      errBody.message ||
        `Unable to create branch "${branch}" (HTTP ${createBranchRes.status}). Check that your token has Contents: Read & Write.`
    );
  }

  const branchTarget: GitHubRepoTarget = {
    ...params.target,
    branch,
  };

  // 3. Commit every allowlisted Burmese transcript file sequentially onto the single branch
  for (const update of validatedUpdates) {
    await commitFileToGitHub({
      token: params.token,
      target: branchTarget,
      filePath: update.targetFilePath,
      base64Content: utf8ToBase64(update.proposedText),
      commitMessage: `Proofread Burmese text: ${update.itemTitle} (${update.totalChangedSegments} edit${update.totalChangedSegments === 1 ? "" : "s"})`,
    });
  }

  // 4. Optionally update cumulative Gemini training dataset + prompt guide on the SAME branch
  let trainingFilesUpdated = false;
  let totalCumulativeCorrections = 0;
  const newEntries = params.correctionEntries ?? [];

  if (params.includeGeminiTrainingFiles && newEntries.length > 0) {
    const existingJsonl = await fetchTextFileFromGitHub({
      token: params.token,
      target: {
        ...params.target,
        branch: baseBranch,
      },
      filePath: GEMINI_CORRECTIONS_JSONL_PATH,
    });

    const mergedJsonl = mergeBurmeseCorrectionsJsonl(existingJsonl, newEntries);
    const cumulativeEntries = parseBurmeseCorrectionsJsonl(mergedJsonl);
    totalCumulativeCorrections = cumulativeEntries.length;

    if (mergedJsonl.trim()) {
      const guideMarkdown =
        buildGeminiBurmeseCorrectionGuideMarkdown(cumulativeEntries);

      await commitFileToGitHub({
        token: params.token,
        target: branchTarget,
        filePath: GEMINI_CORRECTIONS_JSONL_PATH,
        base64Content: utf8ToBase64(mergedJsonl),
        commitMessage: `Update Gemini Burmese correction dataset (+${newEntries.length} pairs, ${totalCumulativeCorrections} total)`,
      });

      await commitFileToGitHub({
        token: params.token,
        target: branchTarget,
        filePath: GEMINI_CORRECTIONS_GUIDE_PATH,
        base64Content: utf8ToBase64(guideMarkdown),
        commitMessage: `Update Gemini Burmese transcription correction guide (${totalCumulativeCorrections} verified fixes)`,
      });

      trainingFilesUpdated = true;
    }
  }

  // 5. Open ONE Pull Request targeting base branch
  const totalEdits = validatedUpdates.reduce(
    (sum, u) => sum + u.totalChangedSegments,
    0
  );
  const allAuthors = Array.from(
    new Set(validatedUpdates.flatMap((u) => u.authors).filter(Boolean))
  );

  const prTitle = isSingleFile
    ? `Burmese proofread: ${validatedUpdates[0].itemTitle}`.slice(0, 180)
    : `Burmese proofread batch: ${validatedUpdates.length} transcripts (${totalEdits} edits)`.slice(
        0,
        180
      );

  const fileListMarkdown = validatedUpdates
    .map((u) => {
      const noteText =
        u.notes.length > 0 ? ` — _Note: ${u.notes.join("; ")}_` : "";
      return `- **${u.itemTitle}** (\`${u.targetFilePath}\`) — ${u.totalChangedSegments} edit${u.totalChangedSegments === 1 ? "" : "s"}${noteText}`;
    })
    .join("\n");

  const prBody = [
    isSingleFile
      ? `### Burmese Text Correction Proposal`
      : `### Batched Burmese Text Corrections (${validatedUpdates.length} transcripts in 1 build)`,
    allAuthors.length > 0 ? `- **Proofread by**: ${allAuthors.join(", ")}` : "",
    `- **Total edited segments**: ${totalEdits}`,
    ``,
    `#### Updated Burmese Transcripts`,
    fileListMarkdown,
    trainingFilesUpdated
      ? [
          ``,
          `#### Gemini Transcription Correction Dataset (Auto-Updated)`,
          `- \`${GEMINI_CORRECTIONS_JSONL_PATH}\` (**${totalCumulativeCorrections}** cumulative PII-free before/after pairs)`,
          `- \`${GEMINI_CORRECTIONS_GUIDE_PATH}\` (ready-to-paste Gemini system prompt + recurring Burmese/Pāli mistake glossary)`,
        ].join("\n")
      : "",
    ``,
    `_Merging this single PR updates all included Burmese transcripts in one GitHub Pages deployment._`,
  ]
    .filter(Boolean)
    .join("\n");

  const prRes = await fetch(
    `https://api.github.com/repos/${ownerEnc}/${repoEnc}/pulls`,
    {
      method: "POST",
      headers,
      body: JSON.stringify({
        title: prTitle,
        head: branch,
        base: baseBranch,
        body: prBody,
      }),
    }
  );

  if (!prRes.ok) {
    const errBody = (await prRes.json().catch(() => ({}))) as {
      message?: string;
    };
    throw new Error(
      errBody.message ||
        `Branch committed ("${branch}"), but creating Pull Request failed (HTTP ${prRes.status}). Check that your token has Pull requests: Read & Write.`
    );
  }

  const prData = (await prRes.json()) as {
    html_url?: string;
    number?: number;
  };
  if (!prData.html_url || !prData.number) {
    throw new Error("GitHub returned an incomplete Pull Request response.");
  }

  return {
    prUrl: prData.html_url,
    prNumber: prData.number,
    branch,
    trainingFilesUpdated,
    totalCumulativeCorrections,
  };
}

/**
 * Convenience wrapper for creating a single-file Burmese proofreading Pull Request.
 */
export async function createBurmeseProofreadPullRequest(params: {
  token: string;
  target: GitHubRepoTarget;
  filePath: string;
  proposedText: string;
  urlSlug: string;
  itemTitle: string;
  authorName: string;
  authorEmail: string;
  changedSegmentCount: number;
  proofreaderNote?: string;
  correctionEntries?: BurmeseCorrectionEntry[];
  includeGeminiTrainingFiles?: boolean;
}): Promise<{
  prUrl: string;
  prNumber: number;
  branch: string;
  trainingFilesUpdated: boolean;
  totalCumulativeCorrections: number;
}> {
  return createBatchedBurmeseProofreadPullRequest({
    token: params.token,
    target: params.target,
    fileUpdates: [
      {
        targetFilePath: params.filePath,
        proposedText: params.proposedText,
        urlSlug: params.urlSlug,
        itemTitle: params.itemTitle,
        revisionIds: [],
        totalChangedSegments: params.changedSegmentCount,
        authors: params.authorName ? [params.authorName] : [],
        notes: params.proofreaderNote?.trim()
          ? [params.proofreaderNote.trim()]
          : [],
      },
    ],
    correctionEntries: params.correctionEntries,
    includeGeminiTrainingFiles: params.includeGeminiTrainingFiles,
  });
}

