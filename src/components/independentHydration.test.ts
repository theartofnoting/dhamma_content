import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { BilingualReader } from "./BilingualReader";
import { UI_DICTIONARY } from "../data/i18n";
import { buildLoadedTranscripts, type LanguageKey } from "../data/lectures";
import { buildCatalogFromEntries, materializeCatalogCollection, type DiscourseMetaLike } from "../shared/catalog";
import { fetchDiscourseTranscripts } from "../services/catalogClient";

test("metadata-aware hydration preserves every actual independent Parami paragraph, including the opener", async () => {
  const root = "public/assets/discourses/text/Mogok/Sayadaw Parami";
  const paths = fs.readdirSync(root).filter(name => name.endsWith(".txt")).map(name => root + "/" + name);
  assert.ok(paths.length > 0);
  const catalog = buildCatalogFromEntries(paths.map(path => ({ path, source: "local" as const, url: "/" + path })), "example/repo");
  const archive = JSON.parse(fs.readFileSync("public/content/archive.json", "utf8"));
  const meta = Object.fromEntries(Object.entries(archive.discourseMeta).filter(([id]) => id.startsWith("Mogok::Sayadaw Parami::"))) as Record<string, DiscourseMetaLike>;
  const held = "Mogok::Sayadaw Parami::20261114-sayadaw-parami-01";
  const discovered = catalog.teachers.flatMap(t => t.discourses);
  assert.equal(discovered.every(r => r.transcriptAlignment === undefined), true);
  const records = materializeCatalogCollection(catalog, meta, "discourses");
  assert.equal(records.length, 19);
  assert.equal(records.some(r => r.id === held), false);
  const urlSource = new Map(paths.map(path => ["/" + path, fs.readFileSync(path, "utf8")]));
  const previousFetch = globalThis.fetch;
  globalThis.fetch = async (input) => {
    const source = urlSource.get(String(input));
    return source === undefined ? new Response("", {status: 404}) : new Response(source, {headers: {"content-type": "text/plain; charset=utf-8"}});
  };
  try {
    const renderedPaths = new Set<string>();
    for (const record of records.filter(r => Object.keys(r.textFiles).length > 0)) {
      assert.equal(record.transcriptAlignment, "independent");
      const loaded = await fetchDiscourseTranscripts(record, {owner: "example", repo: "repo", branch: "main"});
      for (const [key, ref] of Object.entries(record.textFiles)) {
        if (!ref) continue;
        const lang = key as LanguageKey;
        const source = fs.readFileSync(ref.path, "utf8").trim();
        const paragraphs = source.replace(/\r\n/g, "\n").split(/\n+/).map(s => s.trim()).filter(Boolean);
        const actual = loaded.rows.flatMap(row => row[lang] ? [row[lang]!.text] : []);
        assert.deepEqual(actual, paragraphs, ref.path);
        assert.equal(loaded.titles[lang], undefined, ref.path);
        assert.equal(loaded.previews[lang], paragraphs[0], ref.path);
        // Prove the exact regression independently: raw discovery would consume
        // the first spoken paragraph as a title for this actual on-disk file.
        const legacy = buildLoadedTranscripts({[lang]: source});
        assert.equal(legacy.titles[lang], paragraphs[0], ref.path);
        assert.equal(legacy.rows.length, paragraphs.length - 1, ref.path);
        const dict = UI_DICTIONARY.vi, noop = () => {};
        const html = renderToStaticMarkup(createElement(BilingualReader, {
          dict, locale: "vi", allDiscourses: records, discourse: record,
          transcriptCache: {[record.id]: loaded}, transcripts: loaded, isLoadingTranscript: false,
          readingMode: "single", selectedSingleLang: lang, parallelLangs: ["viet", "eng"],
          onSelectSingleLanguage: noop, onSelectParallelMode: noop, onToggleParallelColumn: noop,
          onBackToIndex: noop, onSelectDiscourse: noop, onPlayAudio: noop, onSeekAudio: noop,
          activeAudioId: null, isAudioPlaying: false,
        }));
        // Pāli highlighting may insert inline tags within the actual words.
        const visible = html.replace(/<[^>]+>/g, "").replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&");
        assert.ok(visible.includes(paragraphs[0].slice(0, 25)), ref.path + ": missing opener");
        assert.ok(visible.includes(paragraphs.at(-1)!.slice(0, 25)), ref.path + ": missing ending");
        assert.ok(visible.includes(`${paragraphs.length} ${dict.segmentsUnit}`), ref.path + ": wrong visible count");
        renderedPaths.add(ref.path);
      }
    }
    assert.deepEqual([...renderedPaths].sort(), paths.sort());
  } finally {
    globalThis.fetch = previousFetch;
  }
});
