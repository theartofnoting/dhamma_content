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

  const userRes = await fetch("https://api.github.com/user", { headers });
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
    { headers }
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
      { headers }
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
    !(
      cleanPath.startsWith("public/assets/") ||
      cleanPath === "public/content/archive.json" ||
      cleanPath === "content/archive.json"
    )
  ) {
    throw new Error(`Disallowed repository file path: ${filePath}`);
  }
  return cleanPath;
}

/**
 * Commits or updates a single file in the target GitHub repository using the Contents API.
 */
export async function commitFileToGitHub(params: {
  token: string;
  target: GitHubRepoTarget;
  filePath: string;
  base64Content: string;
  commitMessage: string;
}): Promise<{ htmlUrl: string }> {
  const { token, target, filePath, base64Content, commitMessage } = params;
  const cleanPath = assertSafeRepoPath(filePath);

  const encodedPath = cleanPath
    .split("/")
    .map((s) => encodeURIComponent(s))
    .join("/");

  const apiUrl = `https://api.github.com/repos/${encodeURIComponent(target.owner)}/${encodeURIComponent(target.repo)}/contents/${encodedPath}`;
  const headers = {
    Authorization: `Bearer ${token}`,
    Accept: "application/vnd.github+json",
    "Content-Type": "application/json",
  };

  let existingSha: string | undefined;
  const checkRes = await fetch(
    `${apiUrl}?ref=${encodeURIComponent(target.branch)}`,
    { headers }
  );
  if (checkRes.ok) {
    const existing = (await checkRes.json()) as { sha?: string };
    existingSha = existing.sha;
  }

  const putRes = await fetch(apiUrl, {
    method: "PUT",
    headers,
    body: JSON.stringify({
      message: commitMessage,
      content: base64Content,
      branch: target.branch,
      ...(existingSha ? { sha: existingSha } : {}),
    }),
  });

  if (!putRes.ok) {
    const errBody = (await putRes.json().catch(() => ({}))) as {
      message?: string;
    };
    throw new Error(
      errBody.message || `GitHub commit failed (HTTP ${putRes.status}).`
    );
  }

  const result = (await putRes.json()) as {
    content?: { html_url?: string };
  };

  return {
    htmlUrl:
      result.content?.html_url ||
      `https://github.com/${target.owner}/${target.repo}/blob/${target.branch}/${cleanPath}`,
  };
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
  const { token, target, filePath, commitMessage } = params;
  const cleanPath = assertSafeRepoPath(filePath);
  if (!cleanPath.startsWith("public/assets/")) {
    throw new Error("Only asset files may be deleted.");
  }

  const encodedPath = cleanPath
    .split("/")
    .map((s) => encodeURIComponent(s))
    .join("/");

  const apiUrl = `https://api.github.com/repos/${encodeURIComponent(target.owner)}/${encodeURIComponent(target.repo)}/contents/${encodedPath}`;
  const headers = {
    Authorization: `Bearer ${token}`,
    Accept: "application/vnd.github+json",
    "Content-Type": "application/json",
  };

  const checkRes = await fetch(
    `${apiUrl}?ref=${encodeURIComponent(target.branch)}`,
    { headers }
  );
  if (!checkRes.ok) {
    if (checkRes.status === 404) return;
    throw new Error(`Unable to inspect file for deletion (HTTP ${checkRes.status}).`);
  }
  const existing = (await checkRes.json()) as { sha?: string };
  if (!existing.sha) return;

  const delRes = await fetch(apiUrl, {
    method: "DELETE",
    headers,
    body: JSON.stringify({
      message: commitMessage,
      sha: existing.sha,
      branch: target.branch,
    }),
  });

  if (!delRes.ok) {
    const errBody = (await delRes.json().catch(() => ({}))) as {
      message?: string;
    };
    throw new Error(
      errBody.message || `GitHub delete failed (HTTP ${delRes.status}).`
    );
  }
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
      params.commitMessage || "Update Vipassana Bhavana archive data",
  });

  return {
    actionsUrl: `https://github.com/${params.target.owner}/${params.target.repo}/actions`,
  };
}
