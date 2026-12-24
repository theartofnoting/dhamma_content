import {
  ArrowRight,
  Bot,
  Check,
  CheckCheck,
  GitPullRequest,
  Repeat,
  Sparkles,
  Users,
} from "lucide-react";
import type { AutoFixCandidate } from "../../shared/burmeseEditingPortal";
import type { EditingPortalCopy } from "./editingCopy";

export interface RepeatedPhraseMatch {
  id: string;
  segmentIndex: number;
  anchorTag: string;
  wrongText: string;
  rightText: string;
  contextSnippet: string;
}

interface AutoFixPanelProps {
  copy: EditingPortalCopy;
  ruleCandidates: AutoFixCandidate[];
  repeatedMatches: RepeatedPhraseMatch[];
  onApplyAllRules: () => void;
  onApplySingleRule: (candidate: AutoFixCandidate) => void;
  onCreateSuggestionsFromRepeats: () => void;
  onApplyAllRepeatsDirectly: () => void;
}

const PIPELINE_ICONS = [Users, CheckCheck, Bot, GitPullRequest];

export function AutoFixPanel({
  copy,
  ruleCandidates,
  repeatedMatches,
  onApplyAllRules,
  onApplySingleRule,
  onCreateSuggestionsFromRepeats,
  onApplyAllRepeatsDirectly,
}: AutoFixPanelProps) {
  return (
    <div className="space-y-6">
      {/* Recommended 4-Step Safe Automation Flow */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/70 p-5 sm:p-6">
        <h2 className="font-serif text-xl font-medium text-[var(--text-primary)]">
          {copy.autoFixIntroTitle}
        </h2>
        <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-secondary)]">
          {copy.autoFixIntroPrefix}
          <strong className="font-semibold text-[var(--text-primary)]">
            {copy.autoFixIntroLayer1}
          </strong>{" "}
          +{" "}
          <strong className="font-semibold text-[var(--text-primary)]">
            {copy.autoFixIntroLayer2}
          </strong>{" "}
          +{" "}
          <strong className="font-semibold text-[var(--text-primary)]">
            {copy.autoFixIntroLayer3}
          </strong>
          .
        </p>

        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {copy.pipelineSteps.map((step, idx) => {
            const Icon = PIPELINE_ICONS[idx] ?? Sparkles;
            return (
              <div
                key={step.title}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4"
              >
                <div className="flex items-center gap-2 text-xs font-semibold text-[var(--accent)]">
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{step.title}</span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                  {step.body}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Section A: Mined Exact-Match Rules */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
              <Sparkles className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
              <span>{copy.sectionATitle(ruleCandidates.length)}</span>
            </h3>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              {copy.sectionADesc}
            </p>
          </div>
          {ruleCandidates.length > 0 && (
            <button
              type="button"
              onClick={onApplyAllRules}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[var(--accent)] px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[var(--accent-hover)]"
            >
              <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{copy.applyAllRulesBtn(ruleCandidates.length)}</span>
            </button>
          )}
        </div>

        {ruleCandidates.length === 0 ? (
          <p className="mt-4 rounded-xl bg-[var(--bg-surface)] px-4 py-3 text-xs text-[var(--text-muted)]">
            {copy.sectionAEmpty}
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-[var(--border-subtle)]">
            {ruleCandidates.map((cand) => (
              <li
                key={cand.id}
                className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <span className="font-mono text-[11px] font-medium text-[var(--text-muted)]">
                      [{cand.anchorTag}]
                    </span>
                    <span
                      lang="my"
                      className="rounded bg-[#FEF2F2] px-1.5 py-0.5 text-[#991B1B] line-through"
                    >
                      {cand.wrongText}
                    </span>
                    <ArrowRight
                      className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]"
                      aria-hidden="true"
                    />
                    <span
                      lang="my"
                      className="rounded bg-[var(--accent-soft)] px-1.5 py-0.5 font-medium text-[var(--accent)]"
                    >
                      {cand.rightText}
                    </span>
                  </div>
                  <p
                    lang="my"
                    className="mt-1 truncate text-xs text-[var(--text-muted)]"
                  >
                    {cand.contextSnippet}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onApplySingleRule(cand)}
                  className="inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-3 py-1 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent)] hover:text-[var(--accent)]"
                >
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{copy.acceptBtn}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Section B: Burmese ASR Repetition Cleaner */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
              <Repeat className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
              <span>{copy.sectionBTitle(repeatedMatches.length)}</span>
            </h3>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              {copy.sectionBDesc}
            </p>
          </div>
          {repeatedMatches.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onCreateSuggestionsFromRepeats}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--accent-border)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-medium text-[var(--accent)] hover:bg-[var(--accent-soft)]"
              >
                <span>{copy.queueRepeatsBtn}</span>
              </button>
              <button
                type="button"
                onClick={onApplyAllRepeatsDirectly}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[var(--accent-hover)]"
              >
                <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{copy.cleanAllRepeatsBtn}</span>
              </button>
            </div>
          )}
        </div>

        {repeatedMatches.length === 0 ? (
          <p className="mt-4 rounded-xl bg-[var(--bg-surface)] px-4 py-3 text-xs text-[var(--text-muted)]">
            {copy.sectionBEmpty}
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-[var(--border-subtle)]">
            {repeatedMatches.map((rep) => (
              <li key={rep.id} className="py-3">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="font-mono text-[11px] font-medium text-[var(--text-muted)]">
                    [{rep.anchorTag}]
                  </span>
                  <span
                    lang="my"
                    className="rounded bg-[#FEF2F2] px-1.5 py-0.5 text-[#991B1B] line-through"
                  >
                    {rep.wrongText}
                  </span>
                  <ArrowRight
                    className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]"
                    aria-hidden="true"
                  />
                  <span
                    lang="my"
                    className="rounded bg-[var(--accent-soft)] px-1.5 py-0.5 font-medium text-[var(--accent)]"
                  >
                    {rep.rightText}
                  </span>
                </div>
                <p
                  lang="my"
                  className="mt-1 truncate text-xs text-[var(--text-muted)]"
                >
                  {rep.contextSnippet}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
