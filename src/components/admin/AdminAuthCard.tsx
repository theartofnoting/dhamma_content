import {
  AlertCircle,
  ArrowLeft,
  Github,
  KeyRound,
  Loader2,
  Lock,
  ShieldCheck,
} from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { verifyGitHubToken } from "../../services/githubAdmin";
import {
  fetchServerAdminStatus,
  loginServerAdmin,
  setupServerAdminPassword,
  type ServerAdminStatus,
} from "../../services/serverAdmin";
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
  const [serverStatus, setServerStatus] = useState<ServerAdminStatus | null>(
    null
  );
  const [authTab, setAuthTab] = useState<"server" | "github">("server");

  // Server password fields
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  // GitHub PAT fields
  const [pat, setPat] = useState("");
  const [owner, setOwner] = useState(initialRepoTarget.owner);
  const [repo, setRepo] = useState(initialRepoTarget.repo);
  const [branch, setBranch] = useState(initialRepoTarget.branch);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void fetchServerAdminStatus().then((status) => {
      if (!active) return;
      setServerStatus(status);
      if (!status.backendAvailable) {
        setAuthTab("github");
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const handleServerSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    const trimmed = password.trim();
    if (!trimmed) {
      setErrorMessage("Please enter an administrator password.");
      return;
    }

    if (serverStatus?.needsSetup) {
      if (trimmed.length < 8) {
        setErrorMessage("Administrator password must be at least 8 characters.");
        return;
      }
      if (trimmed !== confirmPassword.trim()) {
        setErrorMessage("Password confirmation does not match.");
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const token = serverStatus?.needsSetup
        ? await setupServerAdminPassword(trimmed)
        : await loginServerAdmin(trimmed);

      setPassword("");
      setConfirmPassword("");
      onLoginSuccess({
        isAuthenticated: true,
        authMode: "server",
        token,
        user: {
          login: "admin",
          name: "Site Administrator",
          avatar_url: "",
        },
        repoTarget: initialRepoTarget,
        writableRepos: [],
      });
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Authentication failed."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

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
      setErrorMessage("Please specify the repository owner and repository name.");
      return;
    }

    setIsSubmitting(true);
    try {
      const target: GitHubRepoTarget = {
        owner: cleanOwner,
        repo: cleanRepo,
        branch: cleanBranch,
      };
      const { user, writableRepos } = await verifyGitHubToken(pat.trim(), target);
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
        err instanceof Error ? err.message : "GitHub sign-in failed."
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

      <div className="rounded-xl border border-[var(--border-subtle)] bg-white p-6 shadow-xs sm:p-8">
        <div className="flex items-start gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[var(--accent)]/10 text-[var(--accent)]">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="font-serif text-2xl font-semibold text-[var(--text-primary)] sm:text-3xl">
              Archive Administration
            </h1>
            <p className="mt-1 text-sm leading-relaxed text-[var(--text-secondary)]">
              Sign in to manage discourses, lineages, Sayadaws, practice tips,
              activities, and forms.
            </p>
          </div>
        </div>

        {/* Auth mode selector when backend is available */}
        {serverStatus?.backendAvailable && (
          <div
            role="tablist"
            aria-label="Sign-in method"
            className="mt-6 grid grid-cols-2 gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={authTab === "server"}
              onClick={() => {
                setAuthTab("server");
                setErrorMessage(null);
              }}
              className={`inline-flex min-h-[40px] items-center justify-center gap-2 rounded-md px-3 text-sm font-medium transition-colors ${
                authTab === "server"
                  ? "bg-white text-[var(--accent)] shadow-2xs"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              <Lock className="h-4 w-4" aria-hidden="true" />
              <span>Server Password</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={authTab === "github"}
              onClick={() => {
                setAuthTab("github");
                setErrorMessage(null);
              }}
              className={`inline-flex min-h-[40px] items-center justify-center gap-2 rounded-md px-3 text-sm font-medium transition-colors ${
                authTab === "github"
                  ? "bg-white text-[var(--accent)] shadow-2xs"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              <Github className="h-4 w-4" aria-hidden="true" />
              <span>GitHub Repository</span>
            </button>
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="mt-5 flex items-start gap-2.5 rounded-lg border border-[#DC2626]/25 bg-[#FEF2F2] px-4 py-3 text-sm text-[#991B1B]"
          >
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0"
              aria-hidden="true"
            />
            <span>{errorMessage}</span>
          </div>
        )}

        {serverStatus === null ? (
          <div className="mt-8 flex items-center justify-center gap-2.5 py-6 text-sm text-[var(--text-secondary)]">
            <Loader2
              className="h-4 w-4 animate-spin text-[var(--accent)]"
              aria-hidden="true"
            />
            <span>Checking admin connection...</span>
          </div>
        ) : authTab === "server" && serverStatus.backendAvailable ? (
          <form onSubmit={handleServerSubmit} className="mt-6 space-y-4">
            {serverStatus.needsSetup && (
              <div className="rounded-lg border border-[var(--accent)]/20 bg-[var(--accent)]/5 px-4 py-3 text-sm leading-relaxed text-[var(--accent)]">
                First-time setup: create a strong administrator password (at
                least 8 characters) to protect this server.
              </div>
            )}

            <div>
              <label
                htmlFor="admin-server-password"
                className="block text-sm font-medium text-[var(--text-primary)]"
              >
                {serverStatus.needsSetup
                  ? "Create Administrator Password"
                  : "Administrator Password"}
              </label>
              <input
                id="admin-server-password"
                type="password"
                autoComplete={
                  serverStatus.needsSetup ? "new-password" : "current-password"
                }
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-white px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>

            {serverStatus.needsSetup && (
              <div>
                <label
                  htmlFor="admin-server-confirm"
                  className="block text-sm font-medium text-[var(--text-primary)]"
                >
                  Confirm Password
                </label>
                <input
                  id="admin-server-confirm"
                  type="password"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-white px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="mt-2 inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg bg-[var(--accent)] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-60"
            >
              {isSubmitting ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <KeyRound className="h-4 w-4" aria-hidden="true" />
              )}
              <span>
                {serverStatus.needsSetup
                  ? "Create Password & Enter Admin"
                  : "Sign In"}
              </span>
            </button>
          </form>
        ) : (
          <form onSubmit={handleGitHubSubmit} className="mt-6 space-y-4">
            <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
              Use a GitHub Personal Access Token with Contents read/write
              permission on your archive repository. Your token stays in memory
              only and is cleared when you refresh or sign out.
            </p>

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
                placeholder="ghp_... or github_pat_..."
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-white px-3.5 py-2.5 font-mono text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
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
                  value={owner}
                  onChange={(e) => setOwner(e.target.value)}
                  placeholder="username"
                  className="mt-1 min-h-[42px] w-full rounded-lg border border-[var(--border-strong)] bg-white px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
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
                  value={repo}
                  onChange={(e) => setRepo(e.target.value)}
                  placeholder="repository"
                  className="mt-1 min-h-[42px] w-full rounded-lg border border-[var(--border-strong)] bg-white px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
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
                  value={branch}
                  onChange={(e) => setBranch(e.target.value)}
                  placeholder="main"
                  className="mt-1 min-h-[42px] w-full rounded-lg border border-[var(--border-strong)] bg-white px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="mt-2 inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg bg-[var(--accent)] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-60"
            >
              {isSubmitting ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Github className="h-4 w-4" aria-hidden="true" />
              )}
              <span>Verify & Connect Repository</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
