import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  MAX_WARNING_LENGTH,
  sanitizeBookWarnings,
  warningFingerprint,
} from "./bookWarnings";
import { validateAndSanitizeArchivePayload } from "./validation";

describe("book warnings", () => {
  it("keeps valid warnings and trims their text", () => {
    assert.deepEqual(
      sanitizeBookWarnings([{ bookId: "sach-a", text: { vi: " Chú ý ", en: "", fr: "x" } }]),
      [{ bookId: "sach-a", text: { vi: "Chú ý" } }]
    );
  });

  it("drops bad ids, empty text and wrong shapes", () => {
    for (const raw of [
      undefined, {}, "x", [null], [{ bookId: "../a", text: { vi: "x" } }],
      [{ bookId: "a", text: { vi: "  " } }], [{ bookId: "a", text: "x" }], [{ text: { vi: "x" } }],
    ]) assert.deepEqual(sanitizeBookWarnings(raw), []);
  });

  it("keeps the last warning of a book and limits its length", () => {
    const result = sanitizeBookWarnings([
      { bookId: "a", text: { vi: "cũ" } },
      { bookId: "a", text: { vi: "x".repeat(MAX_WARNING_LENGTH + 5) } },
    ]);
    assert.equal(result.length, 1);
    assert.equal(result[0].text.vi?.length, MAX_WARNING_LENGTH);
  });

  it("asks again only when the wording changes", () => {
    const first = warningFingerprint({ bookId: "a", text: { vi: "một", en: "one" } });
    assert.equal(first, warningFingerprint({ bookId: "a", text: { en: "one", vi: "một" } }));
    assert.notEqual(first, warningFingerprint({ bookId: "a", text: { vi: "một", en: "two" } }));
    assert.notEqual(
      warningFingerprint({ bookId: "a", text: { vi: "x" } }),
      warningFingerprint({ bookId: "a", text: { en: "x" } })
    );
  });

  it("survives an admin save", () => {
    const bookWarnings = [{ bookId: "sach-a", text: { vi: "Chú ý" } }];
    const result = validateAndSanitizeArchivePayload({
      lineages: [], sayadaws: [], tips: [], events: [], formTabs: [], bookWarnings,
    });
    assert.deepEqual(result.archive?.bookWarnings, bookWarnings);
  });
});
