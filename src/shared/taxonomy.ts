import type { DiscourseRecord } from "./catalog";
import { cascadeLineageRename, cascadeSayadawRename } from "./catalog";
import type {
  ArchiveStoreData,
  LineageProfile,
  SayadawProfile,
} from "../types/archive";

export function normalizeNameKey(value: string | undefined): string {
  return (value ?? "").trim().toLowerCase();
}

export function resolveLineageById(
  lineages: LineageProfile[],
  lineageId?: string
): LineageProfile | undefined {
  if (!lineageId) return undefined;
  return lineages.find((l) => l.id === lineageId);
}

export function resolveSayadawById(
  sayadaws: SayadawProfile[],
  sayadawId?: string
): SayadawProfile | undefined {
  if (!sayadawId) return undefined;
  return sayadaws.find((s) => s.id === sayadawId);
}

export function findLineageIdByName(
  lineages: LineageProfile[],
  name?: string
): string | undefined {
  const key = normalizeNameKey(name);
  if (!key) return undefined;
  return lineages.find((l) => normalizeNameKey(l.name) === key)?.id;
}

export function findSayadawIdByName(
  sayadaws: SayadawProfile[],
  name?: string,
  lineageId?: string
): string | undefined {
  const key = normalizeNameKey(name);
  if (!key) return undefined;
  if (lineageId) {
    const exact = sayadaws.find(
      (s) => s.lineageId === lineageId && normalizeNameKey(s.name) === key
    );
    if (exact) return exact.id;
  }
  return sayadaws.find((s) => normalizeNameKey(s.name) === key)?.id;
}

export function getSayadawsForLineage(
  sayadaws: SayadawProfile[],
  lineageId?: string
): SayadawProfile[] {
  if (!lineageId || lineageId === "all") return sayadaws;
  return sayadaws.filter((s) => s.lineageId === lineageId);
}

export function resolveLineageLabel(
  lineages: LineageProfile[],
  lineageId?: string,
  fallbackName?: string
): string {
  const byId = resolveLineageById(lineages, lineageId);
  if (byId?.name) return byId.name;
  return (fallbackName ?? "").trim();
}

export function resolveSayadawLabel(
  sayadaws: SayadawProfile[],
  sayadawId?: string,
  fallbackName?: string
): string {
  const byId = resolveSayadawById(sayadaws, sayadawId);
  if (byId?.name) return byId.name;
  return (fallbackName ?? "").trim();
}

export function matchesTaxonomyFilter(params: {
  itemLineageId?: string;
  itemLineageName?: string;
  itemSayadawId?: string;
  itemSayadawName?: string;
  selectedLineageId: string;
  selectedSayadawId: string;
  lineages: LineageProfile[];
  sayadaws: SayadawProfile[];
}): boolean {
  const {
    itemLineageId,
    itemLineageName,
    itemSayadawId,
    itemSayadawName,
    selectedLineageId,
    selectedSayadawId,
    lineages,
    sayadaws,
  } = params;

  const resolvedItemSayadaw = resolveSayadawById(sayadaws, itemSayadawId);
  const effectiveItemLineageId =
    itemLineageId ||
    resolvedItemSayadaw?.lineageId ||
    findLineageIdByName(lineages, itemLineageName);
  const effectiveItemLineageName = resolveLineageLabel(
    lineages,
    effectiveItemLineageId,
    itemLineageName
  );
  const effectiveItemSayadawId =
    itemSayadawId ||
    findSayadawIdByName(sayadaws, itemSayadawName, effectiveItemLineageId);
  const effectiveItemSayadawName = resolveSayadawLabel(
    sayadaws,
    effectiveItemSayadawId,
    itemSayadawName
  );

  if (selectedLineageId && selectedLineageId !== "all") {
    const selectedLineage = resolveLineageById(lineages, selectedLineageId);
    const matchesById = effectiveItemLineageId === selectedLineageId;
    const matchesByName =
      Boolean(selectedLineage) &&
      normalizeNameKey(effectiveItemLineageName) ===
        normalizeNameKey(selectedLineage?.name);
    if (!matchesById && !matchesByName) return false;
  }

  if (selectedSayadawId && selectedSayadawId !== "all") {
    const selectedSayadaw = resolveSayadawById(sayadaws, selectedSayadawId);
    const matchesById = effectiveItemSayadawId === selectedSayadawId;
    const matchesByName =
      Boolean(selectedSayadaw) &&
      normalizeNameKey(effectiveItemSayadawName) ===
        normalizeNameKey(selectedSayadaw?.name);
    if (!matchesById && !matchesByName) return false;
  }

  return true;
}

