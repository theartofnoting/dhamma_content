import {
  AlertCircle,
  ArrowLeft,
  Loader2,
  ShieldCheck,
} from "lucide-react";
import { useState, type FormEvent } from "react";
import { verifyGitHubToken } from "../../services/githubAdmin";
import type { AdminSession, GitHubRepoTarget } from "../../types/archive";

interface AdminAuthCardProps {
  initialRepoTarget: GitHubRepoTarget;
  onLoginSuccess: (session: AdminSession) => void;
  onBackToSite: () => void;
}

export function AdminAuthCard({
  initialRepoTarget,
  onLoginSuccess,
  onBackToSite,
}: AdminAuthCardProps) {
  const [pat, setPat] = useState("");
  const [owner, setOwner] = useState("");
  const [repo, setRepo] = useState("");
  const [branch, setBranch] = useState(initialRepoTarget.branch || "main");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleGitHubSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const cleanOwner = owner.trim();
    const cleanRepo = repo.trim();
    const cleanBranch = branch.trim() || "main";

    if (!pat.trim()) {
      setErrorMessage("Please enter a GitHub Personal Access Token.");
      return;
    }
    if (!cleanOwner || !cleanRepo) {
      setErrorMessage("Please enter Owner and Repository.");
      return;
    }

    setIsSubmitting(true);
    try {
      const target: GitHubRepoTarget = {
        owner: cleanOwner,
        repo: cleanRepo,
        branch: cleanBranch,
      };
      const { user, writableRepos } = await verifyGitHubToken(
        pat.trim(),
        target
      );
      const cleanToken = pat.trim();
      setPat("");
      onLoginSuccess({
        isAuthenticated: true,
        authMode: "github",
        token: cleanToken,
        githubToken: cleanToken,
        user,
        repoTarget: target,
        writableRepos,
      });
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Authentication failed."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-lg px-4 py-12 sm:px-6 sm:py-16">
      <button
        type="button"
        onClick={onBackToSite}
        className="mb-6 inline-flex min-h-[40px] items-center gap-2 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>Return to archive</span>
      </button>

      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-6 shadow-xs sm:p-8">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[var(--accent)]/10 text-[var(--accent)]">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </div>
          <h1 className="font-serif text-2xl font-semibold text-[var(--text-primary)]">
            Archive Administration
          </h1>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="mt-5 flex items-start gap-2.5 rounded-lg border border-red-600/25 bg-red-50 px-4 py-3 text-sm text-red-800"
          >
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0"
              aria-hidden="true"
            />
            <span>{errorMessage}</span>
          </div>
        )}

        <form onSubmit={handleGitHubSubmit} className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="admin-gh-token"
              className="block text-sm font-medium text-[var(--text-primary)]"
            >
              GitHub Personal Access Token
            </label>
            <input
              id="admin-gh-token"
              type="password"
              autoComplete="off"
              value={pat}
              onChange={(e) => setPat(e.target.value)}
              placeholder="ghp_... / github_pat_..."
              className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 py-2.5 font-mono text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label
                htmlFor="admin-gh-owner"
                className="block text-xs font-medium text-[var(--text-secondary)]"
              >
                Owner
              </label>
              <input
                id="admin-gh-owner"
                type="text"
                autoComplete="off"
                value={owner}
                onChange={(e) => setOwner(e.target.value)}
                placeholder="owner"
                className="mt-1 min-h-[42px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="admin-gh-repo"
                className="block text-xs font-medium text-[var(--text-secondary)]"
              >
                Repository
              </label>
              <input
                id="admin-gh-repo"
                type="text"
                autoComplete="off"
                value={repo}
                onChange={(e) => setRepo(e.target.value)}
                placeholder="repository"
                className="mt-1 min-h-[42px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="admin-gh-branch"
                className="block text-xs font-medium text-[var(--text-secondary)]"
              >
                Branch
              </label>
              <input
                id="admin-gh-branch"
                type="text"
                autoComplete="off"
                value={branch}
                onChange={(e) => setBranch(e.target.value)}
                placeholder="main"
                className="mt-1 min-h-[42px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="mt-2 inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg bg-[var(--accent-fill)] px-5 py-2.5 text-sm font-semibold text-[var(--on-accent)] transition-colors hover:bg-[var(--accent-fill-hover)] disabled:opacity-60"
          >
            {isSubmitting && (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            )}
            <span>Sign In</span>
          </button>
        </form>
      </div>
    </div>
  );
}
