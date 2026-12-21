import type { UiDictionary } from "../data/i18n";
import type { PublicSectionId } from "../types/archive";
import { HeroSection } from "./HeroSection";

interface HomeOverviewProps {
  dict: UiDictionary;
  totalDiscourses: number;
  totalAudioFiles: number;
  totalLineages: number;
  totalEvents: number;
  quickQuery: string;
  onChangeQuickQuery: (q: string) => void;
  onNavigateSection: (section: PublicSectionId) => void;
}

export function HomeOverview({
  dict,
  totalDiscourses,
  totalAudioFiles,
  totalLineages,
  totalEvents,
  quickQuery,
  onChangeQuickQuery,
  onNavigateSection,
}: HomeOverviewProps) {
  return (
    <HeroSection
      dict={dict}
      totalDiscourses={totalDiscourses}
      totalAudioFiles={totalAudioFiles}
      totalLineages={totalLineages}
      totalEvents={totalEvents}
      quickQuery={quickQuery}
      onChangeQuickQuery={onChangeQuickQuery}
      onJumpToDiscourses={() => onNavigateSection("discourses")}
      onJumpToLineage={() => onNavigateSection("lineage")}
      onJumpToPractice={() => onNavigateSection("tips")}
      onJumpToSchedule={() => onNavigateSection("utilities")}
    />
  );
}
