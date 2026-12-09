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
        },
      },
      tips: [],
      events: [],
      formTabs: [],
    });
    assert.equal(good.valid, true);
    assert.ok(good.archive);
    assert.equal(good.archive.discourseMeta["l1::s1::001"].number, "001");
    assert.equal(
      good.archive.discourseMeta["l1::s1::001"].title?.en,
      "Introductory Talk"
    );
  });
});
