import { useId } from "react";
import type { SiteLocale } from "../data/i18n";

function pickLocaleText(
  locale: SiteLocale,
  labels: { vi: string; en: string; my: string }
): string {
  if (locale === "en") return labels.en;
  if (locale === "my") return labels.my;
  return labels.vi;
}

/** Open halo, heaviest at the crown and tapering to fine points. */
const HALO_PATH =
  "M23.1 68.2L20.9 65.5L18.9 62.7L17.2 59.6L15.8 56.4L14.7 53.1L14 49.7L13.5 46.2L13.4 42.7L13.6 39.2L14.2 35.7L15.1 32.3L16.3 29L17.8 25.8L19.7 22.8L21.8 19.9L24.2 17.3L26.8 14.9L29.7 12.8L32.8 10.9L36 9.4L39.4 8.2L42.9 7.3L46.4 6.8L50 6.6L53.6 6.8L57.1 7.3L60.6 8.2L64 9.4L67.2 10.9L70.3 12.8L73.2 14.9L75.8 17.3L78.2 19.9L80.3 22.8L82.2 25.8L83.7 29L84.9 32.3L85.8 35.7L86.4 39.2L86.6 42.7L86.5 46.2L86 49.7L85.3 53.1L84.2 56.4L82.8 59.6L81.1 62.7L79.1 65.5L76.9 68.2L76.6 68L78.8 65.3L80.7 62.4L82.2 59.4L83.5 56.2L84.4 52.9L85.1 49.6L85.4 46.2L85.3 42.8L85 39.4L84.3 36.1L83.3 32.8L82.1 29.7L80.5 26.8L78.6 23.9L76.5 21.3L74.2 18.9L71.7 16.8L68.9 14.8L66 13.2L63 11.8L59.8 10.7L56.6 10L53.3 9.5L50 9.4L46.7 9.5L43.4 10L40.2 10.7L37 11.8L34 13.2L31.1 14.8L28.3 16.8L25.8 18.9L23.5 21.3L21.4 23.9L19.5 26.8L17.9 29.7L16.7 32.8L15.7 36.1L15 39.4L14.7 42.8L14.6 46.2L14.9 49.6L15.6 52.9L16.5 56.2L17.8 59.4L19.3 62.4L21.2 65.3L23.4 68Z";
const LEFT_SHOULDER =
  "M50 47C38 50 31.5 62 31 80C41 80 53 72 56.5 60C58 54 55 49 50 47Z";
const RIGHT_SHOULDER =
  "M50 47C62 50 68.5 62 69 80C59 80 47 72 43.5 60C42 54 45 49 50 47Z";
const LEFT_LEG =
  "M12.5 81C20 71.5 34 69.5 46 73.5C55 76.5 62 80.5 67 85C52 90.5 24 91 12.5 81Z";
const RIGHT_LEG =
  "M87.5 81C80 71.5 66 69.5 54 73.5C45 76.5 38 80.5 33 85C48 90.5 76 91 87.5 81Z";

interface ArtOfNotingEmblemProps {
  className?: string;
}

/**
 * The Art of Noting emblem: a seated meditator formed of translucent lotus
 * petals within an open halo. Colours come from the `--mark-*` theme tokens.
 */
export function ArtOfNotingEmblem({
  className = "h-10 w-10",
}: ArtOfNotingEmblemProps) {
  // Several emblems can share a page, so each needs its own gradient ids.
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const url = (name: string) => `url(#${id}-${name})`;

  return (
    <svg
      viewBox="5 2.5 90 90"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${id}-halo`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--mark-halo-edge)" />
          <stop offset="0.5" stopColor="var(--mark-halo-core)" />
          <stop offset="1" stopColor="var(--mark-halo-edge)" />
        </linearGradient>
        <linearGradient id={`${id}-left`} x1="0" y1="0" x2="1" y2="0.8">
          <stop offset="0" stopColor="var(--mark-petal-lit)" />
          <stop offset="1" stopColor="var(--mark-petal-deep)" />
        </linearGradient>
        <linearGradient id={`${id}-right`} x1="1" y1="0" x2="0" y2="0.8">
          <stop offset="0" stopColor="var(--mark-petal-lit)" />
          <stop offset="1" stopColor="var(--mark-petal-deep)" />
        </linearGradient>
        <radialGradient id={`${id}-head`} cx="0.34" cy="0.28" r="0.85">
          <stop offset="0" stopColor="var(--mark-head-lit)" />
          <stop offset="0.55" stopColor="var(--mark-head-mid)" />
          <stop offset="1" stopColor="var(--mark-head-deep)" />
        </radialGradient>
        <radialGradient id={`${id}-glow`}>
          <stop offset="0" stopColor="var(--mark-glow)" stopOpacity="0.36" />
          <stop offset="1" stopColor="var(--mark-glow)" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="50" cy="44" r="36" fill={url("glow")} />
      <path d={HALO_PATH} fill={url("halo")} />
      <g stroke="var(--mark-rim)" strokeWidth="0.9" strokeOpacity="0.85">
        <path d={LEFT_SHOULDER} fill={url("left")} fillOpacity="0.84" />
        <path d={RIGHT_SHOULDER} fill={url("right")} fillOpacity="0.84" />
        <path d={RIGHT_LEG} fill={url("right")} fillOpacity="0.9" />
        <path d={LEFT_LEG} fill={url("left")} fillOpacity="0.9" />
      </g>
      <circle cx="50" cy="35" r="8.2" fill={url("head")} />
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
        <ArtOfNotingEmblem className="h-5 w-5 shrink-0" />
        <span className="font-serif font-medium text-[var(--text-secondary)]">
          The Art of Noting
        </span>
        <span aria-hidden="true">·</span>
        <span className="font-sans text-xs text-[var(--text-muted)]">
          {brandTitle}
        </span>
      </span>
    );
  }

  if (variant === "footer") {
    return (
      <div className="flex items-center gap-3.5 text-left">
        <ArtOfNotingEmblem className="h-11 w-11 shrink-0" />
        <span className="flex min-w-0 flex-col">
          <span className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <span className="font-serif text-lg font-semibold leading-tight text-[var(--text-primary)]">
              The Art of Noting
            </span>
            <span className="font-sans text-[12px] text-[var(--text-muted)]">
              {brandTitle}
            </span>
          </span>
          <span className="mt-0.5 text-xs text-[var(--text-muted)]">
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
      className="inline-flex items-center gap-2 text-left min-[360px]:gap-3"
    >
      <ArtOfNotingEmblem className="h-10 w-10 shrink-0 sm:h-12 sm:w-12" />
      <span className="flex min-w-0 flex-col">
        <span className="font-serif text-base font-medium min-[380px]:text-xl leading-none tracking-[-0.01em] text-[var(--text-primary)] transition-colors group-hover/brand:text-[var(--accent)] sm:text-2xl whitespace-nowrap">
          The Art of Noting
        </span>
        <span className="mt-1 font-sans text-xs font-medium leading-none text-[var(--text-muted)] sm:mt-1.5 whitespace-nowrap">
          {brandTitle}
        </span>
      </span>
    </span>
  );
}
