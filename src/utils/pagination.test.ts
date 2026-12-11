import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getPageTokens, paginateItems } from "./pagination.ts";

describe("pagination helpers", () => {
  it("slices 12 discourses cleanly into 10 on page 1 and 2 on page 2", () => {
    const items = Array.from({ length: 12 }, (_, idx) => `item-${idx + 1}`);
    const p1 = paginateItems(items, 1, 10);
    assert.equal(p1.currentPage, 1);
    assert.equal(p1.totalPages, 2);
    assert.equal(p1.items.length, 10);
    assert.equal(p1.startIndex, 1);
    assert.equal(p1.endIndex, 10);
    assert.equal(p1.items[0], "item-1");
    assert.equal(p1.items[9], "item-10");

    const p2 = paginateItems(items, 2, 10);
    assert.equal(p2.currentPage, 2);
    assert.equal(p2.items.length, 2);
    assert.equal(p2.startIndex, 11);
    assert.equal(p2.endIndex, 12);
    assert.deepEqual(p2.items, ["item-11", "item-12"]);
  });

  it("clamps out-of-range page numbers and handles empty lists safely", () => {
    const items = ["a", "b", "c"];
    assert.equal(paginateItems(items, 99, 10).currentPage, 1);
    assert.equal(paginateItems(items, -5, 10).currentPage, 1);

    const empty = paginateItems([], 2, 10);
    assert.equal(empty.items.length, 0);
    assert.equal(empty.currentPage, 1);
    assert.equal(empty.totalPages, 1);
    assert.equal(empty.startIndex, 0);
    assert.equal(empty.endIndex, 0);
  });

  it("produces compact page tokens with ellipses for long catalogs", () => {
    assert.deepEqual(getPageTokens(1, 2), [1, 2]);
    assert.deepEqual(getPageTokens(1, 5), [1, 2, 3, 4, 5]);
    assert.deepEqual(getPageTokens(1, 10), [1, 2, "ellipsis", 10]);
    assert.deepEqual(getPageTokens(5, 10), [1, "ellipsis", 4, 5, 6, "ellipsis", 10]);
    assert.deepEqual(getPageTokens(10, 10), [1, "ellipsis", 9, 10]);
  });
});
