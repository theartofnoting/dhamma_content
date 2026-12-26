import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  isSafeHttpUrl,
  normalizeGoogleFormUrl,
  validateAndSanitizeArchivePayload,
  validateSafeAssetRelativePath,
} from "./validation.ts";

describe("security validation helpers", () => {
  it("accepts only safe http/https URLs and rejects javascript/data protocols", () => {
    assert.equal(isSafeHttpUrl("https://example.org/book.pdf"), true);
    assert.equal(isSafeHttpUrl("http://example.org/guide"), true);
    assert.equal(isSafeHttpUrl("javascript:alert(1)"), false);
    assert.equal(
      isSafeHttpUrl("data:text/html,<script>alert(1)</script>"),
      false
    );
    assert.equal(isSafeHttpUrl("not a url"), false);
  });

  it("normalizes valid Google Forms URLs and rejects non-Google hosts", () => {
    const normalized = normalizeGoogleFormUrl(
      "https://docs.google.com/forms/d/e/1FAIpQLScExample/viewform"
    );
    assert.equal(normalized.valid, true);
    assert.ok(
      normalized.embedUrl.startsWith("https://docs.google.com/forms/d/e/")
    );
    assert.ok(normalized.embedUrl.includes("embedded=true"));

    assert.equal(
      normalizeGoogleFormUrl("https://evil.example.com/forms").valid,
      false
    );
    assert.equal(normalizeGoogleFormUrl("javascript:alert(1)").valid, false);
  });

  it("blocks path traversal, images overwrite, and disallowed extensions in asset paths", () => {
    assert.equal(
      validateSafeAssetRelativePath("public/assets/Lineage/Talk_eng.txt"),
      "public/assets/Lineage/Talk_eng.txt"
    );
    assert.equal(
      validateSafeAssetRelativePath("public/assets/Lineage/Talk_eng.m4a"),
      "public/assets/Lineage/Talk_eng.m4a"
    );
    assert.equal(validateSafeAssetRelativePath("../../etc/passwd"), null);
    assert.equal(
      validateSafeAssetRelativePath("public/assets/Lineage/evil.js"),
      null
    );
    assert.equal(
      validateSafeAssetRelativePath("public/assets/Lineage/.env"),
      null
    );
    assert.equal(
      validateSafeAssetRelativePath("public/assets/images/hero.jpg"),
      null
    );
  });

  it("rejects unsafe archive payloads containing javascript: URLs and accepts valid archives", () => {
    const bad = validateAndSanitizeArchivePayload({
      version: 2,
      lineages: [{ id: "l1", name: "Lineage 1", description: {} }],
      sayadaws: [
        {
          id: "s1",
          lineageId: "l1",
          name: "Teacher 1",
          bio: {},
          books: [
            {
              id: "b1",
              title: "Malicious",
              url: "javascript:alert(document.cookie)",
            },
          ],
        },
      ],
      discourseMeta: {},
      tips: [],
      events: [],
      formTabs: [],
    });
    assert.equal(bad.valid, false);

    const good = validateAndSanitizeArchivePayload({
      version: 2,
      lineages: [{ id: "l1", name: "Lineage 1", description: { en: "Desc" } }],
      sayadaws: [
        {
          id: "s1",
          lineageId: "l1",
          name: "Teacher 1",
          bio: { en: "Bio" },
          books: [
            {
              id: "b1",
              title: "Dhamma Guide",
              url: "https://example.org/dhamma.pdf",
            },
          ],
        },
      ],
      discourseMeta: {
        "l1::s1::001": {
          number: "001",
          slugTitle: "Intro Talk",
          dateRaw: "1.1.2026",
          title: { en: "Introductory Talk" },
          keywords: ["mindfulness"],
          topics: ["tho-dau", "no-such-topic", "tho-dau"],
        },
      },
      practiceMeta: {
        "practice::Ang Thu Kha::Ang Thu Kha::001": {
          number: "001",
          slugTitle: "Aloke Pay Tayar",
          dateRaw: "4.3.2025",
          title: {
            vi: "Hướng dẫn hành thiền",
            en: "Meditation Practice Instructions",
          },
          keywords: ["vipassana", "noting"],
        },
      },
      tips: [],
      events: [],
      formTabs: [],
    });
    assert.equal(good.valid, true);
    assert.ok(good.archive);
    assert.equal(good.archive.discourseMeta["l1::s1::001"].number, "001");
    assert.deepEqual(good.archive.discourseMeta["l1::s1::001"].topics, ["tho-dau"]);
    assert.equal(
      good.archive.discourseMeta["l1::s1::001"].title?.en,
      "Introductory Talk"
    );
    assert.equal(
      good.archive.practiceMeta?.["practice::Ang Thu Kha::Ang Thu Kha::001"]?.title?.vi,
      "Hướng dẫn hành thiền"
    );
    assert.equal(
      validateSafeAssetRelativePath("public/assets/practice/Ang_Thu_Kha/001_guide_eng.mp3"),
      "public/assets/practice/Ang_Thu_Kha/001_guide_eng.mp3"
    );
    assert.equal(
      validateSafeAssetRelativePath("public/assets/practice/visuals/vipassana_guide.png"),
      "public/assets/practice/visuals/vipassana_guide.png"
    );
    assert.equal(
      validateSafeAssetRelativePath("public/assets/discourses/evil.png"),
      null
    );
    assert.equal(
      validateSafeAssetRelativePath("public/assets/aistudio/photo.jpg"),
      null
    );
  });

  it("validates shared lineageId/sayadawId fields across tips, events, formTabs, and visualGuides", () => {
    const res = validateAndSanitizeArchivePayload({
      version: 2,
      lineages: [{ id: "lin-1", name: "Aung Thu Kha", description: {} }],
      sayadaws: [
        {
          id: "say-1",
          lineageId: "lin-1",
          name: "Aung Thu Kha Sayadaw",
          bio: {},
          books: [],
        },
      ],
      discourseMeta: {
        "a::b::001": {
          lineageId: "lin-1",
          sayadawId: "say-1",
          lineage: "Aung Thu Kha",
          sayadaw: "Aung Thu Kha Sayadaw",
        },
      },
      practiceMeta: {
        "practice::a::b::001": {
          lineageId: "lin-1",
          sayadawId: "say-1",
          lineage: "Aung Thu Kha",
          sayadaw: "Aung Thu Kha Sayadaw",
        },
      },
      tips: [
        {
          id: "tip-1",
          category: "Sitting",
          lineageId: "lin-1",
          sayadawId: "say-1",
          title: { vi: "Ghi nhận", en: "Noting" },
          body: { vi: "Nội dung" },
        },
      ],
      events: [
        {
          id: "ev-1",
          title: "Retreat",
          eventType: "Retreat Course",
          startDate: "2026-05-01",
          endDate: "2026-05-07",
          timeRange: "05:00 - 21:00",
          locationOrLink: "Online",
          lineageId: "lin-1",
          sayadawId: "say-1",
          teacher: "Aung Thu Kha Sayadaw",
          status: "Upcoming",
          description: "Desc",
        },
      ],
      formTabs: [
        {
          id: "form-1",
          label: "Register",
          description: "Sign up",
          rawUrl: "https://docs.google.com/forms/d/e/1FAIpQLScTest/viewform",
          embedUrl:
            "https://docs.google.com/forms/d/e/1FAIpQLScTest/viewform?embedded=true",
          heightPx: 720,
          lineageId: "lin-1",
          sayadawId: "say-1",
        },
      ],
      visualGuides: [
        {
          id: "vg-1",
          kind: "comic",
          title: { vi: "Minh họa hành thiền", en: "Vipassana Guide" },
          lineageId: "lin-1",
          sayadawId: "say-1",
          linkedRecordId: "practice::a::b::001",
          pdfUrl: "/assets/practice/visuals/comic_guide.pdf",
          panels: [
            {
              id: "p1",
              imageUrl: "/assets/practice/visuals/panel1.png",
              caption: { vi: "Khung 1" },
            },
            {
              id: "p2",
              imageUrl: "javascript:alert(1)",
            },
          ],
        },
        {
          id: "vg-2",
          kind: "infographic",
          title: { vi: "Bản tóm tắt" },
          pdfUrl: "javascript:alert(1)",
          panels: [
            {
              id: "p3",
              imageUrl: "/assets/practice/visuals/poster.webp",
            },
          ],
        },
      ],
    });

    assert.equal(res.valid, true);
    assert.ok(res.archive);
    assert.equal(res.archive.tips[0].lineageId, "lin-1");
    assert.equal(res.archive.events[0].sayadawId, "say-1");
    assert.equal(res.archive.formTabs[0].lineageId, "lin-1");
    assert.equal(res.archive.visualGuides?.length, 2);
    // Unsafe javascript: panel must be stripped cleanly
    assert.equal(res.archive.visualGuides?.[0].panels.length, 1);
    assert.equal(
      res.archive.visualGuides?.[0].panels[0].imageUrl,
      "/assets/practice/visuals/panel1.png"
    );
    assert.equal(
      res.archive.visualGuides?.[0].pdfUrl,
      "/assets/practice/visuals/comic_guide.pdf"
    );
    // Unsafe javascript: pdfUrl must be stripped cleanly
    assert.equal(res.archive.visualGuides?.[1].pdfUrl, undefined);

    // .pdf is allowed strictly inside public/assets/practice/visuals/
    assert.equal(
      validateSafeAssetRelativePath("public/assets/practice/visuals/dhamma_comic.pdf"),
      "public/assets/practice/visuals/dhamma_comic.pdf"
    );
    assert.equal(
      validateSafeAssetRelativePath("public/assets/discourses/dhamma_comic.pdf"),
      null
    );
  });
});




it("retains a valid lineage sort preference and drops unsupported values", () => {
  const result = validateAndSanitizeArchivePayload({
    version: 2,
    lineages: [
      {id:"dated", name:"Dated", description:{}, defaultDiscourseSort:"date-asc"},
      {id:"bad", name:"Other", description:{}, defaultDiscourseSort:"invalid"}
    ],
    sayadaws:[], discourseMeta:{}, tips:[], events:[], formTabs:[]
  });
  assert.equal(result.valid, true);
  assert.equal(result.archive?.lineages[0].defaultDiscourseSort, "date-asc");
  assert.equal(result.archive?.lineages[1].defaultDiscourseSort, undefined);
});
