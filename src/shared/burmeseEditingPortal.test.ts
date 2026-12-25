import assert from "node:assert/strict";
import test from "node:test";
import {
  buildBurmeseEditingPath,
  buildEditingHierarchy,
  findEditingPath,
  parseBurmeseDraftSegments,
  parseBurmeseEditingRoute,
  replaceSegmentBodies,
  resolveEditingHierarchyRoute,
} from "./burmeseEditingPortal";
import type { DiscourseRecord } from "../data/lectures";

test("parseBurmeseEditingRoute and buildBurmeseEditingPath handle all 4 hierarchy levels", () => {
  assert.deepEqual(parseBurmeseEditingRoute("burmese_editing"), {
    lineage: null,
    sayadaw: null,
    discourse: null,
  });
  assert.deepEqual(parseBurmeseEditingRoute("burmese_editing/MyayZin"), {
    lineage: "MyayZin",
    sayadaw: null,
    discourse: null,
  });
  assert.deepEqual(
    parseBurmeseEditingRoute("burmese_editing/MyayZin/Sayadaw_Kelasa"),
    {
      lineage: "MyayZin",
      sayadaw: "Sayadaw_Kelasa",
      discourse: null,
    }
  );
  assert.deepEqual(
    parseBurmeseEditingRoute(
      "burmese_editing/MyayZin/Sayadaw_Kelasa/02_08_26_Sayadaw_Kelasa_burm.txt"
    ),
    {
      lineage: "MyayZin",
      sayadaw: "Sayadaw_Kelasa",
      discourse: "02_08_26_Sayadaw_Kelasa_burm.txt",
    }
  );
  assert.equal(parseBurmeseEditingRoute("discourses"), null);
  assert.equal(parseBurmeseEditingRoute("proofreading"), null);
  for (const prefix of ["proofread", "proof_read", "burmese_editing"]) {
    assert.deepEqual(
      parseBurmeseEditingRoute(`/${prefix}/a/b/c/`),
      { lineage: "a", sayadaw: "b", discourse: "c" },
      prefix
    );
  }

  assert.equal(
    buildBurmeseEditingPath({
      lineage: "MyayZin",
      sayadaw: "Sayadaw_Kelasa",
      discourse: "02_08_26_Sayadaw_Kelasa_burm.txt",
    }),
    "/proofread/MyayZin/Sayadaw_Kelasa/02_08_26_Sayadaw_Kelasa_burm.txt"
  );
});

test("parseBurmeseDraftSegments reads both transcript formats", () => {
  const drafts = parseBurmeseDraftSegments(
    "[P001] [Speaker 1 / Speaker 2 - mixed] တစ်မျိုး\n\n[P008] [uncertain] ချမ်းသာ"
  );
  assert.equal(drafts.length, 2);
  assert.equal(drafts[0].paragraphTag, "P001");
  assert.equal(drafts[0].speakerTag, "Speaker 1 / Speaker 2 - mixed");
  assert.equal(drafts[1].speakerTag, "uncertain");

  const timed = parseBurmeseDraftSegments(
    "[00:12] နမော တဿ ဘဂဝတော\n\n[01:05:10] အရဟတော သမ္မာသမ္ဗုဒ္ဓဿ"
  );
  assert.equal(timed[0].seconds, 12);
  assert.equal(timed[1].timestamp, "01:05:10");
  assert.equal(timed[1].seconds, 3910);
});

test("replaceSegmentBodies touches only the edited bodies", () => {
  const raw =
    "\uFEFF<!-- note -->\r\n[P001] [Speaker 1]  က ခ  \r\n\r\nplain ခ\r\n[00:12] ဂ ခ\r\n";
  const segs = parseBurmeseDraftSegments(raw);
  assert.deepEqual(segs.map((s) => s.text), ["က ခ", "plain ခ", "ဂ ခ"]);
  assert.equal(replaceSegmentBodies(raw, segs, new Map()), raw);
  assert.equal(
    replaceSegmentBodies(raw, segs, new Map([[0, "က ဃ"], [1, "plain ဃ"]])),
    "\uFEFF<!-- note -->\r\n[P001] [Speaker 1]  က ဃ  \r\n\r\nplain ဃ\r\n[00:12] ဂ ခ\r\n"
  );
});

