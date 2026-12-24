import {
  ArrowRight,
  BookMarked,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Play,
  Share2,
  Users,
  Volume2,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
  type PointerEvent,
} from "react";
import lineageBodhiSkyImg from "../assets/images/lineage_bodhi_sky_1796803542077.jpg";
import lineageLotusMinimalImg from "../assets/images/lineage_lotus_minimal_1796803541643.jpg";
import lineageStupaMistImg from "../assets/images/lineage_stupa_mist_1796803545097.jpg";
import theravadaAlmsBowlImg from "../assets/images/theravada_alms_bowl_1796801786785.jpg";
import theravadaBodhiMorningImg from "../assets/images/theravada_bodhi_morning_1796801786519.jpg";
import theravadaForestWalkwayImg from "../assets/images/theravada_forest_walkway_1796801784899.jpg";
import theravadaPaliStudyImg from "../assets/images/theravada_pali_study_1796801788149.jpg";
import type { SiteLocale, UiDictionary } from "../data/i18n";
import type {
  DiscourseRecord,
  LanguageKey,
  LoadedTranscripts,
} from "../data/lectures";
import { resolvePublicUrl } from "../services/catalogClient";
import {
  buildTeacherUrlSlug,
  formatDiscourseNumberLabel,
  UNKNOWN_SAYADAW_KEY,
} from "../shared/catalog";
import { matchesTaxonomyFilter } from "../shared/taxonomy";
import {
  pickLocalizedText,
  type ActivityEvent,
  type GoogleFormTab,
  type LineageProfile,
  type SayadawProfile,
} from "../types/archive";
import { isSafeHttpUrl } from "../utils/helpers";
import {
  assignLineageCovers,
  canonicalizeLineageName,
  canonicalizeSayadawName,
  isLegacyPlaceholderImage,
  type LineageArtworkKey,
} from "../utils/lineageHelpers";
import type { ShareOutcome } from "../utils/shareDiscourse";
import { getDiscourseDisplayTitle } from "./ArchiveView";

interface LineageSectionProps {
  dict: UiDictionary;
  locale: SiteLocale;
  lineages: LineageProfile[];
  sayadaws: SayadawProfile[];
  allDiscourses: DiscourseRecord[];
  allPracticeGuides?: DiscourseRecord[];
  events?: ActivityEvent[];
  formTabs?: GoogleFormTab[];
  transcriptCache: Record<string, LoadedTranscripts>;
  activeAudioId: string | null;
  onOpenDiscourse: (d: DiscourseRecord) => void;
  onPlayAudio: (d: DiscourseRecord, lang: LanguageKey) => void;
  onFilterByLineage?: (lineageName: string) => void;
  onFilterBySayadaw: (lineageName: string, sayadawName: string) => void;
  onShareTeacherPlaylist?: (
    sayadawName: string,
    lineageName?: string
  ) => Promise<ShareOutcome>;
  onFilterPracticeBySayadaw?: (lineageName: string, sayadawName: string) => void;
  onFilterEventsByLineage?: (lineageId: string, sayadawId: string) => void;
  onFilterFormsByLineage?: (lineageId: string, sayadawId: string) => void;
}

const DAYLIGHT_LINEAGE_ARTWORK: Record<LineageArtworkKey, string> = {
  "bodhi-sky": lineageBodhiSkyImg,
  "forest-walkway": theravadaForestWalkwayImg,
  "stupa-mist": lineageStupaMistImg,
  "lotus-minimal": lineageLotusMinimalImg,
  "alms-bowl": theravadaAlmsBowlImg,
  "pali-study": theravadaPaliStudyImg,
  "bodhi-morning": theravadaBodhiMorningImg,
};

interface LineageSectionMicroCopy {
  introHint: string;
  sayadawSelectorHeading: string;
  sayadawClickHint: string;
  viewAllInLineage: string;
  traditionKicker: string;
  noSayadawYet: string;
  otherSayadawsLabel: string;
  listenNow: string;
  playingNow: string;
  featuredTalksHeading: string;
}

const LINEAGE_MICRO_COPY: Record<SiteLocale, LineageSectionMicroCopy> = {
  vi: {
    introHint:
      "Chọn một dòng thiền, rồi nhấn trực tiếp vào Thiền sư để lọc danh sách pháp thoại hoặc bấm Nghe ngay.",
    sayadawSelectorHeading: "Chọn Thiền sư để mở pháp thoại",
    sayadawClickHint: "Nhấn vào Thiền sư để lọc ngay toàn bộ bài giảng",
    viewAllInLineage: "Tất cả pháp thoại dòng thiền",
    traditionKicker: "Truyền thống hành thiền",
    noSayadawYet:
      "Hồ sơ Thiền sư và pháp thoại của dòng thiền này đang được cập nhật.",
    otherSayadawsLabel: "Các vị Thiền sư khác",
    listenNow: "Nghe ngay",
    playingNow: "Đang phát",
    featuredTalksHeading: "Nghe nhanh pháp thoại tiêu biểu",
  },
  en: {
    introHint:
      "Select a lineage, then click any Sayadaw to jump straight to their discourses or start listening immediately.",
    sayadawSelectorHeading: "Choose a Sayadaw to filter discourses",
    sayadawClickHint: "Click any Sayadaw to open their full discourse list",
    viewAllInLineage: "All discourses in lineage",
    traditionKicker: "Meditation tradition",
    noSayadawYet:
      "Sayadaw profiles and discourses for this lineage are being prepared.",
    otherSayadawsLabel: "Other Sayadaws",
    listenNow: "Listen",
    playingNow: "Playing",
    featuredTalksHeading: "Quick-listen representative discourses",
  },
  my: {
    introHint:
      "တရားအစဉ်အလာကို ရွေးချယ်ပြီး ဆရာတော်ကို နှိပ်ကာ တရားတော်များကို ချက်ချင်းဖွင့်နားထောင်ပါ။",
    sayadawSelectorHeading: "တရားတော်များကြည့်ရန် ဆရာတော်ရွေးပါ",
    sayadawClickHint: "ဆရာတော်ကို နှိပ်၍ တရားတော်အားလုံးကို ချက်ချင်းဖွင့်ပါ",
    viewAllInLineage: "တရားအစဉ်အလာအလိုက် အားလုံး",
    traditionKicker: "ဝိပဿနာ ကျင့်စဉ်အစဉ်အလာ",
    noSayadawYet:
      "ဤတရားအစဉ်အလာ၏ ဆရာတော်များနှင့် တရားတော်များကို ထည့်သွင်းနေပါသည်။",
    otherSayadawsLabel: "အခြား ဆရာတော်များ",
    listenNow: "နားထောင်ရန်",
    playingNow: "ဖွင့်နေသည်",
    featuredTalksHeading: "အမြန်နားထောင်ရန် တရားတော်များ",
  },
};

