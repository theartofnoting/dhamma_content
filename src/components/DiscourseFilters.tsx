import { ArrowUpDown, ChevronDown } from "lucide-react";
import { useMemo, type ReactNode } from "react";
import { DISCOURSES_COPY } from "../data/discoursesCopy";
import type { SiteLocale, UiDictionary } from "../data/i18n";
import type { DiscourseRecord, LanguageKey } from "../data/lectures";
import { UNKNOWN_SAYADAW_KEY } from "../shared/catalog";
import type {
  AvailabilityFilter,
  DiscourseSortOption,
} from "../utils/archiveFilters";

interface DiscourseFiltersProps {
  dict: UiDictionary;
  locale: SiteLocale;
  allDiscourses: DiscourseRecord[];
  selectedLineage: string;
  onSelectLineage: (lineage: string) => void;
  selectedSayadaw: string;
  onSelectSayadaw: (sayadaw: string) => void;
  chosenLang: LanguageKey | null;
  onChangeAvailabilityFilter: (filter: AvailabilityFilter) => void;
  sortBy: DiscourseSortOption;
  onChangeSortBy: (sort: DiscourseSortOption) => void;
}

/** Teacher, lineage, language and order, always in view under the search box. */
export function DiscourseFilters({
  dict,
  locale,
  allDiscourses,
  selectedLineage,
  onSelectLineage,
  selectedSayadaw,
  onSelectSayadaw,
  chosenLang,
  onChangeAvailabilityFilter,
  sortBy,
  onChangeSortBy,
}: DiscourseFiltersProps) {
  const copy = DISCOURSES_COPY[locale];
  const lineages = useMemo(
    () => countBy(allDiscourses, (d) => d.lineage),
    [allDiscourses]
  );
  const sayadaws = useMemo(
    () =>
      countBy(
        allDiscourses.filter(
          (d) => selectedLineage === "all" || d.lineage === selectedLineage
        ),
        (d) => d.sayadaw
      ),
    [allDiscourses, selectedLineage]
  );

  return (
    <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
      <FilterSelect
        label={dict.sayadawLabel}
        value={selectedSayadaw}
        isSet={selectedSayadaw !== "all"}
        onChange={onSelectSayadaw}
      >
        <option value="all">{dict.filterAllSayadaws}</option>
        {sayadaws.map(([name, count]) => (
          <option key={name} value={name}>
            {name === UNKNOWN_SAYADAW_KEY ? dict.unknownSayadaw : name} ({count})
          </option>
        ))}
      </FilterSelect>
      <FilterSelect
        label={dict.lineageLabel}
        value={selectedLineage}
        isSet={selectedLineage !== "all"}
        onChange={onSelectLineage}
      >
        <option value="all">{dict.filterAllLineages}</option>
        {lineages.map(([name, count]) => (
          <option key={name} value={name}>
            {name} ({count})
          </option>
        ))}
      </FilterSelect>
      <FilterSelect
        label={dict.filterAllLanguages}
        value={chosenLang ?? "all"}
        isSet={chosenLang !== null}
        onChange={(value) => onChangeAvailabilityFilter(value as AvailabilityFilter)}
      >
        <option value="all">{dict.filterAllLanguages}</option>
        <option value="viet">{dict.langViet}</option>
        <option value="eng">{dict.langEng}</option>
        <option value="burm">{dict.langBurm}</option>
      </FilterSelect>
      <FilterSelect
        label={dict.sortLabel}
        icon={ArrowUpDown}
        value={sortBy}
        isSet={sortBy !== "recommended"}
        onChange={(value) => onChangeSortBy(value as DiscourseSortOption)}
      >
        <option value="recommended">{dict.sortLabel}: {copy.sortDefault}</option>
        <option value="date-desc">{dict.sortDateDesc}</option>
        <option value="date-asc">{dict.sortDateAsc}</option>
        <option value="number-asc">{dict.sortNumberAsc}</option>
        <option value="number-desc">{dict.sortNumberDesc}</option>
        <option value="title-asc">{dict.sortTitleAsc}</option>
      </FilterSelect>
    </div>
  );
}

function countBy(
  records: DiscourseRecord[],
  keyOf: (d: DiscourseRecord) => string
): Array<[string, number]> {
  const counts = new Map<string, number>();
  for (const record of records) {
    const key = keyOf(record);
    if (key) counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return [...counts].sort((a, b) => a[0].localeCompare(b[0]));
}

function FilterSelect({
  label,
  value,
  isSet,
  onChange,
  icon: Icon,
  children,
}: {
  label: string;
  value: string;
  isSet: boolean;
  onChange: (value: string) => void;
  icon?: typeof ArrowUpDown;
  children: ReactNode;
}) {
  return (
    <div className="relative min-w-0">
      {Icon && (
        <Icon
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--accent)]"
          aria-hidden="true"
        />
      )}
      <select
        aria-label={label}
        title={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`min-h-[44px] w-full min-w-0 appearance-none truncate rounded-lg border bg-[var(--field)] pr-8 text-sm transition-colors focus:border-[var(--accent)] focus:outline-none ${
          Icon ? "pl-9" : "pl-3.5"
        } ${
          isSet
            ? "border-[var(--accent)] font-medium text-[var(--accent)]"
            : "border-[var(--band-line)] text-[var(--text-primary)] hover:border-[var(--border-strong)]"
        }`}
      >
        {children}
      </select>
      <ChevronDown
        className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
        aria-hidden="true"
      />
    </div>
  );
}
