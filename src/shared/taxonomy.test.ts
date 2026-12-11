import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { ArchiveStoreData } from "../types/archive";
import type { DiscourseRecord } from "./catalog";
import {
  cascadeTaxonomyRenameInArchive,
  getSayadawsForLineage,
  matchesTaxonomyFilter,
} from "./taxonomy";

const SAMPLE_LINEAGES = [
  { id: "lin-atk", name: "Aung Thu Kha Tradition", description: {} },
  { id: "lin-mogok", name: "Mogok Tradition", description: {} },
];

const SAMPLE_SAYADAWS = [
  {
    id: "say-thanti",
    lineageId: "lin-atk",
    name: "Ven. Thantitharra",
    bio: {},
    books: [],
  },
  {
    id: "say-parami",
    lineageId: "lin-mogok",
    name: "Ven. Parami",
    bio: {},
    books: [],
  },
];

function makeRecord(overrides: Partial<DiscourseRecord> = {}): DiscourseRecord {
  return {
    id: overrides.id ?? "Aung Thu Kha::Aung Thu Kha::001",
    collection: overrides.collection ?? "discourses",
    urlSlug: overrides.urlSlug ?? "aung-thu-kha/001",
    lineage: overrides.lineage ?? "Aung Thu Kha Tradition",
    sayadaw: overrides.sayadaw ?? "Ven. Thantitharra",
    teacher: overrides.teacher ?? "Ven. Thantitharra",
    number: overrides.number ?? "001",
    slugTitle: overrides.slugTitle ?? "Ovada Katha",
    baseFilename: "001_Ovada_Katha",
    dateRaw: "21.9.2024",
    dateDisplayEng: "21 Sep 2024",
    dateDisplayViet: "21 tháng 9, 2024",
    dateDisplayMy: "21.9.2024",
    keywords: [],
    textFiles: {},
    audioFiles: {},
  };
}

describe("shared lineage and sayadaw taxonomy", () => {
  it("filters Sayadaws by selected Lineage cleanly", () => {
    const atkOnly = getSayadawsForLineage(SAMPLE_SAYADAWS, "lin-atk");
    assert.equal(atkOnly.length, 1);
    assert.equal(atkOnly[0]?.id, "say-thanti");

    const all = getSayadawsForLineage(SAMPLE_SAYADAWS, "all");
    assert.equal(all.length, 2);
  });

  it("matches items by lineageId/sayadawId or legacy string names across Calendar, Forms, Tips, and Visual Guides", () => {
    // Match by explicit lineageId + sayadawId
    assert.equal(
      matchesTaxonomyFilter({
        itemLineageId: "lin-atk",
        itemSayadawId: "say-thanti",
        selectedLineageId: "lin-atk",
        selectedSayadawId: "say-thanti",
        lineages: SAMPLE_LINEAGES,
        sayadaws: SAMPLE_SAYADAWS,
      }),
      true
    );

    // Infer lineage automatically from sayadawId when itemLineageId is omitted
    assert.equal(
      matchesTaxonomyFilter({
        itemSayadawId: "say-parami",
        selectedLineageId: "lin-mogok",
        selectedSayadawId: "all",
        lineages: SAMPLE_LINEAGES,
        sayadaws: SAMPLE_SAYADAWS,
      }),
      true
    );

    // Match legacy teacher name cleanly
    assert.equal(
      matchesTaxonomyFilter({
        itemSayadawName: "Ven. Thantitharra",
        selectedLineageId: "all",
        selectedSayadawId: "say-thanti",
        lineages: SAMPLE_LINEAGES,
        sayadaws: SAMPLE_SAYADAWS,
      }),
      true
    );

    // Reject mismatch
    assert.equal(
      matchesTaxonomyFilter({
        itemLineageId: "lin-mogok",
        itemSayadawId: "say-parami",
        selectedLineageId: "lin-atk",
        selectedSayadawId: "all",
        lineages: SAMPLE_LINEAGES,
        sayadaws: SAMPLE_SAYADAWS,
      }),
      false
    );
  });

  it("cascades Sayadaw and Lineage renames across discourseMeta, practiceMeta, and events", () => {
    const archive: ArchiveStoreData = {
      version: 2,
      updatedAt: "",
      lineages: SAMPLE_LINEAGES,
      sayadaws: SAMPLE_SAYADAWS,
      discourseMeta: {
        "disc-1": {
          lineageId: "lin-atk",
          lineage: "Aung Thu Kha Tradition",
          sayadawId: "say-thanti",
          sayadaw: "Ven. Thantitharra",
        },
      },
      practiceMeta: {
        "practice::Ang Thu Kha::Unknown::001": {
          lineageId: "lin-atk",
          lineage: "Aung Thu Kha Tradition",
          sayadawId: "say-thanti",
          sayadaw: "Ven. Thantitharra",
        },
      },
      tips: [],
      visualGuides: [],
      events: [
        {
          id: "ev-1",
          title: "Retreat",
          eventType: "Retreat Course",
          startDate: "2025-06-01",
          endDate: "2025-06-07",
          timeRange: "08:00",
          locationOrLink: "Online",
          lineageId: "lin-atk",
          sayadawId: "say-thanti",
          teacher: "Ven. Thantitharra",
          status: "Upcoming",
          description: "",
        },
      ],
      formTabs: [],
    };

    const renamed = cascadeTaxonomyRenameInArchive({
      archive,
      kind: "sayadaw",
      entityId: "say-thanti",
      oldName: "Ven. Thantitharra",
      newName: "Sayadaw U Thantitharra",
      allDiscourses: [makeRecord({ id: "disc-1" })],
      allPracticeGuides: [
        makeRecord({
          id: "practice::Ang Thu Kha::Unknown::001",
          collection: "practice",
        }),
      ],
    });

    assert.equal(
      renamed.discourseMeta["disc-1"]?.sayadaw,
      "Sayadaw U Thantitharra"
    );
    assert.equal(
      renamed.practiceMeta?.["practice::Ang Thu Kha::Unknown::001"]?.sayadaw,
      "Sayadaw U Thantitharra"
    );
    assert.equal(renamed.events[0]?.teacher, "Sayadaw U Thantitharra");
  });
});
