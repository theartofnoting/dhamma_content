import {
  formatDiscourseNumberLabel,
  isDatedTeacherNumber,
  slugifyUrlPart,
  type DiscourseRecord,
} from "./catalog";

export const BURMESE_EDITING_BASE_PATH = "/proofread";
/** Older addresses that were shared before the page moved. They must keep working. */
const EDITING_PATH_PREFIXES = ["proofread", "proof_read", "burmese_editing"];

export interface BurmeseEditingRoute {
  lineage: string | null;
  sayadaw: string | null;
  discourse: string | null;
}

export interface DraftSegment {
  id: string;
  index: number;
  /** e.g. "P001" for MyayZin drafts, null for standard [MM:SS] talks */
  paragraphTag: string | null;
  /** e.g. "Speaker 1", "Speaker 2", "uncertain", or null */
  speakerTag: string | null;
  /** e.g. "01:23" for main archive talks, null for undated MyayZin drafts */
  timestamp: string | null;
  seconds: number | null;
  text: string;
  /** Position of `text` in the source file, so edits never disturb tags or layout. */
  lineIndex: number;
  bodyStart: number;
}

export interface EditingDiscourseItem {
  slug: string;
  label: string;
  burmeseTitle: string | null;
  numberBadge: string;
  hasBurmeseText: boolean;
  hasBurmeseAudio: boolean;
  record: DiscourseRecord;
}

export interface EditingSayadawNode {
  slug: string;
  label: string;
  lineageSlug: string;
  lineageLabel: string;
  discourses: EditingDiscourseItem[];
  editableCount: number;
}

export interface EditingLineageNode {
  slug: string;
  label: string;
  description: string;
  descriptions?: { vi?: string; en?: string; my?: string };
  sayadaws: EditingSayadawNode[];
  editableCount: number;
  totalCount: number;
}

export interface ResolvedEditingSelection {
  lineage: EditingLineageNode | null;
  sayadaw: EditingSayadawNode | null;
  discourse: EditingDiscourseItem | null;
}

/**
 * Parses `/proofread[/lineage[/sayadaw[/discourse]]]` and its older aliases.
 */
export function parseBurmeseEditingRoute(
  rawRelPath: string
): BurmeseEditingRoute | null {
  const clean = rawRelPath.replace(/^\/+|\/+$/g, "");
  const [prefix, ...rest] = clean.split("/");
  if (!EDITING_PATH_PREFIXES.includes(prefix)) {
    return null;
  }
  const parts = rest
    .filter(Boolean)
    .map((p) => {
      try {
        return decodeURIComponent(p);
      } catch {
        return p;
      }
    });
  return {
    lineage: parts[0] ?? null,
    sayadaw: parts[1] ?? null,
    discourse: parts[2] ?? null,
  };
}

export function buildBurmeseEditingPath(route: Partial<BurmeseEditingRoute>): string {
  const parts: string[] = [BURMESE_EDITING_BASE_PATH];
  if (route.lineage) {
    parts.push(encodeURIComponent(route.lineage));
    if (route.sayadaw) {
      parts.push(encodeURIComponent(route.sayadaw));
      if (route.discourse) {
        parts.push(encodeURIComponent(route.discourse));
      }
    }
  }
  return parts.join("/");
}

/**
 * Builds the 3-level editing hierarchy (Lineage -> Sayadaw -> Discourse)
 * directly from the live `archive.json` + catalog discourses so UI names and URLs
 * always stay 100% in sync with `archive.json`.
 */
