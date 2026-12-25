import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { DISCOURSES_COPY } from "../data/discoursesCopy";
import { UI_DICTIONARY } from "../data/i18n";
import type { DiscourseRecord } from "../data/lectures";
import { DiscourseFilters } from "./DiscourseFilters";
import { DiscourseRow } from "./DiscourseRow";

const dict = UI_DICTIONARY.vi;
const noop = () => {};

function renderRow(number: string, title: string): string {
  return renderToStaticMarkup(
    createElement(DiscourseRow, {
      dict,
      copy: DISCOURSES_COPY.vi,
      discourse: { id: "talk", number } as DiscourseRecord,
      title,
      excerpt: null,
      facts: [],
      canPlay: true,
      isActive: false,
      isPlaying: false,
      isHeard: false,
      hasNote: false,
      isFavorite: false,
      onPlay: noop,
      onOpen: noop,
      onShare: async () => "copied" as const,
    })
  );
}

const textOf = (html: string) => html.replace(/<[^>]+>/g, "");

test("a series number leads the title of its talk, once", () => {
  for (const number of ["1.001", "2.010", "3.001", "4.012", "5.001"]) {
    assert.ok(textOf(renderRow(number, "Tâm Tánh")).startsWith(`${number} Tâm Tánh`));
  }
  assert.ok(textOf(renderRow("3.001", "3.001. Ovādakathā")).startsWith("3.001 Ovādakathā"));
});

test("a dated number reads as a date", () => {
  assert.match(textOf(renderRow("20260802-sayadaw-kelasa", "Pháp")), /^02\.08\.26 Pháp/);
});

test("every talk can be shared from the list", () => {
  assert.ok(renderRow("3.001", "Tâm Tánh").includes(`aria-label="${dict.shareButton}: Tâm Tánh"`));
});

test("the order menu says what it is and offers the talk numbers", () => {
  const html = renderToStaticMarkup(
    createElement(DiscourseFilters, {
      dict,
      locale: "vi",
      allDiscourses: [],
      selectedLineage: "all",
      onSelectLineage: noop,
      selectedSayadaw: "all",
      onSelectSayadaw: noop,
      chosenLang: null,
      onChangeAvailabilityFilter: noop,
      sortBy: "recommended",
      onChangeSortBy: noop,
    })
  );
  assert.ok(html.includes(`>${dict.sortLabel}: `));
  assert.ok(html.includes('value="number-asc"'));
});