test("buildEditingHierarchy and resolveEditingHierarchyRoute follow archive.json names, canonical slugs, and legacy aliases", () => {
  const baseFields = {
    dateRaw: "",
    dateDisplayEng: "",
    dateDisplayViet: "",
    dateDisplayMy: "",
    keywords: [] as string[],
  };
  const sampleRecords: DiscourseRecord[] = [
    {
      ...baseFields,
      id: "MyayZin::20260802-sayadaw-kelasa",
      collection: "discourses",
      lineage: "Myay Zin Tradition",
      sayadaw: "U Kelasa",
      teacher: "U Kelasa",
      number: "20260802-sayadaw-kelasa",
      baseFilename: "02_08_26_Sayadaw_Kelasa",
      slugTitle: "Sayadaw U Kelasa — 02/08/2026",
      urlSlug: "myay-zin-tradition/20260802-sayadaw-kelasa",
      customTitle: {
        vi: "Sayadaw U Kelasa — 02/08/2026",
        en: "Sayadaw U Kelasa — 02/08/2026",
        my: "ဆရာတော် ဦးကေလာသ — 02/08/2026",
      },
      textFiles: {
        burm: {
          filename: "02_08_26_Sayadaw_Kelasa_burm.txt",
          path: "public/assets/discourses/text/MyayZin/Sayadaw_Kelasa/02_08_26_Sayadaw_Kelasa_burm.txt",
          url: "/assets/discourses/text/MyayZin/Sayadaw_Kelasa/02_08_26_Sayadaw_Kelasa_burm.txt",
          source: "local",
        },
      },
      audioFiles: {
        burm: {
          filename: "02_08_26_Sayadaw_Kelasa_burm.m4a",
          path: "",
          url: "https://archive.org/download/theartofnoting-myay-zin/02_08_26_Sayadaw_Kelasa_burm.m4a",
          size: 0,
          source: "local",
        },
      },
    },
    {
      ...baseFields,
      id: "AungThuKha::3-001",
      collection: "discourses",
      lineage: "Aung Thu Kha Tradition",
      sayadaw: "Ven. Thantitharra",
      teacher: "Ven. Thantitharra",
      number: "3-001",
      baseFilename: "3.001_Sample",
      slugTitle: "Sample Aung Thu Kha Talk",
      urlSlug: "aung-thu-kha-tradition/3-001",
      customTitle: {
        vi: "Pháp thoại mẫu 3.001",
        my: "နမူနာတရားတော်",
      },
      textFiles: {
        burm: {
          filename: "3.001_Sample_burm.txt",
          path: "public/assets/discourses/text/AungThuKha/3.001_Sample_burm.txt",
          url: "/assets/discourses/text/AungThuKha/3.001_Sample_burm.txt",
          source: "local",
        },
        viet: {
          filename: "3.001_Sample_viet.txt",
          path: "public/assets/discourses/text/AungThuKha/3.001_Sample_viet.txt",
          url: "/assets/discourses/text/AungThuKha/3.001_Sample_viet.txt",
          source: "local",
        },
      },
      audioFiles: {},
    },
    {
      ...baseFields,
      id: "Aung Thu Kha::Aung Thu Kha::4.001",
      collection: "discourses",
      lineage: "Aung Thu Kha",
      sayadaw: "Aung Thu Kha",
      teacher: "Aung Thu Kha",
      number: "4.001",
      baseFilename: "4.001_Kilesa_Thone_Myo",
      slugTitle: "Kilesa Thone Myo",
      urlSlug: "aung-thu-kha/4-001",
      textFiles: {
        burm: {
          filename: "4.001_Kilesa_Thone_Myo_burm.txt",
          path: "public/assets/discourses/text/Aung Thu Kha/4.001_Kilesa_Thone_Myo_burm.txt",
          url: "/assets/discourses/text/Aung%20Thu%20Kha/4.001_Kilesa_Thone_Myo_burm.txt",
          source: "local",
        },
        viet: {
          filename: "4.001_Kilesa_Thone_Myo_viet.txt",
          path: "public/assets/discourses/text/Aung Thu Kha/4.001_Kilesa_Thone_Myo_viet.txt",
          url: "/assets/discourses/text/Aung%20Thu%20Kha/4.001_Kilesa_Thone_Myo_viet.txt",
          source: "local",
        },
      },
      audioFiles: {},
    },
    {
      ...baseFields,
      id: "MyayZin::audio-only-no-burm-text",
      collection: "discourses",
      lineage: "Myay Zin Tradition",
      sayadaw: "U Kelasa",
      teacher: "U Kelasa",
      number: "20260803-sayadaw-kelasa",
      baseFilename: "03_08_26_Sayadaw_Kelasa",
      slugTitle: "Audio Only Talk",
      urlSlug: "myay-zin-tradition/20260803-sayadaw-kelasa",
      textFiles: {},
      audioFiles: {},
    },
  ];

  const hierarchy = buildEditingHierarchy(
    sampleRecords,
    [
      { name: "Aung Thu Kha Tradition" },
      { name: "Myay Zin Tradition" },
    ],
    [
      { name: "Ven. Thantitharra" },
      { name: "Ven. Aung Thu Kha" },
      { name: "U Kelasa" },
    ]
  );

  // The lineage with an untranslated Burmese draft comes first, skipping audio-only talks without Burmese text
  // And folder-default "Aung Thu Kha" merges cleanly into archive.json "Aung Thu Kha Tradition" -> "Ven. Aung Thu Kha"
  assert.equal(hierarchy.length, 2);
  assert.equal(hierarchy[0].label, "Myay Zin Tradition");
  assert.equal(hierarchy[0].slug, "myay-zin-tradition");
  assert.equal(hierarchy[0].editableCount, 1);
  assert.equal(hierarchy[0].totalCount, 2);
  assert.equal(hierarchy[0].sayadaws[0].label, "U Kelasa");
  assert.equal(hierarchy[0].sayadaws[0].slug, "u-kelasa");
  assert.equal(hierarchy[0].sayadaws[0].discourses[0].slug, "20260802-sayadaw-kelasa");
  assert.equal(hierarchy[0].sayadaws[0].discourses[0].numberBadge, "02.08.26");
  assert.equal(hierarchy[1].label, "Aung Thu Kha Tradition");
  assert.equal(hierarchy[1].slug, "aung-thu-kha-tradition");
  assert.equal(hierarchy[1].editableCount, 2);
  assert.deepEqual(
    hierarchy[1].sayadaws.map((s) => s.label),
    ["Ven. Thantitharra", "Ven. Aung Thu Kha"]
  );

  // Canonical archive.json slug resolution
  const canonical = resolveEditingHierarchyRoute(hierarchy, {
    lineage: "myay-zin-tradition",
    sayadaw: "u-kelasa",
    discourse: "20260802-sayadaw-kelasa",
  });
  assert.equal(canonical.lineage?.label, "Myay Zin Tradition");
  assert.equal(canonical.sayadaw?.label, "U Kelasa");
  assert.equal(canonical.discourse?.label, "Sayadaw U Kelasa — 02/08/2026");

  // Legacy URL alias resolution (old MyayZin / Sayadaw_Kelasa / filename links)
  const legacy = resolveEditingHierarchyRoute(hierarchy, {
    lineage: "MyayZin",
    sayadaw: "Sayadaw_Kelasa",
    discourse: "02_08_26_Sayadaw_Kelasa_burm.txt",
  });
  assert.equal(legacy.lineage?.slug, "myay-zin-tradition");
  assert.equal(legacy.sayadaw?.slug, "u-kelasa");
  assert.equal(legacy.discourse?.slug, "20260802-sayadaw-kelasa");
});


test("findEditingPath opens the talk behind a reader link and falls back to the start page", () => {
  const record = {
    id: "x",
    collection: "practice",
    urlSlug: "aung-thu-kha-tradition/001",
    lineage: "Aung Thu Kha Tradition",
    sayadaw: "Ven. Thantitharra",
    number: "001",
    baseFilename: "001_Aloke",
    slugTitle: "Aloke",
    dateRaw: "",
    keywords: [],
    textFiles: { burm: { path: "p_burm.txt", url: "/p_burm.txt", filename: "p_burm.txt", size: 1, source: "local" } },
    audioFiles: {},
  } as unknown as DiscourseRecord;
  const hierarchy = buildEditingHierarchy([record]);
  assert.equal(
    findEditingPath(hierarchy, "aung-thu-kha-tradition/001"),
    "/proofread/aung-thu-kha-tradition/ven-thantitharra/001"
  );
  assert.equal(findEditingPath(hierarchy, "missing"), "/proofread");
});