function buildFullSayadawTitle(
  sayadaw: SayadawProfile,
  unknownLabel: string,
  otherSayadawsLabel: string
): string {
  const lowerName = sayadaw.name.trim().toLowerCase();
  if (lowerName === "other" || lowerName === "others") {
    return otherSayadawsLabel;
  }
  const displayName =
    sayadaw.name === UNKNOWN_SAYADAW_KEY ? unknownLabel : sayadaw.name;
  const hon = (sayadaw.honorific || "").trim();
  if (!hon || sayadaw.name === UNKNOWN_SAYADAW_KEY) {
    return displayName;
  }
  const honWords = hon.split(/\s+/);
  const nameWords = displayName.trim().split(/\s+/);
  const lastHon = honWords[honWords.length - 1]?.toLowerCase();
  const firstName = nameWords[0]?.toLowerCase();
  if (lastHon && firstName && lastHon === firstName) {
    return `${honWords.slice(0, -1).join(" ")} ${displayName}`.trim();
  }
  if (displayName.toLowerCase().startsWith(hon.toLowerCase())) {
    return displayName;
  }
  return `${hon} ${displayName}`;
}

function buildSayadawMonogram(rawName: string): string {
  const cleaned = rawName
    .replace(/^(sayadaw|ven\.?|venerable|ashin|u|luang por)\s+/i, "")
    .trim();
  if (!cleaned) return "S";
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0] ?? ""}${words[1][0] ?? ""}`.toUpperCase();
  }
  return cleaned.slice(0, 2).toUpperCase();
}

interface EnrichedSayadawEntry {
  sayadaw: SayadawProfile & { lineageName: string };
  originalIdx: number;
  fullTitle: string;
  monogram: string;
  isOtherGroup: boolean;
  customPortraitUrl: string | null;
  matchedDiscourses: DiscourseRecord[];
  matchedPracticeGuides: DiscourseRecord[];
  matchedEvents: ActivityEvent[];
  matchedForms: GoogleFormTab[];
  audioCount: number;
}

interface EnrichedLineageGroup {
  lineage: LineageProfile;
  originalIdx: number;
  coverImage: string;
  sayadaws: EnrichedSayadawEntry[];
  allLineageDiscourses: DiscourseRecord[];
  allLineageBooks: Array<{ id: string; title: string; url: string }>;
  totalDiscourses: number;
  totalAudioCount: number;
  totalBooks: number;
  totalPracticeGuides: number;
}

export function LineageSection({
  dict,
  locale,
  lineages,
  sayadaws,
  allDiscourses,
  allPracticeGuides = [],
  events = [],
  formTabs = [],
  transcriptCache,
  activeAudioId,
  onOpenDiscourse,
  onPlayAudio,
  onFilterByLineage,
  onFilterBySayadaw,
  onShareTeacherPlaylist,
  onFilterPracticeBySayadaw,
  onFilterEventsByLineage,
  onFilterFormsByLineage,
}: LineageSectionProps) {
  const micro = LINEAGE_MICRO_COPY[locale];

  const [selectedLineageId, setSelectedLineageId] = useState<string | null>(
    null
  );
  const [shareFeedback, setShareFeedback] = useState<{
    id: string;
    outcome: "shared" | "copied";
  } | null>(null);
  const [scrollPos, setScrollPos] = useState(0);
  const [maxScroll, setMaxScroll] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const sliderRef = useRef<HTMLDivElement | null>(null);
  const sanctuaryRef = useRef<HTMLElement | null>(null);
  const shareTimerRef = useRef<number | null>(null);
  const dragStateRef = useRef({
    active: false,
    pointerId: -1,
    startX: 0,
    startScrollLeft: 0,
    didDrag: false,
  });

  const handleShareSayadaw = async (
    sayadawId: string,
    sayadawName: string,
    lineageName: string
  ) => {
    if (!onShareTeacherPlaylist) return;
    const outcome = await onShareTeacherPlaylist(sayadawName, lineageName);
    if (outcome === "failed") return;
    if (shareTimerRef.current) {
      window.clearTimeout(shareTimerRef.current);
    }
    setShareFeedback({ id: sayadawId, outcome });
    shareTimerRef.current = window.setTimeout(() => {
      setShareFeedback(null);
    }, 2200);
  };

  // Canonicalize configured lineages + any genuinely new lineages from discourses
  const mergedLineages = useMemo(() => {
    const map = new Map<string, LineageProfile>();
    for (const l of lineages) {
      map.set(l.name.toLowerCase(), l);
    }
    for (const d of allDiscourses) {
      if (!d.lineage) continue;
      const canonical = canonicalizeLineageName(d.lineage, lineages);
      const key = canonical.toLowerCase();
      if (!map.has(key)) {
        map.set(key, {
          id: `auto-${key.replace(/[^a-z0-9]+/g, "-")}`,
          name: canonical,
          description: {},
          coverImage: "",
        });
      }
    }
    return Array.from(map.values());
  }, [allDiscourses, lineages]);

  // Build hierarchical Lineage -> Sayadaws view model with distinct covers & zero duplicate folder defaults
  const { lineageGroups, totalSayadawCount } = useMemo(() => {
    const lineageByName = new Map<string, LineageProfile>();
    for (const l of mergedLineages) {
      lineageByName.set(l.name.toLowerCase(), l);
    }

    const baseSayadaws: Array<SayadawProfile & { lineageName: string }> =
      sayadaws.map((s) => {
        const lin = mergedLineages.find((l) => l.id === s.lineageId);
        return { ...s, lineageName: lin?.name || "" };
      });

    const existingSayadawKey = new Set(
      baseSayadaws.map(
        (s) => `${s.lineageName.toLowerCase()}::${s.name.toLowerCase()}`
      )
    );

    const normalizedDiscourses = allDiscourses.map((d) => {
      const canonicalLinName = canonicalizeLineageName(
        d.lineage,
        mergedLineages
      );
      const matchedLin = lineageByName.get(canonicalLinName.toLowerCase());
      const canonicalSayName = canonicalizeSayadawName(
        d.sayadaw,
        matchedLin?.id,
        sayadaws
      );
      return {
        record: d,
        canonicalLinName,
        canonicalSayName,
        matchedLin,
      };
    });

    const normalizedPractice = allPracticeGuides.map((g) => {
      const canonicalLinName = canonicalizeLineageName(
        g.lineage,
        mergedLineages
      );
      const matchedLin = lineageByName.get(canonicalLinName.toLowerCase());
      const canonicalSayName = canonicalizeSayadawName(
        g.sayadaw,
        matchedLin?.id,
        sayadaws
      );
      return {
        record: g,
        canonicalLinName,
        canonicalSayName,
      };
    });

    for (const item of normalizedDiscourses) {
      const key = `${item.canonicalLinName.toLowerCase()}::${item.canonicalSayName.toLowerCase()}`;
      if (!existingSayadawKey.has(key)) {
        existingSayadawKey.add(key);
        baseSayadaws.push({
          id: `auto-sayadaw-${key.replace(/[^a-z0-9]+/g, "-")}`,
          lineageId: item.matchedLin?.id || "auto",
          lineageName: item.canonicalLinName,
          name: item.canonicalSayName,
          honorific:
            item.canonicalSayName === UNKNOWN_SAYADAW_KEY
              ? ""
              : dict.sayadawLabel,
          monastery: item.canonicalLinName,
          bio: {},
          portraitImage: "",
          books: [],
        });
      }
    }

    const coverMap = assignLineageCovers(
      mergedLineages,
      DAYLIGHT_LINEAGE_ARTWORK,
      resolvePublicUrl
    );

    const enrichedSayadaws: EnrichedSayadawEntry[] = baseSayadaws.map(
      (sayadaw, originalIdx) => {
        const matchedDiscourses = normalizedDiscourses
          .filter(
            (item) =>
              item.canonicalSayName.toLowerCase() ===
                sayadaw.name.toLowerCase() &&
              (!sayadaw.lineageName ||
                item.canonicalLinName.toLowerCase() ===
                  sayadaw.lineageName.toLowerCase())
          )
          .map((item) => item.record);

        const matchedPracticeGuides = normalizedPractice
          .filter(
            (item) =>
              item.canonicalSayName.toLowerCase() ===
                sayadaw.name.toLowerCase() &&
              (!sayadaw.lineageName ||
                item.canonicalLinName.toLowerCase() ===
                  sayadaw.lineageName.toLowerCase())
          )
          .map((item) => item.record);

        const matchedEvents = events.filter((ev) =>
          matchesTaxonomyFilter({
            itemLineageId: ev.lineageId,
            itemSayadawId: ev.sayadawId,
            itemSayadawName: ev.teacher,
            selectedLineageId: sayadaw.lineageId || "all",
            selectedSayadawId: sayadaw.id,
            lineages,
            sayadaws,
          })
        );

        const matchedForms = formTabs.filter((ft) =>
          matchesTaxonomyFilter({
            itemLineageId: ft.lineageId,
            itemSayadawId: ft.sayadawId,
            selectedLineageId: sayadaw.lineageId || "all",
            selectedSayadawId: sayadaw.id,
            lineages,
            sayadaws,
          })
        );

        const audioCount = matchedDiscourses.reduce(
          (sum, d) =>
            sum +
            (["viet", "eng", "burm"] as LanguageKey[]).filter((l) =>
              Boolean(d.audioFiles[l])
            ).length,
          0
        );

        const rawPortrait = sayadaw.portraitImage?.trim() || "";
        const customPortraitUrl =
          rawPortrait && !isLegacyPlaceholderImage(rawPortrait)
            ? resolvePublicUrl(rawPortrait)
            : null;

        return {
          sayadaw,
          originalIdx,
          fullTitle: buildFullSayadawTitle(
            sayadaw,
            dict.unknownSayadaw,
            micro.otherSayadawsLabel
          ),
          monogram: buildSayadawMonogram(sayadaw.name),
          isOtherGroup:
            sayadaw.name.trim().toLowerCase() === "other" ||
            sayadaw.name.trim().toLowerCase() === "others",
          customPortraitUrl,
          matchedDiscourses,
          matchedPracticeGuides,
          matchedEvents,
          matchedForms,
          audioCount,
        };
      }
    );

    const groups: EnrichedLineageGroup[] = mergedLineages.map(
      (lineage, originalIdx) => {
        const linSayadaws = enrichedSayadaws
          .filter(
            (entry) =>
              entry.sayadaw.lineageId === lineage.id ||
              entry.sayadaw.lineageName.toLowerCase() ===
                lineage.name.toLowerCase()
          )
          .sort((a, b) => {
            const scoreA =
              a.matchedDiscourses.length * 10 +
              a.sayadaw.books.length * 5 +
              a.matchedPracticeGuides.length * 3;
            const scoreB =
              b.matchedDiscourses.length * 10 +
              b.sayadaw.books.length * 5 +
              b.matchedPracticeGuides.length * 3;
            if (scoreA !== scoreB) return scoreB - scoreA;
            return a.originalIdx - b.originalIdx;
          });

        const allLineageDiscourses = linSayadaws.flatMap(
          (s) => s.matchedDiscourses
        );
        const allLineageBooks = linSayadaws.flatMap((s) => s.sayadaw.books);

        const totalDiscourses = allLineageDiscourses.length;
        const totalAudioCount = linSayadaws.reduce(
          (sum, e) => sum + e.audioCount,
          0
        );
        const totalBooks = allLineageBooks.length;
        const totalPracticeGuides = linSayadaws.reduce(
          (sum, e) => sum + e.matchedPracticeGuides.length,
          0
        );

        return {
          lineage,
          originalIdx,
          coverImage:
            coverMap.get(lineage.id) ?? DAYLIGHT_LINEAGE_ARTWORK["bodhi-sky"],
          sayadaws: linSayadaws,
          allLineageDiscourses,
          allLineageBooks,
          totalDiscourses,
          totalAudioCount,
          totalBooks,
          totalPracticeGuides,
        };
      }
    );

    groups.sort((a, b) => {
      const scoreA =
        a.totalDiscourses * 10 +
        a.totalBooks * 5 +
        a.totalPracticeGuides * 3 +
        a.sayadaws.length;
      const scoreB =
        b.totalDiscourses * 10 +
        b.totalBooks * 5 +
        b.totalPracticeGuides * 3 +
        b.sayadaws.length;
      if (scoreA !== scoreB) return scoreB - scoreA;
      return a.originalIdx - b.originalIdx;
    });

    return {
      lineageGroups: groups,
      totalSayadawCount: enrichedSayadaws.length,
    };
  }, [
    allDiscourses,
    allPracticeGuides,
    dict.sayadawLabel,
    dict.unknownSayadaw,
    events,
    formTabs,
    lineages,
    mergedLineages,
    micro.otherSayadawsLabel,
    sayadaws,
  ]);

  const activeLineageGroup = useMemo(() => {
    if (lineageGroups.length === 0) return null;
    if (selectedLineageId) {
      const found = lineageGroups.find(
        (g) => g.lineage.id === selectedLineageId
      );
      if (found) return found;
    }
    return lineageGroups[0];
  }, [lineageGroups, selectedLineageId]);

  const handleSelectLineage = (
    lineageId: string,
    shouldScrollOnRepeat: boolean
  ) => {
    const isAlreadyActive = activeLineageGroup?.lineage.id === lineageId;
    setSelectedLineageId(lineageId);
    if ((isAlreadyActive && shouldScrollOnRepeat) || window.innerWidth < 768) {
      window.requestAnimationFrame(() => {
        sanctuaryRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      });
    }
  };

  const syncScrollMetrics = useCallback(() => {
    const el = sliderRef.current;
    if (!el) return;
    const max = Math.max(0, Math.round(el.scrollWidth - el.clientWidth));
    setMaxScroll(max);
    setScrollPos(Math.min(max, Math.round(el.scrollLeft)));
  }, []);

  useEffect(() => {
    syncScrollMetrics();
    const timer = window.setTimeout(syncScrollMetrics, 120);
    window.addEventListener("resize", syncScrollMetrics);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("resize", syncScrollMetrics);
    };
  }, [syncScrollMetrics, lineageGroups.length]);

  const scrollSliderBy = (direction: -1 | 1) => {
    const el = sliderRef.current;
    if (!el) return;
    const step = Math.max(250, Math.round(el.clientWidth * 0.65));
    el.scrollBy({ left: direction * step, behavior: "smooth" });
  };

  const handleRangeChange = (nextLeft: number) => {
    const el = sliderRef.current;
    if (!el) return;
    el.scrollLeft = nextLeft;
    setScrollPos(nextLeft);
  };

  const handleTrackPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    const el = sliderRef.current;
    if (!el) return;
    dragStateRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startScrollLeft: el.scrollLeft,
      didDrag: false,
    };
  };

  const handleTrackPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    const el = sliderRef.current;
    if (!drag.active || !el) return;
    const dx = e.clientX - drag.startX;
    if (!drag.didDrag && Math.abs(dx) > 6) {
      drag.didDrag = true;
      setIsDragging(true);
      try {
        el.setPointerCapture(drag.pointerId);
      } catch {
        // Ignore capture failure in non-supporting environments
      }
    }
    if (drag.didDrag) {
      el.scrollLeft = drag.startScrollLeft - dx;
      syncScrollMetrics();
    }
  };

  const handleTrackPointerEnd = () => {
    const drag = dragStateRef.current;
    if (!drag.active) return;
    const el = sliderRef.current;
    if (el && drag.didDrag) {
      try {
        el.releasePointerCapture(drag.pointerId);
      } catch {
        // Ignore release errors
      }
    }
    drag.active = false;
    setIsDragging(false);
    window.setTimeout(() => {
      dragStateRef.current.didDrag = false;
    }, 0);
  };

  const preferredLangOrder: LanguageKey[] =
    locale === "vi"
      ? ["viet", "eng", "burm"]
      : locale === "my"
        ? ["burm", "eng", "viet"]
        : ["eng", "viet", "burm"];

  const findFirstPlayable = (
    discourses: DiscourseRecord[]
  ): { discourse: DiscourseRecord; lang: LanguageKey } | null => {
    for (const d of discourses) {
      const lang = preferredLangOrder.find((l) => Boolean(d.audioFiles[l]));
      if (lang) return { discourse: d, lang };
    }
    return null;
  };

  const handleTeacherLinkClick = (
    event: MouseEvent<HTMLAnchorElement>,
    lineageName: string,
    sayadawName: string
  ) => {
    if (
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      event.button !== 0
    ) {
      return;
    }
    event.preventDefault();
    onFilterBySayadaw(lineageName, sayadawName);
  };

  const formatLineageCardSummary = (group: EnrichedLineageGroup) => {
    const parts: string[] = [];
    if (group.totalDiscourses > 0) {
      parts.push(`${group.totalDiscourses} ${dict.discoursesUnit}`);
    }
    if (group.totalAudioCount > 0) {
      parts.push(`${group.totalAudioCount} ${dict.audioReadyUnit}`);
    }
    if (group.totalBooks > 0) {
      parts.push(`${group.totalBooks} ${dict.booksLabel.toLowerCase()}`);
    }
    return parts.length > 0 ? parts.join(" · ") : dict.lineageComingSoon;
  };

  const formatSayadawMeta = (entry: EnrichedSayadawEntry) => {
    const parts: string[] = [];
    if (entry.matchedDiscourses.length > 0) {
      parts.push(`${entry.matchedDiscourses.length} ${dict.discoursesUnit}`);
    }
    if (entry.audioCount > 0) {
      parts.push(`${entry.audioCount} ${dict.audioReadyUnit}`);
    }
    if (entry.sayadaw.books.length > 0) {
      parts.push(
        `${entry.sayadaw.books.length} ${dict.booksLabel.toLowerCase()}`
      );
    }
    return parts.length > 0 ? parts.join(" · ") : dict.lineageComingSoon;
  };

  const canScrollLeft = scrollPos > 6;
  const canScrollRight = maxScroll - scrollPos > 6;

  return (
    <section
      id="lineage-section"
      className="border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)] py-8 sm:py-11"
    >
      <div className="mx-auto max-w-[1240px] px-4 sm:px-8">
        {/* Clean Editorial Header */}
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h1 className="font-serif text-3xl font-medium text-[var(--text-primary)] sm:text-[36px]">
            {dict.navLineage}
          </h1>
          <span className="text-sm tabular-nums text-[var(--text-muted)]">
            {lineageGroups.length} {dict.lineagesUnit} · {totalSayadawCount}{" "}
            {dict.sayadawLabel}
          </span>
        </div>
        <p className="mt-1 max-w-3xl text-sm text-[var(--text-secondary)]">
          {micro.introHint}
        </p>

        {/* Layer 1: Horizontal Slanted Editorial Lineage Gallery */}
        <div className="relative mt-1">
          <div
            ref={sliderRef}
            onScroll={syncScrollMetrics}
            onPointerDown={handleTrackPointerDown}
            onPointerMove={handleTrackPointerMove}
            onPointerUp={handleTrackPointerEnd}
            onPointerCancel={handleTrackPointerEnd}
            className={`flex gap-5 overflow-x-auto px-1 py-6 no-scrollbar select-none ${
              isDragging
                ? "cursor-grabbing"
                : "cursor-grab snap-x snap-mandatory scroll-smooth"
            }`}
          >
            {lineageGroups.map((group) => {
              const isSelected =
                activeLineageGroup?.lineage.id === group.lineage.id;
              const summaryLine = formatLineageCardSummary(group);
              const hasContent =
                group.totalDiscourses > 0 || group.totalBooks > 0;
              const teacherCountLine =
                group.sayadaws.length > 0
                  ? `${group.sayadaws.length} ${dict.sayadawLabel}`
                  : micro.traditionKicker;

              return (
                <button
                  key={group.lineage.id}
                  type="button"
                  onClick={() => {
                    if (dragStateRef.current.didDrag) return;
                    handleSelectLineage(group.lineage.id, true);
                  }}
                  aria-pressed={isSelected}
                  className="group relative w-[216px] shrink-0 snap-start text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent)] sm:w-[232px] lg:w-[240px]"
                >
                  <div
                    className={`relative h-[268px] w-full origin-center skew-y-[5deg] overflow-hidden rounded-[22px] bg-[var(--bg-surface)] transition-all duration-300 ease-out sm:h-[288px] ${
                      isSelected
                        ? "-translate-y-2 ring-2 ring-[var(--accent)] ring-offset-4 ring-offset-[var(--bg-canvas)] shadow-[0_22px_38px_-18px_rgba(20,34,29,0.34)]"
                        : "shadow-[0_12px_26px_-16px_rgba(20,34,29,0.22)] group-hover:-translate-y-1 group-hover:shadow-[0_18px_32px_-16px_rgba(20,34,29,0.28)]"
                    }`}
                  >
                    <img
                      src={group.coverImage}
                      alt={group.lineage.name}
                      draggable={false}
                      referrerPolicy="no-referrer"
                      className="h-full w-full -skew-y-[5deg] scale-[1.18] object-cover transition-transform duration-500 ease-out group-hover:scale-[1.22]"
                    />

                    {/* Deep editorial bottom scrim for WCAG AA contrast */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0d1d18]/92 via-[#0d1d18]/40 to-transparent"
                    />

                    {/* Upright Counter-Skewed Lineage Typography */}
                    <div className="absolute inset-x-0 bottom-0 -skew-y-[5deg] px-5 pb-7 pt-10">
                      <p className="line-clamp-1 text-[11px] font-medium tracking-wide text-white/80 tabular-nums">
                        {teacherCountLine}
                      </p>
                      <h2 className="mt-1 line-clamp-2 font-serif text-[20px] font-medium leading-[1.25] text-white">
                        {group.lineage.name}
                      </h2>
                      <p
                        className={`mt-2 flex items-center justify-between gap-2 text-xs tabular-nums ${
                          hasContent ? "text-white/90" : "text-white/65"
                        }`}
                      >
                        <span className="truncate">{summaryLine}</span>
                        {isSelected ? (
                          <Check
                            className="h-3.5 w-3.5 shrink-0 text-white"
                            aria-hidden="true"
                          />
                        ) : (
                          <ArrowRight
                            className="h-3.5 w-3.5 shrink-0 text-white/75 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-white"
                            aria-hidden="true"
                          />
                        )}
                      </p>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Tactile Draggable Slider Bar + Prev/Next Buttons */}
          {maxScroll > 0 && (
            <div className="mt-1 flex items-center gap-3 pb-4 sm:gap-4">
              <button
                type="button"
                onClick={() => scrollSliderBy(-1)}
                disabled={!canScrollLeft}
                aria-label={dict.sliderPrev}
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-[var(--text-primary)] shadow-sm transition-colors hover:border-[var(--accent)] hover:bg-[var(--accent)] hover:text-white disabled:cursor-not-allowed disabled:opacity-35"
              >
                <ChevronLeft className="h-5 w-5" aria-hidden="true" />
              </button>

              <input
                type="range"
                min={0}
                max={maxScroll}
                value={scrollPos}
                onChange={(e) => handleRangeChange(Number(e.target.value))}
                aria-label={dict.navLineage}
                className="lineage-slider h-6 flex-1"
              />

              <button
                type="button"
                onClick={() => scrollSliderBy(1)}
                disabled={!canScrollRight}
                aria-label={dict.sliderNext}
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-[var(--text-primary)] shadow-sm transition-colors hover:border-[var(--accent)] hover:bg-[var(--accent)] hover:text-white disabled:cursor-not-allowed disabled:opacity-35"
              >
                <ChevronRight className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>

        {/* Layer 2: Unified Curated Lineage Sanctuary — 1-Click Sayadaw Filter + Instant Play */}
        {activeLineageGroup && (
          <article
            ref={sanctuaryRef}
            className="mt-2 scroll-mt-24 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/55 p-4 sm:p-8"
          >
            {/* Zone A: Selected Lineage Overview */}
            <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
              <div className="max-w-2xl">
                <p className="text-xs font-medium text-[var(--text-muted)] tabular-nums">
                  {dict.lineageLabel}
                  {activeLineageGroup.sayadaws.length > 0 && (
                    <>
                      {" "}
                      · {activeLineageGroup.sayadaws.length} {dict.sayadawLabel}
                    </>
                  )}
                  {activeLineageGroup.totalDiscourses > 0 && (
                    <>
                      {" "}
                      · {activeLineageGroup.totalDiscourses}{" "}
                      {dict.discoursesUnit}
                    </>
                  )}
                </p>

                <h2 className="mt-1 font-serif text-2xl font-medium text-[var(--text-primary)] sm:text-[28px]">
                  {activeLineageGroup.lineage.name}
                </h2>

                {(() => {
                  const lineageDesc = pickLocalizedText(
                    activeLineageGroup.lineage.description,
                    locale
                  );
                  if (!lineageDesc) return null;
                  return (
                    <p className="mt-2 text-[14.5px] leading-[1.7] text-[var(--text-secondary)]">
                      {lineageDesc}
                    </p>
                  );
                })()}
              </div>

              {activeLineageGroup.totalDiscourses > 0 && onFilterByLineage && (
                <button
                  type="button"
                  onClick={() =>
                    onFilterByLineage(activeLineageGroup.lineage.name)
                  }
                  className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 self-start rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--accent-border)] hover:text-[var(--accent)] whitespace-nowrap"
                >
                  <span>
                    {micro.viewAllInLineage} (
                    {activeLineageGroup.totalDiscourses})
                  </span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            {/* Zone B: Direct 1-Click Sayadaw Action Cards (Click Sayadaw -> Opens Discourses Immediately, or Click Play -> Starts Audio Now) */}
            {activeLineageGroup.sayadaws.length > 0 ? (
              <div className="mt-6 border-t border-[var(--border-subtle)] pt-5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="text-xs font-semibold text-[var(--text-secondary)]">
                    {micro.sayadawSelectorHeading}
                  </h3>
                  <span className="text-xs text-[var(--text-muted)]">
                    {micro.sayadawClickHint}
                  </span>
                </div>

                <div className="mt-3.5 grid grid-cols-1 gap-3 md:grid-cols-2">
                  {activeLineageGroup.sayadaws.map((entry) => {
                    const teacherHref = resolvePublicUrl(
                      `/teacher/${buildTeacherUrlSlug(entry.sayadaw.name)}`
                    );
                    const hasDiscourses = entry.matchedDiscourses.length > 0;
                    const firstPlayable = findFirstPlayable(
                      entry.matchedDiscourses
                    );
                    const isPlayingThisTeacher = Boolean(
                      firstPlayable &&
                        entry.matchedDiscourses.some((d) =>
                          (["viet", "eng", "burm"] as LanguageKey[]).some(
                            (l) => activeAudioId === `${d.id}:${l}`
                          )
                        )
                    );
                    const bioText = pickLocalizedText(entry.sayadaw.bio, locale);
                    const hasSecondaryLinks =
                      entry.matchedPracticeGuides.length > 0 ||
                      entry.matchedEvents.length > 0 ||
                      entry.matchedForms.length > 0;

                    const avatarSlot = entry.customPortraitUrl ? (
                      <img
                        src={entry.customPortraitUrl}
                        alt={entry.fullTitle}
                        referrerPolicy="no-referrer"
                        className="h-12 w-12 shrink-0 rounded-xl object-cover border border-[var(--border-subtle)]"
                      />
                    ) : (
                      <div
                        aria-hidden="true"
                        className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[var(--accent-border)]/45 bg-[var(--accent-soft)] font-serif text-[15px] font-semibold tracking-wide text-[var(--accent)]"
                      >
                        {entry.isOtherGroup ? (
                          <Users className="h-5 w-5" aria-hidden="true" />
                        ) : (
                          entry.monogram
                        )}
                      </div>
                    );

                    return (
                      <div
                        key={entry.sayadaw.id}
                        className="group relative flex flex-col justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 transition-all duration-200 hover:border-[var(--accent)]/55 hover:shadow-[0_12px_28px_-18px_rgba(27,100,82,0.34)]"
                      >
                        <div className="flex items-start gap-3.5">
                          {avatarSlot}

                          <div className="min-w-0 flex-1">
                            {hasDiscourses ? (
                              <a
                                href={teacherHref}
                                onClick={(e) =>
                                  handleTeacherLinkClick(
                                    e,
                                    entry.sayadaw.lineageName,
                                    entry.sayadaw.name
                                  )
                                }
                                className="block focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="truncate font-serif text-[17px] font-medium text-[var(--text-primary)] transition-colors group-hover:text-[var(--accent)]">
                                    {entry.fullTitle}
                                  </span>
                                  <ArrowRight
                                    className="h-4 w-4 shrink-0 text-[var(--text-muted)] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-[var(--accent)]"
                                    aria-hidden="true"
                                  />
                                </div>
                                <p className="mt-0.5 text-xs tabular-nums text-[var(--text-muted)]">
                                  {formatSayadawMeta(entry)}
                                  {entry.sayadaw.monastery &&
                                    entry.sayadaw.monastery !==
                                      activeLineageGroup.lineage.name && (
                                      <> · {entry.sayadaw.monastery}</>
                                    )}
                                </p>
                                {bioText && (
                                  <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                                    {bioText}
                                  </p>
                                )}
                              </a>
                            ) : (
                              <div>
                                <p className="truncate font-serif text-[17px] font-medium text-[var(--text-primary)]">
                                  {entry.fullTitle}
                                </p>
                                <p className="mt-0.5 text-xs tabular-nums text-[var(--text-muted)]">
                                  {formatSayadawMeta(entry)}
                                  {entry.sayadaw.monastery &&
                                    entry.sayadaw.monastery !==
                                      activeLineageGroup.lineage.name && (
                                      <> · {entry.sayadaw.monastery}</>
                                    )}
                                </p>
                                {bioText && (
                                  <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                                    {bioText}
                                  </p>
                                )}
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Direct 1-Click Meditator Actions */}
                        {(hasDiscourses || hasSecondaryLinks) && (
                          <div className="mt-3.5 flex flex-wrap items-center gap-1.5 border-t border-[var(--border-subtle)]/70 pt-3 sm:gap-2">
                            {firstPlayable && (
                              <button
                                type="button"
                                onClick={() =>
                                  onPlayAudio(
                                    firstPlayable.discourse,
                                    firstPlayable.lang
                                  )
                                }
                                className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap sm:px-3.5 ${
                                  isPlayingThisTeacher
                                    ? "bg-[var(--accent-hover)] text-white"
                                    : "bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)]"
                                }`}
                              >
                                {isPlayingThisTeacher ? (
                                  <Volume2
                                    className="h-3.5 w-3.5"
                                    aria-hidden="true"
                                  />
                                ) : (
                                  <Play
                                    className="h-3.5 w-3.5"
                                    aria-hidden="true"
                                  />
                                )}
                                <span>
                                  {isPlayingThisTeacher
                                    ? micro.playingNow
                                    : micro.listenNow}
                                </span>
                              </button>
                            )}

                            {hasDiscourses && (
                              <a
                                href={teacherHref}
                                onClick={(e) =>
                                  handleTeacherLinkClick(
                                    e,
                                    entry.sayadaw.lineageName,
                                    entry.sayadaw.name
                                  )
                                }
                                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]/55 px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--accent-border)] hover:bg-[var(--bg-canvas)] hover:text-[var(--accent)] whitespace-nowrap sm:gap-1.5 sm:px-3"
                              >
                                <span>
                                  {dict.navDiscourses} (
                                  {entry.matchedDiscourses.length})
                                </span>
                                <ArrowRight
                                  className="h-3 w-3"
                                  aria-hidden="true"
                                />
                              </a>
                            )}

                            {entry.matchedPracticeGuides.length > 0 &&
                              onFilterPracticeBySayadaw && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onFilterPracticeBySayadaw(
                                      entry.sayadaw.lineageName,
                                      entry.sayadaw.name
                                    )
                                  }
                                  className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--accent-border)] hover:text-[var(--accent)] whitespace-nowrap"
                                >
                                  <span>
                                    {dict.viewPracticeBySayadaw} (
                                    {entry.matchedPracticeGuides.length})
                                  </span>
                                </button>
                              )}

                            {entry.matchedEvents.length > 0 &&
                              onFilterEventsByLineage && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onFilterEventsByLineage(
                                      entry.sayadaw.lineageId,
                                      entry.sayadaw.id
                                    )
                                  }
                                  className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--accent-border)] hover:text-[var(--accent)] whitespace-nowrap"
                                >
                                  <span>
                                    {dict.viewEventsByLineage} (
                                    {entry.matchedEvents.length})
                                  </span>
                                </button>
                              )}

                            {entry.matchedForms.length > 0 &&
                              onFilterFormsByLineage && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onFilterFormsByLineage(
                                      entry.sayadaw.lineageId,
                                      entry.sayadaw.id
                                    )
                                  }
                                  className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--accent-border)] hover:text-[var(--accent)] whitespace-nowrap"
                                >
                                  <span>
                                    {dict.viewFormsByLineage} (
                                    {entry.matchedForms.length})
                                  </span>
                                </button>
                              )}

                            {hasDiscourses && onShareTeacherPlaylist && (
                              <button
                                type="button"
                                onClick={() =>
                                  void handleShareSayadaw(
                                    entry.sayadaw.id,
                                    entry.sayadaw.name,
                                    entry.sayadaw.lineageName
                                  )
                                }
                                aria-label={`${dict.shareButton}: ${entry.fullTitle}`}
                                title={dict.shareButton}
                                className="ml-auto inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-muted)] transition-colors hover:border-[var(--accent-border)] hover:text-[var(--accent)]"
                              >
                                {shareFeedback?.id === entry.sayadaw.id ? (
                                  <Check
                                    className="h-3.5 w-3.5 text-[var(--accent)]"
                                    aria-hidden="true"
                                  />
                                ) : (
                                  <Share2
                                    className="h-3.5 w-3.5"
                                    aria-hidden="true"
                                  />
                                )}
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <p className="mt-6 border-t border-[var(--border-subtle)] pt-5 text-sm text-[var(--text-muted)]">
                {micro.noSayadawYet}
              </p>
            )}

            {/* Zone C: Quick-Listen Representative Discourses (1-Click Play or Read right from the Lineage page) */}
            {(activeLineageGroup.allLineageDiscourses.length > 0 ||
              activeLineageGroup.allLineageBooks.length > 0) && (
              <div
                className={`mt-6 grid grid-cols-1 gap-6 border-t border-[var(--border-subtle)] pt-6 ${
                  activeLineageGroup.allLineageDiscourses.length > 0 &&
                  activeLineageGroup.allLineageBooks.length > 0
                    ? "lg:grid-cols-12"
                    : ""
                }`}
              >
                {activeLineageGroup.allLineageDiscourses.length > 0 && (
                  <div
                    className={
                      activeLineageGroup.allLineageBooks.length > 0
                        ? "lg:col-span-8"
                        : ""
                    }
                  >
                    <h4 className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)]">
                      <BookOpen
                        className="h-3.5 w-3.5 text-[var(--accent)]"
                        aria-hidden="true"
                      />
                      <span>{micro.featuredTalksHeading}</span>
                    </h4>

                    <ul className="mt-3 divide-y divide-[var(--border-subtle)]/80">
                      {activeLineageGroup.allLineageDiscourses
                        .slice(0, 4)
                        .map((d) => {
                          const { primary } = getDiscourseDisplayTitle(
                            d,
                            transcriptCache[d.id],
                            locale
                          );
                          const bestAudioLang = preferredLangOrder.find((l) =>
                            Boolean(d.audioFiles[l])
                          );
                          const isPlayingThis = bestAudioLang
                            ? activeAudioId === `${d.id}:${bestAudioLang}`
                            : false;

                          return (
                            <li
                              key={d.id}
                              className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                            >
                              <button
                                type="button"
                                onClick={() => onOpenDiscourse(d)}
                                className="flex min-w-0 flex-1 items-baseline gap-3 text-left transition-colors hover:text-[var(--accent)]"
                              >
                                <span className="font-mono text-[11px] tabular-nums text-[var(--text-muted)] shrink-0">
                                  {formatDiscourseNumberLabel(d.number) || "—"}
                                </span>
                                <span className="min-w-0 flex-1">
                                  <span className="line-clamp-1 font-serif text-[15px] text-[var(--text-primary)] hover:text-[var(--accent)]">
                                    {primary}
                                  </span>
                                </span>
                                {activeLineageGroup.sayadaws.length > 1 &&
                                  d.sayadaw &&
                                  d.sayadaw !== UNKNOWN_SAYADAW_KEY && (
                                    <span className="hidden shrink-0 text-xs text-[var(--text-muted)] sm:inline">
                                      {d.sayadaw}
                                    </span>
                                  )}
                              </button>

                              {bestAudioLang && (
                                <button
                                  type="button"
                                  onClick={() => onPlayAudio(d, bestAudioLang)}
                                  aria-label={`${dict.ctaListen}: ${primary}`}
                                  className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-medium transition-colors ${
                                    isPlayingThis
                                      ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                                      : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:border-[var(--accent)] hover:text-[var(--accent)]"
                                  }`}
                                >
                                  {isPlayingThis ? (
                                    <Volume2
                                      className="h-3 w-3"
                                      aria-hidden="true"
                                    />
                                  ) : (
                                    <Play
                                      className="h-3 w-3 text-[var(--accent)]"
                                      aria-hidden="true"
                                    />
                                  )}
                                  <span>
                                    {bestAudioLang === "burm"
                                      ? "MY"
                                      : bestAudioLang === "eng"
                                        ? "EN"
                                        : "VI"}
                                  </span>
                                </button>
                              )}
                            </li>
                          );
                        })}
                    </ul>
                  </div>
                )}

                {activeLineageGroup.allLineageBooks.length > 0 && (
                  <div
                    className={
                      activeLineageGroup.allLineageDiscourses.length > 0
                        ? "lg:col-span-4"
                        : ""
                    }
                  >
                    <h4 className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)]">
                      <BookMarked
                        className="h-3.5 w-3.5 text-[var(--accent)]"
                        aria-hidden="true"
                      />
                      <span>{dict.booksLabel}</span>
                    </h4>
                    <ul className="mt-3 space-y-2">
                      {activeLineageGroup.allLineageBooks.map((book) => (
                        <li key={book.id}>
                          {isSafeHttpUrl(book.url) ? (
                            <a
                              href={book.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--accent)] hover:underline"
                            >
                              <span>{book.title}</span>
                              <ExternalLink
                                className="h-3.5 w-3.5 shrink-0"
                                aria-hidden="true"
                              />
                            </a>
                          ) : (
                            <span className="text-sm text-[var(--text-primary)]">
                              {book.title}
                            </span>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </article>
        )}
      </div>
    </section>
  );
}
