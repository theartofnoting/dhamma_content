import assert from "node:assert/strict";
import test from "node:test";
import { buildCreditLine } from "./shareDiscourse";

const record = { collection: "discourses" as const, urlSlug: "aung-thu-kha/3-001" };

test("credit line names the talk and always links to its exact page", () => {
  assert.equal(
    buildCreditLine({ record, title: "Noting", sayadaw: "Ven. A", date: "July 18, 2025", locale: "en" }),
    "Source: Noting — Ven. A (Date: July 18, 2025) · https://theartofnoting.com/discourse/aung-thu-kha/3-001"
  );
});

test("credit line leaves out an unknown teacher or date", () => {
  assert.equal(
    buildCreditLine({ record: { ...record, collection: "practice" }, title: "Hướng dẫn", locale: "vi" }),
    "Nguồn: Hướng dẫn · https://theartofnoting.com/practice/aung-thu-kha/3-001"
  );
});
