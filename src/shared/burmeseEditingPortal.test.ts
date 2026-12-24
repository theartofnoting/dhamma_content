import assert from "node:assert/strict";
import test from "node:test";
import {
  applySuggestionToText,
  buildBurmeseEditingPath,
  buildCorrectionJsonlLines,
  buildDiffPreviewLines,
  buildEditingHierarchy,
  DEMO_KELASA_EXCERPT_RAW,
  detectRepeatedPhraseSuggestions,
  findAutoFixCandidates,
  MYAYZIN_DRAFT_FILES,
  parseBurmeseDraftSegments,
  parseBurmeseEditingRoute,
  resolveEditingHierarchyRoute,
  serializeBurmeseDraftSegments,
  splitSegmentIntoRuns,
  type TextSuggestion,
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

  assert.equal(
    buildBurmeseEditingPath({
      lineage: "MyayZin",
      sayadaw: "Sayadaw_Kelasa",
      discourse: "02_08_26_Sayadaw_Kelasa_burm.txt",
    }),
    "/burmese_editing/MyayZin/Sayadaw_Kelasa/02_08_26_Sayadaw_Kelasa_burm.txt"
  );
});

test("parseBurmeseDraftSegments and serializeBurmeseDraftSegments preserve [P001] [Speaker] format and [MM:SS] format", () => {
  const myayZinSegs = parseBurmeseDraftSegments(DEMO_KELASA_EXCERPT_RAW);
  assert.equal(myayZinSegs.length, 10);
  assert.equal(myayZinSegs[0].paragraphTag, "P001");
  assert.equal(myayZinSegs[0].speakerTag, "Speaker 1 / Speaker 2 - mixed");
  assert.equal(myayZinSegs[7].speakerTag, "uncertain");

  const roundTrip = serializeBurmeseDraftSegments(myayZinSegs);
  assert.ok(roundTrip.startsWith("[P001] [Speaker 1 / Speaker 2 - mixed] "));
  assert.ok(roundTrip.includes("[P008] [uncertain] "));

  const tsSegs = parseBurmeseDraftSegments(
    "[00:12] နမော တဿ ဘဂဝတော\n\n[01:05:10] အရဟတော သမ္မာသမ္ဗုဒ္ဓဿ"
  );
  assert.equal(tsSegs.length, 2);
  assert.equal(tsSegs[0].timestamp, "00:12");
  assert.equal(tsSegs[0].seconds, 12);
  assert.equal(tsSegs[1].timestamp, "01:05:10");
  assert.equal(tsSegs[1].seconds, 3910);
});

test("splitSegmentIntoRuns renders non-overlapping pending Track-Changes inline runs", () => {
  const text = "လက်မိုးအထက် လက်မိုးအထက် နှုတ်ကင်းရာသည် ငါးဖြာအကျိုး";
  const suggestions: TextSuggestion[] = [
    {
      id: "s1",
      segmentIndex: 0,
      anchorTag: "P001",
      wrongText: "နှုတ်ကင်းရာသည်",
      rightText: "လွတ်ကင်းရာသည်",
      comment: "ASR mistake",
      errorType: "homophone",
      author: "Yogi",
      status: "pending",
      createdAt: "2026-12-23T00:00:00Z",
    },
    {
      id: "s2",
      segmentIndex: 0,
      anchorTag: "P001",
      wrongText: "လက်မိုးအထက် လက်မိုးအထက်",
      rightText: "လက်မိုးအထက်",
      comment: "Repeated",
      errorType: "asr_repetition",
      author: "Yogi",
      status: "accepted", // accepted items must NOT show as pending strikethrough
      createdAt: "2026-12-23T00:00:00Z",
    },
  ];

  const runs = splitSegmentIntoRuns(text, suggestions);
  assert.equal(runs.length, 3);
  assert.equal(runs[0].kind, "plain");
  assert.equal(runs[1].kind, "suggestion");
  if (runs[1].kind === "suggestion") {
    assert.equal(runs[1].text, "နှုတ်ကင်းရာသည်");
    assert.equal(runs[1].suggestion.rightText, "လွတ်ကင်းရာသည်");
  }
  assert.equal(runs[2].kind, "plain");
});

