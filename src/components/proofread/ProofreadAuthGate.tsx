import { Loader2, ShieldAlert, ShieldCheck } from "lucide-react";
import type { ProofreadCopy } from "./proofreadCopy";

interface ProofreadAuthGateProps {
  t: ProofreadCopy;
  isChecking: boolean;
  deniedInfo: {
    email: string;
    reason?: "unverified_email" | "not_allowlisted" | "inactive";
  } | null;
  authError: string | null;
  onGoogleSignIn: () => void;
}

export function ProofreadAuthGate({
  t,
  isChecking,
  deniedInfo,
  authError,
  onGoogleSignIn,
}: ProofreadAuthGateProps) {
  if (isChecking) {
    return (
      <div className="mx-auto max-w-lg rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center">
        <Loader2
          className="mx-auto h-7 w-7 animate-spin text-[var(--accent)]"
          aria-hidden="true"
        />
        <p className="mt-4 text-sm text-[var(--text-secondary)]">
          {t.loginChecking}
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-lg rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 sm:p-10">
      {deniedInfo ? (
        <div className="space-y-4">
          <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
            <ShieldAlert className="h-5 w-5" aria-hidden="true" />
          </div>
          <h1 className="font-serif text-xl font-semibold text-[var(--text-primary)]">
            {t.deniedHeading}
          </h1>
          <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
            {deniedInfo.reason === "inactive" ? t.deniedInactive : t.deniedBody}
          </p>
          {deniedInfo.email && (
            <p className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2 font-mono text-xs text-[var(--text-secondary)]">
              {deniedInfo.email}
            </p>
          )}
          <button
            type="button"
            onClick={onGoogleSignIn}
            className="mt-2 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[var(--accent)] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[var(--accent-hover)]"
          >
            {t.deniedTryAnother}
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="font-serif text-2xl font-semibold text-[var(--text-primary)] [text-wrap:balance]">
              {t.loginHeading}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
              {t.loginBody}
            </p>
          </div>
          <p className="text-xs text-[var(--text-muted)]">{t.scopeNotice}</p>
          {authError && (
            <p className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
              {authError}
            </p>
          )}
          <button
            type="button"
            onClick={onGoogleSignIn}
            className="inline-flex min-h-[46px] w-full items-center justify-center gap-2.5 rounded-lg bg-[var(--accent)] px-5 py-3 text-sm font-medium text-white transition-colors hover:bg-[var(--accent-hover)]"
          >
            {t.loginButton}
          </button>
        </div>
      )}
    </div>
  );
}
