import { Loader2, Square, Volume2 } from "lucide-react";
import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from "react";
import type { SiteLocale } from "../data/i18n";
import type { PaliAudioLang, PaliTerm } from "../data/paliGlossary";
import {
  playPaliPronunciation,
  stopPaliPronunciation,
} from "../utils/paliSpeech";

interface PaliPronunciationBarProps {
  term: PaliTerm;
  locale: SiteLocale;
  languages?: PaliAudioLang[];
  variant?: "cards" | "compact";
  stopPropagation?: boolean;
  align?: "left" | "center";
}

const DEFAULT_LANGUAGES: PaliAudioLang[] = ["pali", "burm", "eng", "viet"];

function getLangMeta(term: PaliTerm, lang: PaliAudioLang, locale: SiteLocale) {
  const shortLabels: Record<PaliAudioLang, Record<SiteLocale, string>> = {
    pali: { vi: "Pāli", en: "Pāli", my: "ပါဠိ" },
    burm: { vi: "Miến", en: "Burmese", my: "မြန်မာ" },
    eng: { vi: "Anh", en: "English", my: "အင်္ဂလိပ်" },
    viet: { vi: "Việt", en: "Vietnamese", my: "ဗီယက်နမ်" },
  };

  const fullLabels: Record<PaliAudioLang, Record<SiteLocale, string>> = {
    pali: { vi: "Tiếng Pāli", en: "Pāli", my: "ပါဠိဘာသာ" },
    burm: { vi: "Tiếng Miến", en: "Burmese", my: "မြန်မာဘာသာ" },
    eng: { vi: "Tiếng Anh", en: "English", my: "အင်္ဂလိပ်ဘာသာ" },
    viet: { vi: "Tiếng Việt", en: "Vietnamese", my: "ဗီယက်နမ်ဘာသာ" },
  };

  if (lang === "pali") {
    return {
      shortLabel: shortLabels.pali[locale],
      fullLabel: fullLabels.pali[locale],
      text: term.pali,
      phonetic: locale === "vi" ? term.phoneticVi : term.phoneticEn,
      textLang: "pi",
    };
  }
  if (lang === "burm") {
    return {
      shortLabel: shortLabels.burm[locale],
      fullLabel: fullLabels.burm[locale],
      text: term.burmese,
      phonetic: term.phoneticMy,
      textLang: "my",
    };
  }
  if (lang === "eng") {
    return {
      shortLabel: shortLabels.eng[locale],
      fullLabel: fullLabels.eng[locale],
      text: term.englishTerm,
      phonetic: null,
      textLang: "en",
    };
  }
  return {
    shortLabel: shortLabels.viet[locale],
    fullLabel: fullLabels.viet[locale],
    text: term.vietnameseTerm,
    phonetic: null,
    textLang: "vi",
  };
}

/**
 * Reusable 4-language pronunciation control (Pāli, Burmese, English, Vietnamese).
 * DECISION (ADR-008): Plays pre-generated static WAV files committed to GitHub
 * (`public/assets/pali/audio/<termId>_<lang>.wav`) with zero runtime AI API calls,
 * falling back to the free built-in browser Web Speech API only for clips not yet generated.
 */