test("detectRepeatedPhraseSuggestions finds real adjacent Burmese ASR repetitions in Kelasa excerpt", () => {
  const segs = parseBurmeseDraftSegments(DEMO_KELASA_EXCERPT_RAW);
  const repeats = detectRepeatedPhraseSuggestions(segs);
  assert.ok(repeats.length >= 4);
  assert.ok(
    repeats.some((r) => r.wrongText === "လက်မိုးအထက် လက်မိုးအထက်" && r.rightText === "လက်မိုးအထက်")
  );
  assert.ok(
    repeats.some((r) => r.wrongText === "ဘဝရောက်ရောက် ဘဝရောက်ရောက်" && r.rightText === "ဘဝရောက်ရောက်")
  );
});

test("findAutoFixCandidates mines safe rules from accepted/promoted suggestions and applies cleanly", () => {
  const segs = parseBurmeseDraftSegments(
    "[P001] [Speaker 1] ရှိခိုးပေကား လွတ်ကင်းရာသည်\n\n[P002] [Speaker 1] အခြားနေရာ ရှိခိုးပေကား ရှိသည်။"
  );
  const accepted: TextSuggestion[] = [
    {
      id: "r1",
      segmentIndex: 0,
      anchorTag: "P001",
      wrongText: "ရှိခိုးပေကား",
      rightText: "ရှိခိုးပေက",
      comment: "Standard ending",
      errorType: "spelling",
      author: "Reviewer",
      status: "accepted",
      createdAt: "2026-12-23T00:00:00Z",
      promoteToRule: true,
    },
  ];
  const candidates = findAutoFixCandidates(segs, accepted);
  assert.equal(candidates.length, 2);

  const patched = applySuggestionToText(
    segs[1].text,
    candidates[1].wrongText,
    candidates[1].rightText
  );
  assert.equal(patched, "အခြားနေရာ ရှိခိုးပေက ရှိသည်။");

  const updatedSegs = segs.map((s, idx) => (idx === 1 ? { ...s, text: patched } : s));
  const diffs = buildDiffPreviewLines(updatedSegs);
  assert.equal(diffs.length, 1);
  assert.equal(diffs[0].anchorTag, "P002");

  const jsonl = buildCorrectionJsonlLines(accepted, {
    lineage: "MyayZin",
    sayadaw: "Sayadaw_Kelasa",
    filename: "02_08_26_Sayadaw_Kelasa_burm.txt",
    targetFilePath:
      "public/assets/discourses/text/MyayZin/Sayadaw_Kelasa/02_08_26_Sayadaw_Kelasa_burm.txt",
  });
  const parsed = JSON.parse(jsonl);
  assert.equal(parsed.phraseChange.misheard, "ရှိခိုးပေကား");
  assert.equal(parsed.phraseChange.corrected, "ရှိခိုးပေက");
  assert.equal(parsed.timestamp, "P001");
  assert.equal(parsed.status, "live");
});

test("all 15 MYAYZIN_DRAFT_FILES map to unique Archive.org M4A audio URLs", () => {
  assert.equal(MYAYZIN_DRAFT_FILES.length, 15);
  const seen = new Set<string>();
  for (const file of MYAYZIN_DRAFT_FILES) {
    assert.ok(
      file.audioUrl.startsWith("https://archive.org/download/theartofnoting-myay-zin/"),
      `Unexpected audio URL for ${file.filename}: ${file.audioUrl}`
    );
    assert.ok(file.audioUrl.endsWith(".m4a"), `Expected .m4a URL for ${file.filename}`);
    assert.ok(!seen.has(file.audioUrl), `Duplicate audio URL for ${file.filename}`);
    seen.add(file.audioUrl);
  }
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

  // Myay Zin Tradition stays pinned at top for active editing, skipping audio-only talks without Burmese text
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

