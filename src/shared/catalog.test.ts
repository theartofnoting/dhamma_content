import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildCatalogFromEntries,
  buildDiscourseUrlSlug,
  buildLineageAssetPath,
  cascadeLineageRename,
  cascadeSayadawRename,
  findDiscourseByUrlParam,
  mergeDiscourseWithMeta,
  sanitizePathSegment,
  slugifyUrlPart,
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
    assert.equal(d1.urlSlug, "teacher-a/004");
    assert.ok(d1.textFiles.eng);
    assert.ok(d1.textFiles.viet);

    const d2 = catalog.teachers.find((t) => t.name === "Lineage B")?.discourses[0];
    assert.ok(d2);
    assert.equal(d2.sayadaw, "TeacherB");
    assert.equal(d2.number, "002");
    assert.equal(d2.urlSlug, "lineage-b/002");
    assert.ok(d2.audioFiles.eng);
  });

  it("merges full editable discourse metadata overrides including number, slug, urlSlug, customTitle, date, lineage, and sayadaw", () => {
    const catalog = buildCatalogFromEntries(
      [
        {
          path: "public/assets/text/Aung Thu Kha/001_Ovada_Katha_21.9.2024_eng.txt",
          source: "local",
          url: "/assets/text/Aung%20Thu%20Kha/001_Ovada_Katha_21.9.2024_eng.txt",
        },
      ],
      "owner/repo"
    );
    const base = catalog.teachers[0].discourses[0];
    const merged = mergeDiscourseWithMeta(base, {
      number: "3.001",
      slugTitle: "Ovādakathā",
      dateRaw: "21.9.2024",
      lineage: "Aung Thu Kha",
      sayadaw: "Thantitharra",
      title: {
        vi: "Chánh niệm trong đời sống",
        en: "Mindfulness in Daily Life",
      },
      keywords: ["satipatthana", "vipassana"],
    });

    assert.equal(merged.number, "3.001");
    assert.equal(merged.urlSlug, "aung-thu-kha/3-001");
    assert.equal(merged.slugTitle, "Ovādakathā");
    assert.equal(merged.dateRaw, "21.9.2024");
    assert.equal(merged.dateDisplayEng, "September 21, 2024");
    assert.equal(merged.dateDisplayViet, "21 tháng 9, 2024");
    assert.equal(merged.lineage, "Aung Thu Kha");
    assert.equal(merged.sayadaw, "Thantitharra");
    assert.equal(merged.teacher, "Thantitharra");
    assert.equal(merged.customTitle?.vi, "Chánh niệm trong đời sống");
    assert.deepEqual(merged.keywords, ["satipatthana", "vipassana"]);

    // Clean short slug lookup AND legacy encoded canonical ID lookup both resolve the exact discourse
    assert.equal(findDiscourseByUrlParam([merged], "aung-thu-kha/3-001")?.id, merged.id);
    assert.equal(
      findDiscourseByUrlParam([merged], "Aung%20Thu%20Kha%3A%3AAung%20Thu%20Kha%3A%3A001")?.id,
      merged.id
    );
    assert.equal(findDiscourseByUrlParam([merged], "aung-thu-kha/001")?.id, merged.id);
  });

  it("slugifies Vietnamese and Pali diacritics cleanly for short discourse URLs", () => {
    assert.equal(slugifyUrlPart("Thiền Định & Minh Sát"), "thien-dinh-minh-sat");
    assert.equal(slugifyUrlPart("Ovādakathā"), "ovadakatha");
    assert.equal(
      buildDiscourseUrlSlug({
        lineage: "Aung Thu Kha",
        number: "3.006",
        slugTitle: "Ovādakathā",
        baseFilename: "006_Ovada_Katha_22.9.2025",
      }),
      "aung-thu-kha/3-006"
    );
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
