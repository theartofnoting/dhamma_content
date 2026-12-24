import assert from "node:assert/strict";
import test from "node:test";
import {
  assignLineageCovers,
  assignLineagePortraits,
  canonicalizeLineageName,
  canonicalizeSayadawName,
  isLegacyPlaceholderImage,
  LINEAGE_ARTWORK_ORDER,
  resolveLineageCardAction,
  type LineageArtworkKey,
} from "./lineageHelpers";

const MOCK_ARTWORK: Record<LineageArtworkKey, string> = {
  "bodhi-sky": "/img/bodhi-sky.jpg",
  "forest-walkway": "/img/forest-walkway.jpg",
  "stupa-mist": "/img/stupa-mist.jpg",
  "lotus-minimal": "/img/lotus-minimal.jpg",
  "alms-bowl": "/img/alms-bowl.jpg",
  "pali-study": "/img/pali-study.jpg",
  "bodhi-morning": "/img/bodhi-morning.jpg",
};

test("assignLineagePortraits gives all 7 archive teachers distinct daylight images", () => {
  const teachers = [
    {
      id: "ven-parami",
      name: "Ven. Parami",
      lineageName: "Mogok Tradition",
      portraitImage: "/assets/images/sayadaw_abhidhamma_manuscript_1795114132795.jpg",
    },
    {
      id: "aung-thu-kha-thantitharra",
      name: "Ven. Thantitharra",
      lineageName: "Aung Thu Kha Tradition",
    },
    {
      id: "ven-aung-thu-kha",
      name: "Ven. Aung Thu Kha",
      lineageName: "Aung Thu Kha Tradition",
    },
    {
      id: "sayadaw-mxfs2rjv-kbmdcn",
      name: "U Kelasa",
      lineageName: "Myay Zin Tradition",
    },
    {
      id: "sayadaw-mxfs3qz2-5dzctt",
      name: "Pannadipa",
      lineageName: "Myay Zin Tradition",
    },
    {
      id: "sayadaw-mxfs5uhs-iprtru",
      name: "Thae Inn Gu",
      lineageName: "Thae Inn Gu Tradition",
    },
    {
      id: "luang-por-pramote",
      name: "Luang Por Pramote",
      lineageName: "Thai Forest",
    },
  ];

  const portraits = assignLineagePortraits(teachers, MOCK_ARTWORK);
  const values = teachers.map((t) => portraits.get(t.id));

  assert.equal(values.length, LINEAGE_ARTWORK_ORDER.length);
  assert.equal(new Set(values).size, teachers.length);
  assert.notEqual(
    portraits.get("luang-por-pramote"),
    portraits.get("ven-parami")
  );
  assert.notEqual(
    portraits.get("luang-por-pramote"),
    portraits.get("sayadaw-mxfs2rjv-kbmdcn")
  );
  assert.notEqual(
    portraits.get("ven-parami"),
    portraits.get("sayadaw-mxfs2rjv-kbmdcn")
  );
  assert.equal(portraits.get("luang-por-pramote"), "/img/forest-walkway.jpg");
  assert.equal(portraits.get("ven-parami"), "/img/lotus-minimal.jpg");
  assert.equal(portraits.get("sayadaw-mxfs2rjv-kbmdcn"), "/img/alms-bowl.jpg");
});

test("assignLineagePortraits preserves custom uploaded teacher portraits", () => {
  const portraits = assignLineagePortraits(
    [
      {
        id: "custom-1",
        name: "Ven. Custom",
        portraitImage: "/assets/images/custom_teacher.jpg",
      },
      {
        id: "luang-por-pramote",
        name: "Luang Por Pramote",
      },
    ],
    MOCK_ARTWORK,
    (raw) => `https://example.com${raw}`
  );

  assert.equal(
    portraits.get("custom-1"),
    "https://example.com/assets/images/custom_teacher.jpg"
  );
  assert.equal(portraits.get("luang-por-pramote"), "/img/forest-walkway.jpg");
});

