import { isListeningTopicId } from "../shared/topicIds";
import { buildTeacherUrlSlug } from "../shared/catalog";
import type { AvailabilityFilter, DiscourseSortOption } from "./archiveFilters";

export interface DiscourseListState {
  query: string;
  lineage: string;
  topic: string;
  availability: AvailabilityFilter;
  sort: DiscourseSortOption;
  page: number;
}

export const DEFAULT_LIST_STATE: DiscourseListState = {
  query: "",
  lineage: "all",
  topic: "all",
  availability: "all",
  sort: "recommended",
  page: 1,
};

const AVAILABILITY: AvailabilityFilter[] = ["viet", "eng", "burm", "audio"];
const SORTS: DiscourseSortOption[] = [
  "number-asc",
  "number-desc",
  "date-desc",
  "date-asc",
  "title-asc",
];

/** Reads the list filters from the address so Back, reload and shared links land on the same page. */
export function parseListSearch(search: string): DiscourseListState {
  const params = new URLSearchParams(search);
  const lang = params.get("lang") as AvailabilityFilter;
  const sort = params.get("sort") as DiscourseSortOption;
  const topic = params.get("topic");
  const page = Number(params.get("page"));
  return {
    query: params.get("q") ?? "",
    lineage: params.get("lineage")?.trim() || "all",
    topic: isListeningTopicId(topic) ? topic : "all",
    availability: AVAILABILITY.includes(lang) ? lang : "all",
    sort: SORTS.includes(sort) ? sort : DEFAULT_LIST_STATE.sort,
    page: Number.isInteger(page) && page > 1 ? page : 1,
  };
}

export function buildListSearch(state: DiscourseListState): string {
  const params = new URLSearchParams();
  if (state.query.trim()) params.set("q", state.query);
  if (state.lineage !== "all") params.set("lineage", state.lineage);
  if (state.topic !== "all") params.set("topic", state.topic);
  if (state.availability !== "all") params.set("lang", state.availability);
  if (state.sort !== DEFAULT_LIST_STATE.sort) params.set("sort", state.sort);
  if (state.page > 1) params.set("page", String(state.page));
  const search = params.toString();
  return search ? `?${search}` : "";
}

/** Canonical, shareable reader-to-catalog destination. A lineage is encoded as
 * a normal list filter; teacher pages resolve their lineage from the catalog. */
export function buildDiscourseCatalogPath(lineage: string, sayadaw?: string): string {
  const name = sayadaw?.trim();
  if (name && name !== "all") return `/teacher/${buildTeacherUrlSlug(name)}`;
  return `/discourses${buildListSearch({...DEFAULT_LIST_STATE,lineage:lineage.trim() || "all"})}`;
}