export function buildEditingHierarchy(
  allDiscourses: DiscourseRecord[],
  orderedLineages: Array<{
    id?: string;
    name: string;
    description?: { vi?: string; en?: string; my?: string };
  }> = [],
  orderedSayadaws: Array<{ id?: string; name: string }> = []
): EditingLineageNode[] {
  const lineageTotals = new Map<string, number>();
  const editableByLineage = new Map<string, Map<string, DiscourseRecord[]>>();

  const lineageOrder = new Map<string, number>();
  const lineageDesc = new Map<string, string>();
  const lineageDescs = new Map<string, { vi?: string; en?: string; my?: string }>();
  const canonicalLineageByNorm = new Map<string, string>();
  const normLineageKey = (name: string) =>
    name
      .trim()
      .toLowerCase()
      .replace(/\s+tradition$/i, "")
      .replace(/\s+/g, " ");

  orderedLineages.forEach((l, idx) => {
    const trimmed = l.name.trim();
    const key = trimmed.toLowerCase();
    lineageOrder.set(key, idx);
    canonicalLineageByNorm.set(key, trimmed);
    canonicalLineageByNorm.set(normLineageKey(trimmed), trimmed);
    const desc = l.description?.vi?.trim() || l.description?.en?.trim() || "";
    if (desc) lineageDesc.set(key, desc);
    if (l.description) lineageDescs.set(key, l.description);
  });

  const sayadawOrder = new Map<string, number>();
  const canonicalSayadawByNorm = new Map<string, string>();
  const normSayadawKey = (name: string) =>
    name
      .trim()
      .toLowerCase()
      .replace(/^(ven\.?|sayadaw|u)\s+/i, "")
      .replace(/\s+/g, " ");

  orderedSayadaws.forEach((s, idx) => {
    const trimmed = s.name.trim();
    const key = trimmed.toLowerCase();
    sayadawOrder.set(key, idx);
    canonicalSayadawByNorm.set(key, trimmed);
    const stripped = normSayadawKey(trimmed);
    if (stripped && !canonicalSayadawByNorm.has(stripped)) {
      canonicalSayadawByNorm.set(stripped, trimmed);
    }
  });

  for (const d of allDiscourses) {
    const rawLin = (d.lineage || "General").trim();
    const linLabel =
      canonicalLineageByNorm.get(rawLin.toLowerCase()) ??
      canonicalLineageByNorm.get(normLineageKey(rawLin)) ??
      rawLin;
    lineageTotals.set(linLabel, (lineageTotals.get(linLabel) ?? 0) + 1);
    if (!d.textFiles.burm) continue;
    const rawSay = (d.sayadaw || "Unknown").trim();
    const sayLabel =
      canonicalSayadawByNorm.get(rawSay.toLowerCase()) ??
      canonicalSayadawByNorm.get(normSayadawKey(rawSay)) ??
      rawSay;
    const sayMap = editableByLineage.get(linLabel) ?? new Map<string, DiscourseRecord[]>();
    const list = sayMap.get(sayLabel) ?? [];
    list.push(d);
    sayMap.set(sayLabel, list);
    editableByLineage.set(linLabel, sayMap);
  }

  const nodes: EditingLineageNode[] = [];
  for (const [linLabel, sayMap] of editableByLineage.entries()) {
    const linSlug = slugifyUrlPart(linLabel) || linLabel.toLowerCase();
    const sayadawNodes: EditingSayadawNode[] = [];

    for (const [sayLabel, records] of sayMap.entries()) {
      const saySlug = slugifyUrlPart(sayLabel) || sayLabel.toLowerCase();
      const sortedRecords = [...records].sort((a, b) =>
        (a.number || a.baseFilename).localeCompare(b.number || b.baseFilename, undefined, {
          numeric: true,
        })
      );
      const items: EditingDiscourseItem[] = sortedRecords.map((record) => {
        const slug =
          slugifyUrlPart(record.number || record.baseFilename || record.slugTitle) ||
          record.baseFilename;
        const primaryTitle =
          record.customTitle?.vi?.trim() ||
          record.customTitle?.en?.trim() ||
          record.customTitle?.my?.trim() ||
          (record.number && !isDatedTeacherNumber(record.number)
            ? `${record.number}. ${record.slugTitle}`
            : record.slugTitle);
        return {
          slug,
          label: primaryTitle,
          burmeseTitle: record.customTitle?.my?.trim() || null,
          numberBadge: formatDiscourseNumberLabel(record.number),
          hasBurmeseText: Boolean(record.textFiles.burm),
          hasBurmeseAudio: Boolean(record.audioFiles.burm),
          record,
        };
      });

      sayadawNodes.push({
        slug: saySlug,
        label: sayLabel,
        lineageSlug: linSlug,
        lineageLabel: linLabel,
        discourses: items,
        editableCount: items.length,
      });
    }

    sayadawNodes.sort((a, b) => {
      const oa = sayadawOrder.get(a.label.toLowerCase()) ?? 999;
      const ob = sayadawOrder.get(b.label.toLowerCase()) ?? 999;
      if (oa !== ob) return oa - ob;
      return a.label.localeCompare(b.label);
    });

    const editableCount = sayadawNodes.reduce((sum, s) => sum + s.editableCount, 0);
    nodes.push({
      slug: linSlug,
      label: linLabel,
      description:
        lineageDesc.get(linLabel.toLowerCase()) ||
        `Các bài pháp thoại tiếng Miến thuộc ${linLabel} sẵn sàng đối chiếu pháp âm và hiệu đính.`,
      descriptions: lineageDescs.get(linLabel.toLowerCase()),
      sayadaws: sayadawNodes,
      editableCount,
      totalCount: lineageTotals.get(linLabel) ?? editableCount,
    });
  }

  nodes.sort((a, b) => {
    // Lineages with untranslated Burmese drafts need editing most; then follow archive.json order.
    const draftsFirst = Number(hasUntranslatedDraft(b)) - Number(hasUntranslatedDraft(a));
    if (draftsFirst !== 0) return draftsFirst;
    const oa = lineageOrder.get(a.label.toLowerCase()) ?? 999;
    const ob = lineageOrder.get(b.label.toLowerCase()) ?? 999;
    if (oa !== ob) return oa - ob;
    return a.label.localeCompare(b.label);
  });

  return nodes;
}