test("assignLineagePortraits avoids duplicate artwork for new unknown teachers up to pool size", () => {
  const unknownTeachers = Array.from({ length: 7 }, (_, i) => ({
    id: `teacher-${i}`,
    name: `Sayadaw ${i}`,
  }));
  const portraits = assignLineagePortraits(unknownTeachers, MOCK_ARTWORK);
  assert.equal(new Set(portraits.values()).size, 7);
});

test("isLegacyPlaceholderImage flags empty and legacy placeholder paths only", () => {
  assert.equal(isLegacyPlaceholderImage(undefined), true);
  assert.equal(isLegacyPlaceholderImage("   "), true);
  assert.equal(
    isLegacyPlaceholderImage("/assets/images/sayadaw_abhidhamma_manuscript_1795114132795.jpg"),
    true
  );
  assert.equal(
    isLegacyPlaceholderImage("/assets/images/real_sayadaw_portrait.jpg"),
    false
  );
});

test("resolveLineageCardAction opens teacher page directly when discourses exist", () => {
  assert.equal(
    resolveLineageCardAction({
      discourseCount: 22,
      practiceGuideCount: 0,
      hasPracticeHandler: true,
    }),
    "open-teacher"
  );
  assert.equal(
    resolveLineageCardAction({
      discourseCount: 0,
      practiceGuideCount: 3,
      hasPracticeHandler: true,
    }),
    "open-practice"
  );
  assert.equal(
    resolveLineageCardAction({
      discourseCount: 0,
      practiceGuideCount: 0,
      hasPracticeHandler: true,
    }),
    "scroll-spotlight"
  );
});

test("assignLineageCovers gives all 6 meditation lineages distinct daylight photography", () => {
  const lineages = [
    { id: "aung-thu-kha", name: "Aung Thu Kha Tradition", coverImage: "/assets/images/sayadaw_vipassana_hall_1795114134497.jpg" },
    { id: "mogok-tradition", name: "Mogok Tradition" },
    { id: "mahasi-tradition", name: "Mahāsi Tradition" },
    { id: "myay-zin", name: "Myay Zin Tradition" },
    { id: "thae-inn-gu", name: "Thae Inn Gu Tradition" },
    { id: "thai-forest", name: "Thai Forest" },
  ];

  const covers = assignLineageCovers(lineages, MOCK_ARTWORK);
  const urls = lineages.map((l) => covers.get(l.id));
  assert.equal(new Set(urls).size, 6);
  assert.equal(covers.get("aung-thu-kha"), "/img/bodhi-sky.jpg");
  assert.equal(covers.get("thai-forest"), "/img/forest-walkway.jpg");
  assert.equal(covers.get("myay-zin"), "/img/stupa-mist.jpg");
  assert.equal(covers.get("mogok-tradition"), "/img/lotus-minimal.jpg");
  assert.equal(covers.get("mahasi-tradition"), "/img/pali-study.jpg");
  assert.equal(covers.get("thae-inn-gu"), "/img/bodhi-morning.jpg");
});

test("canonicalizeLineageName and canonicalizeSayadawName collapse folder defaults cleanly", () => {
  const lineages = [
    { name: "Aung Thu Kha Tradition" },
    { name: "Myay Zin Tradition" },
    { name: "Thai Forest" },
  ];
  const sayadaws = [
    { name: "Ven. Thantitharra", lineageId: "aung-thu-kha" },
    { name: "Ven. Aung Thu Kha", lineageId: "aung-thu-kha" },
  ];

  assert.equal(canonicalizeLineageName("Aung Thu Kha", lineages), "Aung Thu Kha Tradition");
  assert.equal(canonicalizeLineageName("MyayZin", lineages), "Myay Zin Tradition");
  assert.equal(canonicalizeLineageName("Thai Forest", lineages), "Thai Forest");
  assert.equal(
    canonicalizeSayadawName("Aung Thu Kha", "aung-thu-kha", sayadaws),
    "Ven. Aung Thu Kha"
  );
  assert.equal(
    canonicalizeSayadawName("Ven. Thantitharra", "aung-thu-kha", sayadaws),
    "Ven. Thantitharra"
  );
});
