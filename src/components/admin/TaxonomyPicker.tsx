import { useMemo } from "react";
import {
  findLineageIdByName,
  findSayadawIdByName,
  getSayadawsForLineage,
  resolveLineageById,
  resolveSayadawById,
} from "../../shared/taxonomy";
import type { LineageProfile, SayadawProfile } from "../../types/archive";

interface TaxonomyPickerProps {
  idPrefix: string;
  lineages: LineageProfile[];
  sayadaws: SayadawProfile[];
  lineageId: string;
  sayadawId: string;
  /** Optional legacy/custom string fallback (used by Discourses & Practice Guides) */
  legacyLineageName?: string;
  legacySayadawName?: string;
  allowGeneralLineage?: boolean;
  lineageRequired?: boolean;
  onChange: (next: {
    lineageId: string;
    lineageName: string;
    sayadawId: string;
    sayadawName: string;
  }) => void;
}

/**
 * Unified linked Lineage -> Sayadaw dropdown selector backed by the master
 * archive.lineages and archive.sayadaws catalog. Used across every Admin tab.
 */
export function TaxonomyPicker({
  idPrefix,
  lineages,
  sayadaws,
  lineageId,
  sayadawId,
  legacyLineageName = "",
  legacySayadawName = "",
  allowGeneralLineage = true,
  lineageRequired = false,
  onChange,
}: TaxonomyPickerProps) {
  const effectiveLineageId = useMemo(() => {
    if (lineageId && resolveLineageById(lineages, lineageId)) return lineageId;
    return findLineageIdByName(lineages, legacyLineageName) || "";
  }, [legacyLineageName, lineageId, lineages]);

  const effectiveSayadawId = useMemo(() => {
    if (sayadawId && resolveSayadawById(sayadaws, sayadawId)) return sayadawId;
    return (
      findSayadawIdByName(sayadaws, legacySayadawName, effectiveLineageId) || ""
    );
  }, [effectiveLineageId, legacySayadawName, sayadawId, sayadaws]);

  const filteredSayadaws = useMemo(
    () => getSayadawsForLineage(sayadaws, effectiveLineageId || "all"),
    [effectiveLineageId, sayadaws]
  );

  const hasUnmatchedLegacyLineage =
    Boolean(legacyLineageName.trim()) && !effectiveLineageId;
  const hasUnmatchedLegacySayadaw =
    Boolean(legacySayadawName.trim()) && !effectiveSayadawId;

  const handleLineageChange = (nextVal: string) => {
    if (!nextVal) {
      onChange({
        lineageId: "",
        lineageName: "",
        sayadawId: "",
        sayadawName: "",
      });
      return;
    }
    if (nextVal.startsWith("__legacy__:")) {
      const rawName = nextVal.slice("__legacy__:".length);
      onChange({
        lineageId: "",
        lineageName: rawName,
        sayadawId: effectiveSayadawId,
        sayadawName:
          resolveSayadawById(sayadaws, effectiveSayadawId)?.name ||
          legacySayadawName,
      });
      return;
    }

    const chosenLineage = resolveLineageById(lineages, nextVal);
    const currentSayadaw = resolveSayadawById(sayadaws, effectiveSayadawId);
    const keepSayadaw =
      currentSayadaw && currentSayadaw.lineageId === nextVal
        ? currentSayadaw
        : undefined;

    onChange({
      lineageId: nextVal,
      lineageName: chosenLineage?.name || "",
      sayadawId: keepSayadaw?.id || "",
      sayadawName: keepSayadaw?.name || "",
    });
  };

  const handleSayadawChange = (nextVal: string) => {
    if (!nextVal) {
      const curLin = resolveLineageById(lineages, effectiveLineageId);
      onChange({
        lineageId: effectiveLineageId,
        lineageName: curLin?.name || legacyLineageName,
        sayadawId: "",
        sayadawName: "",
      });
      return;
    }
    if (nextVal.startsWith("__legacy__:")) {
      const rawName = nextVal.slice("__legacy__:".length);
      const curLin = resolveLineageById(lineages, effectiveLineageId);
      onChange({
        lineageId: effectiveLineageId,
        lineageName: curLin?.name || legacyLineageName,
        sayadawId: "",
        sayadawName: rawName,
      });
      return;
    }

    const chosenSayadaw = resolveSayadawById(sayadaws, nextVal);
    const autoLineageId = chosenSayadaw?.lineageId || effectiveLineageId;
    const autoLineage = resolveLineageById(lineages, autoLineageId);

    onChange({
      lineageId: autoLineageId,
      lineageName: autoLineage?.name || legacyLineageName,
      sayadawId: nextVal,
      sayadawName: chosenSayadaw?.name || "",
    });
  };

  return (
    <>
      <div>
        <label
          htmlFor={`${idPrefix}-lineage`}
          className="block text-xs font-medium text-[var(--text-secondary)]"
        >
          Lineage {lineageRequired ? "*" : "(Shared Catalog)"}
        </label>
        <select
          id={`${idPrefix}-lineage`}
          value={
            effectiveLineageId ||
            (hasUnmatchedLegacyLineage ? `__legacy__:${legacyLineageName}` : "")
          }
          onChange={(e) => handleLineageChange(e.target.value)}
          className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
        >
          {allowGeneralLineage ? (
            <option value="">General / All Lineages</option>
          ) : (
            <option value="">Select Lineage...</option>
          )}
          {hasUnmatchedLegacyLineage && (
            <option value={`__legacy__:${legacyLineageName}`}>
              {legacyLineageName} (Folder)
            </option>
          )}
          {lineages.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label
          htmlFor={`${idPrefix}-sayadaw`}
          className="block text-xs font-medium text-[var(--text-secondary)]"
        >
          Sayadaw / Teacher (Shared Catalog)
        </label>
        <select
          id={`${idPrefix}-sayadaw`}
          value={
            effectiveSayadawId ||
            (hasUnmatchedLegacySayadaw ? `__legacy__:${legacySayadawName}` : "")
          }
          onChange={(e) => handleSayadawChange(e.target.value)}
          className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
        >
          <option value="">None / General</option>
          {hasUnmatchedLegacySayadaw && (
            <option value={`__legacy__:${legacySayadawName}`}>
              {legacySayadawName} (Custom)
            </option>
          )}
          {filteredSayadaws.map((s) => (
            <option key={s.id} value={s.id}>
              {s.honorific ? `${s.honorific} ` : ""}
              {s.name}
            </option>
          ))}
        </select>
      </div>
    </>
  );
}
