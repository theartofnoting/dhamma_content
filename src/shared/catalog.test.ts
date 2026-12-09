import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildCatalogFromEntries,
  buildLineageAssetPath,
  cascadeLineageRename,
  cascadeSayadawRename,
  mergeDiscourseWithMeta,
  sanitizePathSegment,
} from "./catalog.ts";

describe("catalog discovery & metadata editing", () => {
  it("sanitizes path traversal and unsafe characters from segments", () => {
    assert.equal(sanitizePathSegment("../secret/path"), "secret path");
    assert.equal(
      sanitizePathSegment("  Mogok / Sayadaw  ", { allowSpaces: false }),
      "Mogok_Sayadaw"
    );
    assert.equal(sanitizePathSegment("...", { fallback: "Safe" }), "Safe");
  });

  it("builds canonical lineage asset paths cleanly", () => {
    const p = buildLineageAssetPath({
      lineageName: "Mahasi Tradition",
      sayadawName: "Sayadaw U Pandita",
      baseFilename: "001_Mindfulness_10.5.2025",
      lang: "eng",
      extension: ".TXT",
    });
    assert.equal(
      p,
      "public/assets/Mahasi Tradition/Sayadaw_U_Pandita_001_Mindfulness_10.5.2025_eng.txt"
    );
  });

  it("discovers discourses across both legacy and lineage folder patterns", () => {
    const catalog = buildCatalogFromEntries(
      [
        {
          path: "public/assets/text/Teacher A/004_Talk_20.7.2025_eng.txt",
          source: "local",
          url: "/assets/text/Teacher%20A/004_Talk_20.7.2025_eng.txt",
        },
        {
          path: "public/assets/text/Teacher A/004_Talk_20.7.2025_viet.txt",
          source: "local",
          url: "/assets/text/Teacher%20A/004_Talk_20.7.2025_viet.txt",
        },
        {
          path: "public/assets/Lineage B/TeacherB_002_Guide_1.2.2026_eng.m4a",
          source: "local",
          size: 1024,
          url: "/assets/Lineage%20B/TeacherB_002_Guide_1.2.2026_eng.m4a",
        },
      ],
      "owner/repo"
    );

    assert.equal(catalog.teachers.length, 2);
    const d1 = catalog.teachers.find((t) => t.name === "Teacher A")?.discourses[0];
    assert.ok(d1);
    assert.equal(d1.number, "004");
    assert.equal(d1.slugTitle, "Talk");
    assert.equal(d1.dateRaw, "20.7.2025");
    assert.ok(d1.textFiles.eng);
    assert.ok(d1.textFiles.viet);

    const d2 = catalog.teachers.find((t) => t.name === "Lineage B")?.discourses[0];
    assert.ok(d2);
    assert.equal(d2.sayadaw, "TeacherB");
    assert.equal(d2.number, "002");
    assert.ok(d2.audioFiles.eng);
  });

  it("merges full editable discourse metadata overrides including number, slug, customTitle, date, lineage, and sayadaw", () => {
    const catalog = buildCatalogFromEntries(
      [
        {
          path: "public/assets/text/Lineage One/004_Original_20.7.2025_eng.txt",
          source: "local",
          url: "/assets/text/Lineage%20One/004_Original_20.7.2025_eng.txt",
        },
      ],
      "owner/repo"
    );
    const base = catalog.teachers[0].discourses[0];
    const merged = mergeDiscourseWithMeta(base, {
      number: "014",
      slugTitle: "Mindfulness in Daily Life",
      dateRaw: "12.8.2025",
      lineage: "Updated Lineage",
      sayadaw: "Updated Teacher",
      title: {
        vi: "Chánh niệm trong đời sống",
        en: "Mindfulness in Daily Life",
      },
      keywords: ["satipatthana", "vipassana"],
    });

    assert.equal(merged.number, "014");
    assert.equal(merged.slugTitle, "Mindfulness in Daily Life");
    assert.equal(merged.dateRaw, "12.8.2025");
    assert.equal(merged.dateDisplayEng, "August 12, 2025");
    assert.equal(merged.dateDisplayViet, "12 tháng 8, 2025");
    assert.equal(merged.lineage, "Updated Lineage");
    assert.equal(merged.sayadaw, "Updated Teacher");
    assert.equal(merged.teacher, "Updated Teacher");
    assert.equal(merged.customTitle?.vi, "Chánh niệm trong đời sống");
    assert.deepEqual(merged.keywords, ["satipatthana", "vipassana"]);
  });

  it("cascades lineage and sayadaw renames case-insensitively", () => {
    const meta = {
      d1: { lineage: "Old Lineage", sayadaw: "Old Teacher" },
      d2: { lineage: "Other", sayadaw: "old teacher" },
    };

    const afterLin = cascadeLineageRename(meta, "old lineage", "New Lineage");
    assert.equal(afterLin.d1.lineage, "New Lineage");
    assert.equal(afterLin.d2.lineage, "Other");

    const afterSay = cascadeSayadawRename(afterLin, "Old Teacher", "New Teacher");
    assert.equal(afterSay.d1.sayadaw, "New Teacher");
    assert.equal(afterSay.d2.sayadaw, "New Teacher");
  });
});