function hasUntranslatedDraft(lineage: EditingLineageNode): boolean {
  return lineage.sayadaws.some((s) =>
    s.discourses.some(
      ({ record }) =>
        record.textFiles.burm && !record.textFiles.eng && !record.textFiles.viet
    )
  );
}

const LEGACY_LINEAGE_ALIASES: Record<string, string> = {
  myayzin: "myay-zin-tradition",
};

const LEGACY_SAYADAW_ALIASES: Record<string, string> = {
  sayadaw_kelasa: "u-kelasa",
  "sayadaw-kelasa": "u-kelasa",
  sayadaw_u_panna_dipa: "pannadipa",
  "sayadaw-u-panna-dipa": "pannadipa",
};

/** Path that opens one transcript, or the start page when it has no Burmese text. */
export function findEditingPath(
  hierarchy: EditingLineageNode[],
  urlSlug: string
): string {
  for (const lineage of hierarchy) {
    for (const sayadaw of lineage.sayadaws) {
      const item = sayadaw.discourses.find((d) => d.record.urlSlug === urlSlug);
      if (item) {
        return buildBurmeseEditingPath({
          lineage: lineage.slug,
          sayadaw: sayadaw.slug,
          discourse: item.slug,
        });
      }
    }
  }
  return BURMESE_EDITING_BASE_PATH;
}

/**
 * Resolves `/proofread/<lineage>/<sayadaw>/<discourse>` against the live
 * archive.json hierarchy, accepting canonical slugs, display names, and legacy folder aliases.
 */
export function resolveEditingHierarchyRoute(
  hierarchy: EditingLineageNode[],
  route: BurmeseEditingRoute
): ResolvedEditingSelection {
  if (!route.lineage) {
    return { lineage: null, sayadaw: null, discourse: null };
  }

  const rawLin = route.lineage.trim().toLowerCase();
  const normLinSlug = LEGACY_LINEAGE_ALIASES[rawLin] ?? slugifyUrlPart(rawLin);
  const lineage =
    hierarchy.find(
      (l) =>
        l.slug.toLowerCase() === rawLin ||
        l.slug.toLowerCase() === normLinSlug ||
        l.label.toLowerCase() === rawLin
    ) ?? null;

  if (!lineage || !route.sayadaw) {
    return { lineage, sayadaw: null, discourse: null };
  }

  const rawSay = route.sayadaw.trim().toLowerCase();
  const normSaySlug = LEGACY_SAYADAW_ALIASES[rawSay] ?? slugifyUrlPart(rawSay);
  const sayadaw =
    lineage.sayadaws.find(
      (s) =>
        s.slug.toLowerCase() === rawSay ||
        s.slug.toLowerCase() === normSaySlug ||
        s.label.toLowerCase() === rawSay
    ) ?? null;

  if (!sayadaw || !route.discourse) {
    return { lineage, sayadaw, discourse: null };
  }

  const rawDisc = route.discourse.trim().toLowerCase();
  const normDiscSlug = slugifyUrlPart(rawDisc);
  const discourse =
    sayadaw.discourses.find((item) => {
      const burmFilename = item.record.textFiles.burm?.filename?.toLowerCase() ?? "";
      return (
        item.slug.toLowerCase() === rawDisc ||
        item.slug.toLowerCase() === normDiscSlug ||
        item.record.number.toLowerCase() === rawDisc ||
        item.record.baseFilename.toLowerCase() === rawDisc ||
        burmFilename === rawDisc ||
        item.label.toLowerCase() === rawDisc
      );
    }) ?? null;

  return { lineage, sayadaw, discourse };
}

