import type { UiDictionary } from "../data/i18n";
import type { PublicSectionId } from "../types/archive";
import { HeroSection, type ContinueListeningItem } from "./HeroSection";

interface HomeOverviewProps {
  dict: UiDictionary;
  totalDiscourses: number;
  totalAudioFiles: number;
  totalLineages: number;
  totalEvents: number;
  quickQuery: string;
  onChangeQuickQuery: (q: string) => void;
  onSearchDiscourses: () => void;
  continueItem: ContinueListeningItem | null;
  onContinueListening: () => void;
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
  onSearchDiscourses,
  continueItem,
  onContinueListening,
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
      onSearchDiscourses={onSearchDiscourses}
      continueItem={continueItem}
      onContinueListening={onContinueListening}
      onJumpToLineage={() => onNavigateSection("lineage")}
      onJumpToSchedule={() => onNavigateSection("events")}
    />
  );
}
