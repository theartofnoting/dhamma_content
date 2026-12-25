import assert from "node:assert/strict";
import test from "node:test";
import {
  buildListSearch,
  DEFAULT_LIST_STATE,
  parseListSearch,
} from "./listRoute";

test("default filters keep the address clean", () => {
  assert.equal(buildListSearch(DEFAULT_LIST_STATE), "");
  assert.deepEqual(parseListSearch(""), DEFAULT_LIST_STATE);
});

test("filters survive a round trip through the address", () => {
  const state = {
    query: "chánh niệm & định",
    lineage: "Myay Zin Tradition",
    topic: "tho-dau",
    availability: "viet" as const,
    sort: "date-desc" as const,
    page: 3,
  };
  assert.deepEqual(parseListSearch(buildListSearch(state)), state);
});

test("invalid values fall back to defaults", () => {
  assert.deepEqual(
    parseListSearch("?page=-2&sort=evil&lang=xx&topic=zz&lineage="),
    DEFAULT_LIST_STATE
  );
});