function parseTimestampSeconds(ts: string): number | null {
  const m = ts.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
  if (!m) return null;
  if (m[3] !== undefined) {
    return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
  }
  return Number(m[1]) * 60 + Number(m[2]);
}

/**
 * Parses BOTH MyayZin draft format (`[P001] [Speaker 1] ...`) and standard
 * timestamped archive format (`[01:23] ...`) into editable segments.
 */
export function parseBurmeseDraftSegments(rawText: string): DraftSegment[] {
  const normalized = rawText.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n");
  const lines = normalized.split("\n");
  const segments: DraftSegment[] = [];

  for (const [lineIndex, rawLine] of lines.entries()) {
    const trimmed = rawLine.trim();
    if (!trimmed || /^<!--.*-->$/.test(trimmed)) continue;
    const place = (text: string) => ({
      text,
      lineIndex,
      bodyStart: rawLine.trimEnd().length - text.length,
    });

    // 1. MyayZin draft format: [P001] [Speaker 1] body...
    const draftMatch = trimmed.match(/^\[(P\d+)\]\s*(?:\[([^\]]+)\]\s*)?(.*)$/);
    if (draftMatch) {
      const text = draftMatch[3].trim();
      if (!text) continue;
      const idx = segments.length;
      segments.push({
        id: `draft-${draftMatch[1]}-${idx}`,
        index: idx,
        paragraphTag: draftMatch[1],
        speakerTag: draftMatch[2]?.trim() ?? null,
        timestamp: null,
        seconds: null,
        ...place(text),
      });
      continue;
    }

    // 2. Standard archive format: [MM:SS] or [HH:MM:SS] body...
    const tsMatch = trimmed.match(/^\[(\d{1,2}:\d{2}(?::\d{2})?)\]\s*(.*)$/);
    if (tsMatch) {
      const text = tsMatch[2].trim();
      if (!text) continue;
      const idx = segments.length;
      segments.push({
        id: `ts-${tsMatch[1]}-${idx}`,
        index: idx,
        paragraphTag: null,
        speakerTag: null,
        timestamp: tsMatch[1],
        seconds: parseTimestampSeconds(tsMatch[1]),
        ...place(text),
      });
      continue;
    }

    // 3. Fallback plain paragraph
    const idx = segments.length;
    segments.push({
      id: `para-${idx}`,
      index: idx,
      paragraphTag: `P${String(idx + 1).padStart(3, "0")}`,
      speakerTag: null,
      timestamp: null,
      seconds: null,
      ...place(trimmed),
    });
  }

  return segments;
}

export function getSegmentAnchorTag(seg: DraftSegment): string {
  if (seg.paragraphTag) return seg.paragraphTag;
  if (seg.timestamp) return seg.timestamp;
  return `P${String(seg.index + 1).padStart(3, "0")}`;
}

/**
 * Writes new segment bodies back into the source file. Everything that is not a
 * changed body (tags, comments, blank lines, BOM, CRLF) stays byte-identical.
 */
export function replaceSegmentBodies(
  rawText: string,
  segments: readonly DraftSegment[],
  newTextByIndex: ReadonlyMap<number, string>
): string {
  const bom = rawText.startsWith("\uFEFF") ? "\uFEFF" : "";
  const eol = rawText.includes("\r\n") ? "\r\n" : "\n";
  const lines = rawText.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").split("\n");
  for (const seg of segments) {
    const next = newTextByIndex.get(seg.index);
    if (next === undefined || next === seg.text) continue;
    const line = lines[seg.lineIndex];
    lines[seg.lineIndex] =
      line.slice(0, seg.bodyStart) + next + line.slice(seg.bodyStart + seg.text.length);
  }
  return bom + lines.join(eol);
}
