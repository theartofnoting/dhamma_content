import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildCatalogFromEntries,
  buildDiscourseUrlSlug,
  buildLineageAssetPath,
  buildTeacherUrlSlug,
  cascadeLineageRename,
  cascadeSayadawRename,
  compareDiscourseRecords,
  findDiscourseByUrlParam,
  materializeDiscoursesWithMeta,
  mergeDiscourseWithMeta,
  parseBaseMetadata,
  resolveTeacherBySlug,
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
      "public/assets/discourses/text/Mahasi Tradition/Sayadaw_U_Pandita_001_Mindfulness_10.5.2025_eng.txt"
    );
    assert.equal(
      buildLineageAssetPath({
        lineageName: "Mahasi Tradition",
        sayadawName: "Sayadaw U Pandita",
        baseFilename: "001_Mindfulness_10.5.2025",
        lang: "eng",
        extension: ".MP3",
      }),
      "public/assets/discourses/audio/Mahasi Tradition/Sayadaw_U_Pandita_001_Mindfulness_10.5.2025_eng.mp3"
    );
  });

  it("discovers discourses across both legacy and lineage folder patterns", () => {
    const catalog = buildCatalogFromEntries(
      [
        {
          path: "public/assets/discourses/text/Teacher A/004_Talk_20.7.2025_eng.txt",
          source: "local",
          url: "/assets/discourses/text/Teacher%20A/004_Talk_20.7.2025_eng.txt",
        },
        {
          path: "public/assets/discourses/text/Teacher A/004_Talk_20.7.2025_viet.txt",
          source: "local",
          url: "/assets/discourses/text/Teacher%20A/004_Talk_20.7.2025_viet.txt",
        },
        {
          path: "public/assets/text/Teacher A/004_Talk_20.7.2025_burm.txt",
          source: "local",
          url: "/assets/text/Teacher%20A/004_Talk_20.7.2025_burm.txt",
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
    assert.ok(d1.textFiles.burm);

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
          path: "public/assets/discourses/text/Aung Thu Kha/001_Ovada_Katha_21.9.2024_eng.txt",
          source: "local",
          url: "/assets/discourses/text/Aung%20Thu%20Kha/001_Ovada_Katha_21.9.2024_eng.txt",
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

  it("preserves all 12 Burmese mp3 recordings and 001-006 EN/VI wav recordings when merging local and GitHub entries", () => {
    const burmeseFilenames = [
      "(001) ဩဝါဒကထာ (21.9.2024).mp3",
      "(002) ဩဝါဒကထာ (27.11.2024).mp3",
      "(003) ဩဝါဒကထာ (4.4.2025).mp3",
      "(004) ဩဝါဒကထာ (20.7.2025).mp3",
      "(005) ဩဝါဒကထာ (21.8.2025).mp3",
      "(006) ဩဝါဒကထာ (22.9.2025).mp3",
      "(007) ဩဝါဒကထာ (20.11.2025).mp3",
      "(008) ဩဝါဒကထာ (21.12.2025 am).mp3",
      "(009) ဩဝါဒကထာ (24.1.2026 am).mp3",
      "(010) ဩဝါဒကထာ (25.2.2026 am).mp3",
      "(011) ဩဝါဒကထာ (23.6.2026 am).mp3",
      "(012) ဩဝါဒကထာ (24.7.2026 am).mp3",
    ];
    const wavStems = [
      "001_Ovada_Katha_21.9.2024",
      "002_Ovada_Katha_27.11.2024",
      "003_Ovada_Katha_4.4.2025",
      "004_Ovada_Katha_20.7.2025",
      "005_Ovada_Katha_21.8.2025",
      "006_Ovada_Katha_22.9.2025",
    ];

    const entries = [
      // Local text files (001-012)
      ...Array.from({ length: 12 }, (_, idx) => {
        const num = String(idx + 1).padStart(3, "0");
        return {
          path: `public/assets/discourses/text/Aung Thu Kha/${num}_Ovada_Katha_1.1.2025_viet.txt`,
          source: "local" as const,
          url: `/assets/discourses/text/Aung%20Thu%20Kha/${num}_Ovada_Katha_1.1.2025_viet.txt`,
        };
      }),
      // GitHub-only Burmese audio files (001-012)
      ...burmeseFilenames.map((name) => ({
        path: `public/assets/discourses/audio/Aung Thu Kha/3_burmese/${name}`,
        size: 42_000_000,
        source: "github" as const,
        url: `https://raw.githubusercontent.com/theartofnoting/dhamma_content/main/public/assets/discourses/audio/Aung%20Thu%20Kha/3_burmese/${encodeURIComponent(name)}`,
      })),
      // GitHub-only 001 EN/VI wav + local 002-006 EN/VI wav
      ...wavStems.flatMap((stem, idx) => [
        {
          path: `public/assets/discourses/audio/Aung Thu Kha/3_eng/${stem}_eng.wav`,
          size: idx === 0 ? 11_600_000 : 5_000_000,
          source: idx === 0 ? ("github" as const) : ("local" as const),
          url:
            idx === 0
              ? `https://raw.githubusercontent.com/theartofnoting/dhamma_content/main/public/assets/discourses/audio/Aung%20Thu%20Kha/3_eng/${stem}_eng.wav`
              : `/assets/discourses/audio/Aung%20Thu%20Kha/3_eng/${stem}_eng.wav`,
        },
        {
          path: `public/assets/discourses/audio/Aung Thu Kha/3_viet/${stem}_viet.wav`,
          size: idx === 0 ? 11_000_000 : 5_000_000,
          source: idx === 0 ? ("github" as const) : ("local" as const),
          url:
            idx === 0
              ? `https://raw.githubusercontent.com/theartofnoting/dhamma_content/main/public/assets/discourses/audio/Aung%20Thu%20Kha/3_viet/${stem}_viet.wav`
              : `/assets/discourses/audio/Aung%20Thu%20Kha/3_viet/${stem}_viet.wav`,
        },
      ]),
      // Uploaded editorial photo inside public/assets/aistudio must be ignored
      {
        path: "public/assets/aistudio/939650762_122154095133110394_851284189023134808_n_34067edc.jpg",
        source: "local" as const,
        url: "/assets/aistudio/939650762_122154095133110394_851284189023134808_n_34067edc.jpg",
      },
    ];

    const catalog = buildCatalogFromEntries(entries, "theartofnoting/dhamma_content");
    assert.equal(catalog.source, "merged");
    assert.equal(catalog.teachers.length, 1);
    const discourses = catalog.teachers[0].discourses;
    assert.equal(discourses.length, 12);

    let totalAudio = 0;
    for (const d of discourses) {
      assert.ok(d.audioFiles.burm, `Expected Burmese audio for discourse ${d.number}`);
      totalAudio += Object.keys(d.audioFiles).length;
    }
    assert.equal(totalAudio, 24);
    assert.ok(discourses[0].audioFiles.burm, "Discourse 001 must have Burmese audio");
    assert.ok(discourses[0].audioFiles.eng, "Discourse 001 must have English audio");
    assert.ok(discourses[0].audioFiles.viet, "Discourse 001 must have Vietnamese audio");
  });

  it("strictly separates public/assets/practice/** into practice collection with trilingual text and audio and zero bleed into discourses", () => {
    const entries = [
      {
        path: "public/assets/discourses/text/Aung Thu Kha/001_Ovada_Katha_21.9.2024_viet.txt",
        source: "local" as const,
        url: "/assets/discourses/text/Aung%20Thu%20Kha/001_Ovada_Katha_21.9.2024_viet.txt",
      },
      {
        path: "public/assets/practice/Ang_Thu_Kha/001_Aloke_Pay_Tayar_4.3.2025_burm.txt",
        source: "local" as const,
        url: "/assets/practice/Ang_Thu_Kha/001_Aloke_Pay_Tayar_4.3.2025_burm.txt",
      },
      {
        path: "public/assets/practice/Ang_Thu_Kha/001_Aloke_Pay_Tayar_4.3.2025_eng.txt",
        source: "local" as const,
        url: "/assets/practice/Ang_Thu_Kha/001_Aloke_Pay_Tayar_4.3.2025_eng.txt",
      },
      {
        path: "public/assets/practice/Ang_Thu_Kha/001_Aloke_Pay_Tayar_4.3.2025_viet.txt",
        source: "local" as const,
        url: "/assets/practice/Ang_Thu_Kha/001_Aloke_Pay_Tayar_4.3.2025_viet.txt",
      },
      {
        path: "public/assets/practice/Ang_Thu_Kha/001_Aloke_Pay_Tayar_4.3.2025_burm.mp3",
        size: 54_900_000,
        source: "github" as const,
        url: "https://raw.githubusercontent.com/theartofnoting/dhamma_content/main/public/assets/practice/Ang_Thu_Kha/001_Aloke_Pay_Tayar_4.3.2025_burm.mp3",
      },
      {
        path: "public/assets/practice/Ang_Thu_Kha/001_Aloke_Pay_Tayar_4.3.2025_eng.mp3",
        size: 47_300_000,
        source: "github" as const,
        url: "https://raw.githubusercontent.com/theartofnoting/dhamma_content/main/public/assets/practice/Ang_Thu_Kha/001_Aloke_Pay_Tayar_4.3.2025_eng.mp3",
      },
      {
        path: "public/assets/practice/Ang_Thu_Kha/001_Aloke_Pay_Tayar_4.3.2025_viet.mp3",
        size: 45_700_000,
        source: "github" as const,
        url: "https://raw.githubusercontent.com/theartofnoting/dhamma_content/main/public/assets/practice/Ang_Thu_Kha/001_Aloke_Pay_Tayar_4.3.2025_viet.mp3",
      },
    ];

    const catalog = buildCatalogFromEntries(entries, "theartofnoting/dhamma_content");
    const allItems = catalog.teachers.flatMap((t) => t.discourses);
    const discourses = allItems.filter((d) => d.collection === "discourses");
    const practiceGuides = allItems.filter((d) => d.collection === "practice");

    assert.equal(discourses.length, 1);
    assert.equal(discourses[0].slugTitle, "Ovada Katha");

    assert.equal(practiceGuides.length, 1);
    const guide = practiceGuides[0];
    assert.equal(guide.collection, "practice");
    assert.equal(guide.id, "practice::Ang Thu Kha::Ang Thu Kha::001");
    assert.equal(guide.lineage, "Ang Thu Kha");
    assert.equal(guide.number, "001");
    assert.equal(guide.slugTitle, "Aloke Pay Tayar");
    assert.equal(guide.dateRaw, "4.3.2025");
    assert.equal(guide.urlSlug, "ang-thu-kha/001");
    assert.ok(guide.textFiles.burm);
    assert.ok(guide.textFiles.eng);
    assert.ok(guide.textFiles.viet);
    assert.ok(guide.audioFiles.burm);
    assert.ok(guide.audioFiles.eng);
    assert.ok(guide.audioFiles.viet);

    assert.equal(
      buildLineageAssetPath({
        collection: "practice",
        lineageName: "Aung Thu Kha",
        sayadawName: "Thantitharra",
        baseFilename: "002_Walking_Meditation_10.5.2025",
        lang: "viet",
        extension: ".mp3",
      }),
      "public/assets/practice/Aung Thu Kha/Thantitharra_002_Walking_Meditation_10.5.2025_viet.mp3"
    );
  });

  it("supports Folder 1 dotted numbering (1.001..1.235) coexisting with Folder 3 (3.001..3.012) in Aung Thu Kha and sorts strictly numerically", () => {
    const parsed = parseBaseMetadata("1.001_Dhamma_Talk");
    assert.equal(parsed.number, "1.001");
    assert.equal(parsed.slugTitle, "Dhamma Talk");
    assert.equal(parsed.dateRaw, "");

    const entries = [
      {
        path: "public/assets/discourses/text/Aung Thu Kha/001_Ovada_Katha_21.9.2024_viet.txt",
        source: "local" as const,
        url: "/assets/discourses/text/Aung%20Thu%20Kha/001_Ovada_Katha_21.9.2024_viet.txt",
      },
      {
        path: "public/assets/discourses/text/Aung Thu Kha/012_Ovada_Katha_24.7.2026_viet.txt",
        source: "local" as const,
        url: "/assets/discourses/text/Aung%20Thu%20Kha/012_Ovada_Katha_24.7.2026_viet.txt",
      },
      {
        path: "public/assets/discourses/text/Aung Thu Kha/1.002_Dhamma_Talk_viet.txt",
        source: "local" as const,
        url: "/assets/discourses/text/Aung%20Thu%20Kha/1.002_Dhamma_Talk_viet.txt",
      },
      {
        path: "public/assets/discourses/text/Aung Thu Kha/1.001_Dhamma_Talk_viet.txt",
        source: "local" as const,
        url: "/assets/discourses/text/Aung%20Thu%20Kha/1.001_Dhamma_Talk_viet.txt",
      },
      {
        path: "public/assets/discourses/text/Aung Thu Kha/2.001_Naya_Katha_18.9.2024_viet.txt",
        source: "local" as const,
        url: "/assets/discourses/text/Aung%20Thu%20Kha/2.001_Naya_Katha_18.9.2024_viet.txt",
      },
      {
        path: "public/assets/discourses/audio/Aung Thu Kha/1_eng/1.001_Dhamma_Talk_eng.mp3",
        size: 1_200_000,
        source: "local" as const,
        url: "/assets/discourses/audio/Aung%20Thu%20Kha/1_eng/1.001_Dhamma_Talk_eng.mp3",
      },
      {
        path: "public/assets/discourses/audio/Aung Thu Kha/1_viet/1.001_Dhamma_Talk_viet.mp3",
        size: 1_100_000,
        source: "local" as const,
        url: "/assets/discourses/audio/Aung%20Thu%20Kha/1_viet/1.001_Dhamma_Talk_viet.mp3",
      },
    ];

    const catalog = buildCatalogFromEntries(entries, "owner/repo");
    assert.equal(catalog.teachers.length, 1);
    const discourses = catalog.teachers[0].discourses;
    assert.equal(discourses.length, 5);

    const talk1001 = discourses.find((d) => d.id === "Aung Thu Kha::Aung Thu Kha::1.001");
    assert.ok(talk1001, "Expected canonical ID Aung Thu Kha::Aung Thu Kha::1.001");
    assert.equal(talk1001.number, "1.001");
    assert.equal(talk1001.sayadaw, "Aung Thu Kha");
    assert.equal(talk1001.urlSlug, "aung-thu-kha/1-001");
    assert.ok(talk1001.textFiles.viet);
    assert.ok(talk1001.audioFiles.eng);
    assert.ok(talk1001.audioFiles.viet);

    const talk2001 = discourses.find((d) => d.id === "Aung Thu Kha::Aung Thu Kha::2.001");
    assert.ok(talk2001, "Expected canonical ID Aung Thu Kha::Aung Thu Kha::2.001");
    assert.equal(talk2001.number, "2.001");
    assert.equal(talk2001.dateRaw, "18.9.2024");
    assert.equal(talk2001.urlSlug, "aung-thu-kha/2-001");

    // Apply archive.json metadata overrides for 001 -> 3.001 and 012 -> 3.012, then sort
    const metaOverrides: Record<string, { number: string; lineage: string; sayadaw: string }> = {
      "Aung Thu Kha::Aung Thu Kha::001": {
        number: "3.001",
        lineage: "Aung Thu Kha Tradition",
        sayadaw: "Ven. Thantitharra",
      },
      "Aung Thu Kha::Aung Thu Kha::012": {
        number: "3.012",
        lineage: "Aung Thu Kha Tradition",
        sayadaw: "Ven. Thantitharra",
      },
      "Aung Thu Kha::Aung Thu Kha::1.001": {
        number: "1.001",
        lineage: "Aung Thu Kha Tradition",
        sayadaw: "Ven. Thantitharra",
      },
      "Aung Thu Kha::Aung Thu Kha::1.002": {
        number: "1.002",
        lineage: "Aung Thu Kha Tradition",
        sayadaw: "Ven. Thantitharra",
      },
      "Aung Thu Kha::Aung Thu Kha::2.001": {
        number: "2.001",
        lineage: "Aung Thu Kha Tradition",
        sayadaw: "Ven. Thantitharra",
      },
    };
    const mergedSorted = discourses
      .map((d) => mergeDiscourseWithMeta(d, metaOverrides[d.id]))
      .sort(compareDiscourseRecords);

    assert.deepEqual(
      mergedSorted.map((d) => d.number),
      ["1.001", "1.002", "2.001", "3.001", "3.012"]
    );
    assert.equal(findDiscourseByUrlParam(mergedSorted, "aung-thu-kha-tradition/1-001")?.id, talk1001.id);
    assert.equal(findDiscourseByUrlParam(mergedSorted, "aung-thu-kha-tradition/2-001")?.id, talk2001.id);
  });

  it("merges externalAudioUrls (e.g. public Google Drive Burmese MP3) without overwriting existing repo audio", () => {
    const catalog = buildCatalogFromEntries(
      [
        {
          path: "public/assets/discourses/text/Aung Thu Kha/1.005_Dhamma_Talk_burm.txt",
          source: "local",
          url: "/assets/discourses/text/Aung%20Thu%20Kha/1.005_Dhamma_Talk_burm.txt",
        },
        {
          path: "public/assets/discourses/audio/Aung Thu Kha/1_viet/1.005_Dhamma_Talk_viet.mp3",
          size: 450_000,
          source: "local",
          url: "/assets/discourses/audio/Aung%20Thu%20Kha/1_viet/1.005_Dhamma_Talk_viet.mp3",
        },
      ],
      "owner/repo"
    );

    const base = catalog.teachers[0].discourses[0];
    assert.equal(base.audioFiles.burm, undefined);

    const driveUrl =
      "https://drive.usercontent.google.com/download?id=1LbmQu1v48P-qYyXU6TTsV8ROH6aLAFvj&export=download&confirm=t";
    const merged = mergeDiscourseWithMeta(base, {
      number: "1.005",
      externalAudioUrls: {
        burm: driveUrl,
        viet: "https://example.com/should-not-overwrite-local.mp3",
      },
    });

    assert.ok(merged.audioFiles.burm, "Expected external Burmese audio stream to be attached");
    assert.equal(merged.audioFiles.burm.url, driveUrl);
    assert.equal(merged.audioFiles.burm.path, "");
    assert.equal(
      merged.audioFiles.viet?.url,
      "/assets/discourses/audio/Aung%20Thu%20Kha/1_viet/1.005_Dhamma_Talk_viet.mp3",
      "Existing local/repo audio must not be overwritten by externalAudioUrls"
    );
  });

  it("allows reassigning 1.xxx discourse Sayadaw from Ven. Thantitharra to Other while preserving externalAudioUrls", () => {
    const catalog = buildCatalogFromEntries(
      [
        {
          path: "public/assets/discourses/text/Aung Thu Kha/1.001_Dhamma_Talk_viet.txt",
          source: "local",
          url: "/assets/discourses/text/Aung%20Thu%20Kha/1.001_Dhamma_Talk_viet.txt",
        },
      ],
      "owner/repo"
    );

    const base = catalog.teachers[0].discourses[0];
    const driveUrl =
      "https://drive.usercontent.google.com/download?id=abc123&export=download&confirm=t";
    const merged = mergeDiscourseWithMeta(base, {
      lineage: "Aung Thu Kha Tradition",
      sayadaw: "Other",
      number: "1.001",
      slugTitle: "Dhamma Talk",
      externalAudioUrls: { burm: driveUrl },
    });

    assert.equal(merged.sayadaw, "Other");
    assert.equal(merged.teacher, "Other");
    assert.equal(merged.lineage, "Aung Thu Kha Tradition");
    assert.equal(merged.audioFiles.burm?.url, driveUrl);
    assert.equal(merged.urlSlug, "aung-thu-kha-tradition/1-001");
  });

  it("materializes external-audio-only discourses (e.g. Luang Por Pramote on Archive.org) without duplicating file-discovered items", () => {
    const catalog = buildCatalogFromEntries(
      [
        {
          path: "public/assets/discourses/text/Aung Thu Kha/1.001_Dhamma_Talk_viet.txt",
          source: "local",
          url: "/assets/discourses/text/Aung%20Thu%20Kha/1.001_Dhamma_Talk_viet.txt",
        },
      ],
      "owner/repo"
    );

    const discovered = catalog.teachers.flatMap((t) => t.discourses);
    const audioUrl =
      "https://archive.org/download/loi-day-su-ong-pramote-pamojjo-tieng-viet/01.%20H%C3%A0nh%20tr%C3%ACnh.mp3";

    const materialized = materializeDiscoursesWithMeta(
      discovered,
      {
        "Aung Thu Kha::Aung Thu Kha::1.001": {
          lineage: "Aung Thu Kha Tradition",
          sayadaw: "Ven. Aung Thu Kha",
          number: "1.001",
          slugTitle: "Dhamma Talk",
        },
        "Thai Forest::Luang Por Pramote::001": {
          lineage: "Thai Forest",
          sayadaw: "Luang Por Pramote",
          number: "001",
          slugTitle: "Hành trình đến sự giác ngộ",
          title: { vi: "Hành trình đến sự giác ngộ" },
          dateRaw: "29.4.2009",
          externalAudioUrls: { viet: audioUrl },
        },
        "Thai Forest::Luang Por Pramote::002": {
          lineage: "Thai Forest",
          sayadaw: "Luang Por Pramote",
          number: "002",
          slugTitle: "No Audio Entry",
        },
      },
      "discourses"
    );

    assert.equal(materialized.length, 2);
    const lp = materialized.find((d) => d.id === "Thai Forest::Luang Por Pramote::001");
    assert.ok(lp, "Expected Luang Por Pramote external-audio discourse to be synthesized");
    assert.equal(lp.lineage, "Thai Forest");
    assert.equal(lp.sayadaw, "Luang Por Pramote");
    assert.equal(lp.urlSlug, "thai-forest/001");
    assert.equal(lp.dateDisplayViet, "29 tháng 4, 2009");
    assert.equal(lp.audioFiles.viet?.url, audioUrl);
    assert.deepEqual(lp.textFiles, {});
    assert.equal(findDiscourseByUrlParam(materialized, "thai-forest/001")?.id, lp.id);

    const atk = materialized.find((d) => d.id === "Aung Thu Kha::Aung Thu Kha::1.001");
    assert.equal(atk?.sayadaw, "Ven. Aung Thu Kha");
  });

  it("builds unique teacher playlist slugs and resolves them from both profiles and discourses", () => {
    assert.equal(buildTeacherUrlSlug("Luang Por Pramote"), "luang-por-pramote");
    assert.equal(buildTeacherUrlSlug("Ven. Thantitharra"), "ven-thantitharra");
    assert.equal(buildTeacherUrlSlug("Ven. Aung Thu Kha"), "ven-aung-thu-kha");
    assert.equal(buildTeacherUrlSlug("Ven. Parami"), "ven-parami");

    const lineages = [
      { id: "aung-thu-kha", name: "Aung Thu Kha Tradition" },
      { id: "thai-forest", name: "Thai Forest" },
    ];
    const sayadaws = [
      { id: "aung-thu-kha-thantitharra", lineageId: "aung-thu-kha", name: "Ven. Thantitharra" },
      { id: "luang-por-pramote", lineageId: "thai-forest", name: "Luang Por Pramote" },
    ];
    const discourses = [
      { lineage: "Aung Thu Kha Tradition", sayadaw: "Ven. Aung Thu Kha" },
      { lineage: "Thai Forest", sayadaw: "Luang Por Pramote" },
    ];

    // Resolves configured Sayadaw by canonical slug
    const lp = resolveTeacherBySlug("luang-por-pramote", sayadaws, lineages, discourses);
    assert.deepEqual(lp, {
      sayadawName: "Luang Por Pramote",
      lineageName: "Thai Forest",
      slug: "luang-por-pramote",
    });

    // Resolves configured Sayadaw by legacy ID and normalizes canonical slug
    const thanti = resolveTeacherBySlug(
      "aung-thu-kha-thantitharra",
      sayadaws,
      lineages,
      discourses
    );
    assert.deepEqual(thanti, {
      sayadawName: "Ven. Thantitharra",
      lineageName: "Aung Thu Kha Tradition",
      slug: "ven-thantitharra",
    });

    // Resolves speaker discovered only in discourses
    const atk = resolveTeacherBySlug("ven-aung-thu-kha", sayadaws, lineages, discourses);
    assert.deepEqual(atk, {
      sayadawName: "Ven. Aung Thu Kha",
      lineageName: "Aung Thu Kha Tradition",
      slug: "ven-aung-thu-kha",
    });

    // Returns null for unknown slug
    assert.equal(resolveTeacherBySlug("nonexistent-teacher", sayadaws, lineages, discourses), null);
  });
});



describe("date-first nested teacher recordings", () => {
  const pathFor = (folder: string, stem: string, lang = "burm") =>
    `public/assets/discourses/text/MyayZin/${folder}/${stem}_${lang}.txt`;
  const entry = (path: string) => ({ path, url: "/" + path, source: "local" as const });

  it("keeps dates, teachers and multiple clips separate and joins matching audio metadata", () => {
    const files = [
      pathFor("Sayadaw_Kelasa", "02_08_26_Sayadaw_Kelasa"),
      pathFor("Sayadaw_Kelasa", "02_09_26_Sayadaw_Kelasa"),
      pathFor("Sayadaw_Kelasa", "17_08_26_Sayadaw_Kelasa_01"),
      pathFor("Sayadaw_Kelasa", "17_08_26_Sayadaw_Kelasa_02"),
      pathFor("Sayadaw_Kelasa", "17_08_26_Sayadaw_Kelasa_03"),
      pathFor("Sayadaw_U_Panna_Dipa", "25_08_26_Sayadaw_U_Panna_Dipa"),
      pathFor("Others", "25_08_26_Others"),
    ];
    const discovered = buildCatalogFromEntries(files.map(entry), "tests").teachers.flatMap(g => g.discourses);
    assert.equal(discovered.length, 7);
    assert.equal(new Set(discovered.map(d => d.id)).size, 7);
    assert.equal(new Set(discovered.map(d => d.urlSlug)).size, 7);
    const meta = Object.fromEntries(discovered.map(d => [d.id, {
      externalAudioUrls: { burm: `https://example.org/${d.number}.m4a` },
      transcriptLanguages: ["burm" as const]
    }]));
    const mixed = materializeDiscoursesWithMeta(discovered, meta);
    for (const d of mixed) {
      assert.equal(d.audioFiles.burm?.url, `https://example.org/${d.number}.m4a`);
      assert(d.textFiles.burm?.path);
      assert.equal(d.audioFiles.eng, undefined);
    }
    assert.equal(mixed.find(d=>d.number==="20260802-sayadaw-kelasa")?.dateRaw, "2.8.2026");
    assert.equal(mixed.find(d=>d.number==="20260902-sayadaw-kelasa")?.dateRaw, "2.9.2026");
    assert(mixed.some(d=>d.number==="20260817-sayadaw-kelasa-03"));
  });

  it("rejects invalid dates, wrong teacher folders and invalid clip numbers instead of day-only fallback", () => {
    const invalid = [
      pathFor("Sayadaw_Kelasa", "31_02_26_Sayadaw_Kelasa"),
      pathFor("Sayadaw_Kelasa", "02_08_26_Sayadaw_U_Panna_Dipa"),
      pathFor("Sayadaw_Kelasa", "17_08_26_Sayadaw_Kelasa_00"),
    ];
    assert.equal(buildCatalogFromEntries(invalid.map(entry), "tests").teachers.length, 0);
  });

  it("merges future languages for the same recording without duplicating the route", () => {
    const files = ["burm", "eng", "viet"].map(lang=>pathFor("Sayadaw_Kelasa", "02_08_26_Sayadaw_Kelasa",lang));
    const d=buildCatalogFromEntries(files.map(entry),"tests").teachers.flatMap(g=>g.discourses);
    assert.equal(d.length,1);
    assert.deepEqual(Object.keys(d[0].textFiles).sort(),["burm","eng","viet"]);
  });
});
