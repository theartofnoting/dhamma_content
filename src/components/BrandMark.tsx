import type { SiteLocale } from "../data/i18n";

interface ArtOfNotingEmblemProps {
  className?: string;
  size?: number;
}

function pickLocaleText(
  locale: SiteLocale,
  labels: { vi: string; en: string; my: string }
): string {
  if (locale === "en") return labels.en;
  if (locale === "my") return labels.my;
  return labels.vi;
}

/**
 * The Art of Noting × Vipassana Bhavana emblem (shared with Meditation_app):
 * - Open concentric awareness circle (Sati / mindful space)
 * - Warm lotus-gold noting dot at the crown (pure bare noting)
 * - Three balanced rising lotus petals (Vipassanā contemplation)
 */
export function ArtOfNotingEmblem({
  className = "h-5 w-5",
  size,
}: ArtOfNotingEmblemProps) {
  return (
    <svg
      viewBox="0 0 64 64"
      width={size}
      height={size}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Open Enso awareness circle */}
      <path
        d="M44.6 15.0 A22 22 0 1 1 19.4 15.0"
        stroke="currentColor"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeOpacity="0.9"
      />
      {/* Subtle inner stillness ring */}
      <circle
        cx="32"
        cy="33"
        r="16.5"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeOpacity="0.26"
      />
      {/* Pure noting dot at top crown */}
      <circle cx="32" cy="12" r="3.4" fill="var(--warm-gold, #d6ad69)" />
      {/* Center breath/lotus petal */}
      <path
        d="M32 20.5 C36.8 27.0 36.8 35.6 32 42.0 C27.2 35.6 27.2 27.0 32 20.5 Z"
        fill="currentColor"
      />
      {/* Left supporting petal */}
      <path
        d="M31.3 42.2 C24.6 40.1 19.7 35.0 18.0 28.8 C23.6 30.3 28.4 35.0 31.3 42.2 Z"
        fill="currentColor"
        fillOpacity="0.62"
      />
      {/* Right supporting petal */}
      <path
        d="M32.7 42.2 C39.4 40.1 44.3 35.0 46.0 28.8 C40.4 30.3 35.6 35.0 32.7 42.2 Z"
        fill="currentColor"
        fillOpacity="0.62"
      />
      {/* Quiet grounding base */}
      <path
        d="M24.5 45.8 C28.8 47.6 35.2 47.6 39.5 45.8"
        stroke="var(--warm-gold, #d6ad69)"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeOpacity="0.9"
      />
    </svg>
  );
}

interface BrandLockupProps {
  brandTitle: string;
  locale: SiteLocale;
  variant?: "topbar" | "footer" | "compact";
}

export function BrandLockup({
  brandTitle,
  locale,
  variant = "topbar",
}: BrandLockupProps) {
  if (variant === "compact") {
    return (
      <span className="inline-flex items-center gap-2 text-xs text-[var(--text-muted)]">
        <ArtOfNotingEmblem className="h-4 w-4 shrink-0 text-[var(--accent)]" />
        <span className="font-serif font-medium text-[var(--text-secondary)]">
          {brandTitle}
        </span>
        <span aria-hidden="true">·</span>
        <span className="font-sans text-[10px] font-medium tracking-[0.12em] text-[var(--text-muted)]">
          The Art of Noting
        </span>
      </span>
    );
  }

  if (variant === "footer") {
    return (
      <div className="flex items-center gap-3.5 text-left">
        <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]">
          <ArtOfNotingEmblem className="h-5 w-5" />
        </span>
        <span className="flex min-w-0 flex-col">
          <span className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <span className="font-serif text-lg font-semibold leading-tight text-[var(--text-primary)]">
              {brandTitle}
            </span>
            <span className="font-sans text-[9.5px] font-medium uppercase tracking-[0.22em] text-[var(--text-muted)]">
              The Art of Noting
            </span>
          </span>
          <span className="mt-0.5 text-[11px] text-[var(--text-muted)]">
            {pickLocaleText(locale, {
              vi: "Nghệ thuật Ghi nhận Chánh niệm · Hành thiền Theravāda",
              en: "The Art of Noting · Theravāda Vipassanā Sanctuary",
              my: "The Art of Noting · ထေရဝါဒ ဝိပဿနာ",
            })}
          </span>
        </span>
      </div>
    );
  }

  return (
    <span
      data-testid="brand-lockup"
      className="inline-flex items-center gap-3 text-left"
    >
      <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)] transition-transform duration-300 group-hover/brand:scale-105 sm:h-10 sm:w-10">
        <ArtOfNotingEmblem className="h-[19px] w-[19px] sm:h-5 sm:w-5" />
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="font-serif text-[17px] font-semibold leading-none tracking-tight text-[var(--text-primary)] transition-colors group-hover/brand:text-[var(--accent)] sm:text-[21px] whitespace-nowrap">
          {brandTitle}
        </span>
        <span className="mt-1 font-sans text-[8.5px] font-medium uppercase tracking-[0.24em] text-[var(--text-muted)] sm:text-[9px] whitespace-nowrap">
          The Art of Noting
        </span>
      </span>
    </span>
  );
}