/**
 * Cascades a Lineage or Sayadaw rename cleanly across ALL archive collections:
 * discourseMeta, practiceMeta, auto-discovered records, and ActivityEvent teacher names.
 * Any items linked by lineageId/sayadawId automatically reflect the new name via ID lookup.
 */
export function cascadeTaxonomyRenameInArchive(params: {
  archive: ArchiveStoreData;
  kind: "lineage" | "sayadaw";
  entityId: string;
  oldName: string;
  newName: string;
  allDiscourses: DiscourseRecord[];
  allPracticeGuides: DiscourseRecord[];
}): Pick<ArchiveStoreData, "discourseMeta" | "practiceMeta" | "events"> {
  const {
    archive,
    kind,
    entityId,
    oldName,
    newName,
    allDiscourses,
    allPracticeGuides,
  } = params;

  const oldLower = normalizeNameKey(oldName);
  const cleanNew = newName.trim();
  if (!oldLower || !cleanNew || oldLower === normalizeNameKey(cleanNew)) {
    return {
      discourseMeta: archive.discourseMeta,
      practiceMeta: archive.practiceMeta ?? {},
      events: archive.events,
    };
  }

  let nextDiscourseMeta =
    kind === "lineage"
      ? cascadeLineageRename(archive.discourseMeta, oldName, cleanNew)
      : cascadeSayadawRename(archive.discourseMeta, oldName, cleanNew);

  let nextPracticeMeta =
    kind === "lineage"
      ? cascadeLineageRename(archive.practiceMeta ?? {}, oldName, cleanNew)
      : cascadeSayadawRename(archive.practiceMeta ?? {}, oldName, cleanNew);

  const applyToRecords = (
    records: DiscourseRecord[],
    metaMap: ArchiveStoreData["discourseMeta"]
  ) => {
    const out = { ...metaMap };
    for (const rec of records) {
      const existingMeta = out[rec.id];
      if (kind === "lineage") {
        if (
          existingMeta?.lineageId === entityId ||
          normalizeNameKey(rec.lineage) === oldLower
        ) {
          out[rec.id] = {
            ...existingMeta,
            lineageId: entityId,
            lineage: cleanNew,
          };
        }
      } else if (
        existingMeta?.sayadawId === entityId ||
        normalizeNameKey(rec.sayadaw) === oldLower
      ) {
        out[rec.id] = {
          ...existingMeta,
          sayadawId: entityId,
          sayadaw: cleanNew,
        };
      }
    }
    return out;
  };

  nextDiscourseMeta = applyToRecords(allDiscourses, nextDiscourseMeta);
  nextPracticeMeta = applyToRecords(allPracticeGuides, nextPracticeMeta);

  const nextEvents =
    kind === "sayadaw"
      ? archive.events.map((ev) => {
          if (
            ev.sayadawId === entityId ||
            normalizeNameKey(ev.teacher) === oldLower
          ) {
            return { ...ev, sayadawId: entityId, teacher: cleanNew };
          }
          return ev;
        })
      : archive.events;

  return {
    discourseMeta: nextDiscourseMeta,
    practiceMeta: nextPracticeMeta,
    events: nextEvents,
  };
}
