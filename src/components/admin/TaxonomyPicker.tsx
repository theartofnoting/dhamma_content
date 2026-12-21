import { useMemo } from "react";
import {
  findLineageIdByName,
  findSayadawIdByName,
  getSayadawsForLineage,
  resolveLineageById,
  resolveSayadawById,
} from "../../shared/taxonomy";
import type { LineageProfile, SayadawProfile } from "../../types/archive";

export const OTHER_TAXONOMY_LABEL = "Other";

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
  /** When true, exposes an explicit "Other" option + optional custom teacher name input */
  allowCustomSayadaw?: boolean;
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
  allowCustomSayadaw = false,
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

  const otherLineageSayadaws = useMemo(() => {
    if (!effectiveLineageId) return [];
    const inSelected = new Set(filteredSayadaws.map((s) => s.id));
    return sayadaws.filter((s) => !inSelected.has(s.id));
  }, [effectiveLineageId, filteredSayadaws, sayadaws]);

  const trimmedLegacyLineage = legacyLineageName.trim();
  const trimmedLegacySayadaw = legacySayadawName.trim();

  const isOtherLineage =
    !effectiveLineageId &&
    trimmedLegacyLineage.toLowerCase() === OTHER_TAXONOMY_LABEL.toLowerCase();

  const hasUnmatchedLegacyLineage =
    Boolean(trimmedLegacyLineage) && !effectiveLineageId && !isOtherLineage;

  const isOtherOrCustomSayadaw =
    allowCustomSayadaw && Boolean(trimmedLegacySayadaw) && !effectiveSayadawId;

  const hasUnmatchedLegacySayadaw =
    !allowCustomSayadaw && Boolean(trimmedLegacySayadaw) && !effectiveSayadawId;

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
    if (nextVal === "__other__") {
      onChange({
        lineageId: "",
        lineageName: OTHER_TAXONOMY_LABEL,
        sayadawId: effectiveSayadawId,
        sayadawName:
          resolveSayadawById(sayadaws, effectiveSayadawId)?.name ||
          trimmedLegacySayadaw,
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
          trimmedLegacySayadaw,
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
      sayadawName:
        keepSayadaw?.name ||
        (isOtherOrCustomSayadaw ? trimmedLegacySayadaw : ""),
    });
  };

  const handleSayadawChange = (nextVal: string) => {
    const curLin = resolveLineageById(lineages, effectiveLineageId);
    const currentLineageName = curLin?.name || trimmedLegacyLineage;

    if (!nextVal) {
      onChange({
        lineageId: effectiveLineageId,
        lineageName: currentLineageName,
        sayadawId: "",
        sayadawName: "",
      });
      return;
    }
    if (nextVal === "__other__") {
      onChange({
        lineageId: effectiveLineageId,
        lineageName: currentLineageName,
        sayadawId: "",
        sayadawName: OTHER_TAXONOMY_LABEL,
      });
      return;
    }
    if (nextVal.startsWith("__legacy__:")) {
      const rawName = nextVal.slice("__legacy__:".length);
      onChange({
        lineageId: effectiveLineageId,
        lineageName: currentLineageName,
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
      lineageName: autoLineage?.name || currentLineageName,
      sayadawId: nextVal,
      sayadawName: chosenSayadaw?.name || "",
    });
  };

  const handleCustomSayadawInput = (value: string) => {
    const curLin = resolveLineageById(lineages, effectiveLineageId);
    onChange({
      lineageId: effectiveLineageId,
      lineageName: curLin?.name || trimmedLegacyLineage,
      sayadawId: "",
      sayadawName: value,
    });
  };

  const lineageSelectValue = effectiveLineageId
    ? effectiveLineageId
    : isOtherLineage
      ? "__other__"
      : hasUnmatchedLegacyLineage
        ? `__legacy__:${trimmedLegacyLineage}`
        : "";

  const sayadawSelectValue = effectiveSayadawId
    ? effectiveSayadawId
    : isOtherOrCustomSayadaw
      ? "__other__"
      : hasUnmatchedLegacySayadaw
        ? `__legacy__:${trimmedLegacySayadaw}`
        : "";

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
          value={lineageSelectValue}
          onChange={(e) => handleLineageChange(e.target.value)}
          className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
        >
          {allowGeneralLineage ? (
            <option value="">General / All Lineages</option>
          ) : (
            <option value="">Select Lineage...</option>
          )}
          {allowGeneralLineage && (
            <option value="__other__">{OTHER_TAXONOMY_LABEL}</option>
          )}
          {hasUnmatchedLegacyLineage && (
            <option value={`__legacy__:${trimmedLegacyLineage}`}>
              {trimmedLegacyLineage} (Folder)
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
          value={sayadawSelectValue}
          onChange={(e) => handleSayadawChange(e.target.value)}
          className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
        >
          <option value="">None / General</option>
          {allowCustomSayadaw && (
            <option value="__other__">
              {OTHER_TAXONOMY_LABEL} (Other / Custom Teacher)
            </option>
          )}
          {hasUnmatchedLegacySayadaw && (
            <option value={`__legacy__:${trimmedLegacySayadaw}`}>
              {trimmedLegacySayadaw} (Custom)
            </option>
          )}
          {filteredSayadaws.map((s) => (
            <option key={s.id} value={s.id}>
              {s.honorific ? `${s.honorific} ` : ""}
              {s.name}
            </option>
          ))}
          {allowCustomSayadaw && otherLineageSayadaws.length > 0 && (
            <optgroup label="Other Lineages">
              {otherLineageSayadaws.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.honorific ? `${s.honorific} ` : ""}
                  {s.name}
                </option>
              ))}
            </optgroup>
          )}
        </select>

        {isOtherOrCustomSayadaw && (
          <input
            id={`${idPrefix}-sayadaw-custom`}
            type="text"
            aria-label="Custom teacher or Sayadaw label"
            value={legacySayadawName}
            onChange={(e) => handleCustomSayadawInput(e.target.value)}
            placeholder="Other"
            className="mt-2 min-h-[40px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-1.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
          />
        )}
      </div>
    </>
  );
}