export function PaliPronunciationBar({
  term,
  locale,
  languages = DEFAULT_LANGUAGES,
  variant = "cards",
  stopPropagation = false,
  align = "left",
}: PaliPronunciationBarProps) {
  const [activeLang, setActiveLang] = useState<PaliAudioLang | null>(null);
  const [phase, setPhase] = useState<"idle" | "loading" | "playing">("idle");
  const [playbackError, setPlaybackError] = useState<string | null>(null);
  const requestSeqRef = useRef(0);

  // Clear local playback state whenever the displayed term changes or component unmounts
  useEffect(() => {
    requestSeqRef.current += 1;
    setActiveLang(null);
    setPhase("idle");
    setPlaybackError(null);
    return () => {
      stopPaliPronunciation();
    };
  }, [term.id]);

  const unavailableHint =
    locale === "vi"
      ? "Trình duyệt chưa phát được âm thanh — hãy thử bấm lại hoặc kiểm tra âm lượng."
      : locale === "my"
        ? "အသံဖွင့်၍ မရသေးပါ — ထပ်မံနှိပ်ကြည့်ပါ။"
        : "Audio could not play in this browser — tap again or check device volume.";

  const handleTrigger = async (
    lang: PaliAudioLang,
    event: MouseEvent<HTMLButtonElement>
  ) => {
    if (stopPropagation) {
      event.stopPropagation();
    }

    // Tapping the currently active language stops playback
    if (activeLang === lang && phase !== "idle") {
      requestSeqRef.current += 1;
      stopPaliPronunciation();
      setActiveLang(null);
      setPhase("idle");
      setPlaybackError(null);
      return;
    }

    const seq = requestSeqRef.current + 1;
    requestSeqRef.current = seq;
    setActiveLang(lang);
    setPhase("loading");
    setPlaybackError(null);

    try {
      const outcome = await playPaliPronunciation(term, lang, {
        onPlaybackStart: () => {
          if (requestSeqRef.current === seq) {
            setPhase("playing");
          }
        },
      });
      if (requestSeqRef.current === seq && outcome === "none") {
        setPlaybackError(unavailableHint);
      }
    } finally {
      if (requestSeqRef.current === seq) {
        setActiveLang(null);
        setPhase("idle");
      }
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (stopPropagation && (event.key === "Enter" || event.key === " ")) {
      event.stopPropagation();
    }
  };

  const listenVerb =
    locale === "vi" ? "Nghe phát âm" : locale === "my" ? "အသံထွက်နားထောင်ရန်" : "Listen";

  if (variant === "compact") {
    return (
      <div className={align === "center" ? "text-center" : "text-left"}>
        <div
          className={`flex flex-wrap items-center gap-1.5 ${
            align === "center" ? "justify-center" : "justify-start"
          }`}
        >
          {languages.map((lang) => {
            const meta = getLangMeta(term, lang, locale);
            const isActive = activeLang === lang;
            const isLoading = isActive && phase === "loading";
            const isPlaying = isActive && phase === "playing";

            return (
              <button
                key={lang}
                type="button"
                onClick={(e) => void handleTrigger(lang, e)}
                onKeyDown={handleKeyDown}
                aria-pressed={isActive}
                aria-label={`${listenVerb} ${meta.fullLabel}: ${meta.text}`}
                title={`${meta.fullLabel}: ${meta.text}${
                  meta.phonetic ? ` (${meta.phonetic})` : ""
                }`}
                className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] ${
                  isActive
                    ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:border-[var(--accent-border)] hover:text-[var(--text-primary)]"
                }`}
              >
                {isLoading ? (
                  <Loader2
                    className="h-3.5 w-3.5 animate-spin shrink-0"
                    aria-hidden="true"
                  />
                ) : isPlaying ? (
                  <Square
                    className="h-3 w-3 fill-current shrink-0"
                    aria-hidden="true"
                  />
                ) : (
                  <Volume2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                )}
                <span>{meta.shortLabel}</span>
              </button>
            );
          })}
        </div>
        {playbackError && (
          <p role="alert" className="mt-2 text-[11px] text-amber-800">
            {playbackError}
          </p>
        )}
      </div>
    );
  }

  return (
    <div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {languages.map((lang) => {
          const meta = getLangMeta(term, lang, locale);
          const isActive = activeLang === lang;
          const isLoading = isActive && phase === "loading";
          const isPlaying = isActive && phase === "playing";

          return (
            <button
              key={lang}
              type="button"
              onClick={(e) => void handleTrigger(lang, e)}
              onKeyDown={handleKeyDown}
              aria-pressed={isActive}
              aria-label={`${listenVerb} ${meta.fullLabel}: ${meta.text}`}
              className={`group/audio flex w-full items-center justify-between gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] ${
                isActive
                  ? "border-[var(--accent)] bg-[var(--accent-soft)]"
                  : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:border-[var(--accent-border)]"
              }`}
            >
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                  {meta.fullLabel}
                </p>
                <p
                  lang={meta.textLang}
                  className={`mt-0.5 truncate text-sm font-medium text-[var(--text-primary)] ${
                    lang === "pali" ? "font-serif" : ""
                  }`}
                >
                  {meta.text}
                </p>
                {meta.phonetic && (
                  <p className="mt-0.5 truncate font-mono text-[11px] text-[var(--text-muted)]">
                    {meta.phonetic}
                  </p>
                )}
              </div>
              <span
                aria-hidden="true"
                className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors ${
                  isActive
                    ? "border-[var(--accent-fill)] bg-[var(--accent-fill)] text-[var(--on-accent)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] group-hover/audio:border-[var(--accent-border)] group-hover/audio:text-[var(--accent)]"
                }`}
              >
                {isLoading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : isPlaying ? (
                  <Square className="h-3 w-3 fill-current" />
                ) : (
                  <Volume2 className="h-3.5 w-3.5" />
                )}
              </span>
            </button>
          );
        })}
      </div>
      {playbackError && (
        <p role="alert" className="mt-2 text-xs text-amber-800">
          {playbackError}
        </p>
      )}
    </div>
  );
}
