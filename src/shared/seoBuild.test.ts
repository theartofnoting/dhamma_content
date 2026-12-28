import test from "node:test";
import assert from "node:assert/strict";
import {
  buildCanonicalUrl,
  buildRobotsTxt,
  buildSitemapXml,
  extractPlainTextSummary,
  normalizeCanonicalPath,
  renderStaticSeoHtml,
  resolveCanonicalSiteBase,
} from "./seoBuild";

test("resolveCanonicalSiteBase prioritizes env, then CNAME custom domain, then GitHub Pages fallback", () => {
  assert.equal(
    resolveCanonicalSiteBase({
      envSiteUrl: "https://theartofnoting.com/",
      cnameContent: "other.example.com",
    }),
    "https://theartofnoting.com"
  );
  assert.equal(
    resolveCanonicalSiteBase({
      cnameContent: "theartofnoting.com\n",
      owner: "theartofnoting",
      repo: "dhamma_content",
    }),
    "https://theartofnoting.com"
  );
  assert.equal(
    resolveCanonicalSiteBase({
      owner: "theartofnoting",
      repo: "dhamma_content",
    }),
    "https://theartofnoting.github.io/dhamma_content"
  );
});

test("normalizeCanonicalPath and buildSitemapXml emit clean non-hash URLs and exclude noindex routes", () => {
  assert.equal(normalizeCanonicalPath("/#discourses"), "/");
  assert.equal(normalizeCanonicalPath("/discourse/aung-thu-kha/3-001/"), "/discourse/aung-thu-kha/3-001");
  assert.equal(
    buildCanonicalUrl("https://theartofnoting.com", "/practice/ang-thu-kha/001"),
    "https://theartofnoting.com/practice/ang-thu-kha/001"
  );

  const xml = buildSitemapXml(
    "https://theartofnoting.com",
    [
      { path: "/", priority: "1.0", changefreq: "weekly" },
      { path: "/discourses", priority: "0.9", changefreq: "weekly" },
      { path: "/discourse/aung-thu-kha/3-001", priority: "0.8", changefreq: "monthly" },
      { path: "/admin", priority: "0.1", changefreq: "monthly", robots: "noindex, nofollow" },
      { path: "/proofread", priority: "0.1", changefreq: "monthly", robots: "noindex, nofollow" },
    ],
    "2026-12-10"
  );

  assert.ok(!xml.includes("#"), "Sitemap must never contain hash fragment URLs");
  assert.ok(xml.includes("<loc>https://theartofnoting.com/</loc>"));
  assert.ok(xml.includes("<loc>https://theartofnoting.com/discourses</loc>"));
  assert.ok(xml.includes("<loc>https://theartofnoting.com/discourse/aung-thu-kha/3-001</loc>"));
  assert.ok(!xml.includes("/admin"), "Admin route must be excluded from sitemap");
  assert.ok(!xml.includes("/proofread"), "Proofread route must be excluded from sitemap");
});

test("buildRobotsTxt allows indexing, disallows /admin and /proofread, and points to custom domain sitemap", () => {
  const robots = buildRobotsTxt("https://theartofnoting.com/");
  assert.ok(robots.includes("Allow: /"));
  assert.ok(robots.includes("Disallow: /admin"));
  assert.ok(robots.includes("Disallow: /proofread"));
  assert.ok(robots.includes("Disallow: /drive-backup"));
  assert.ok(robots.includes("Sitemap: https://theartofnoting.com/sitemap.xml"));
});

test("renderStaticSeoHtml injects canonical, OG image, robots, JSON-LD, and crawlable root HTML", () => {
  const template = `<!doctype html>
<html lang="vi">
  <head>
    <title>Old</title>
    <meta name="description" content="Old desc" />
    <script id="vipassana-jsonld" type="application/ld+json">{}</script>
  </head>
  <body>
    <div id="root"></div>
  </body>
</html>`;

  const rendered = renderStaticSeoHtml({
    templateHtml: template,
    siteBase: "https://theartofnoting.com",
    route: {
      path: "/practice/ang-thu-kha/001",
      title: "001. Aloke Pay Tayar — Vipassanā Bhāvanā",
      description: "Hướng dẫn thực hành thiền Minh Sát ba ngôn ngữ.",
      keywords: ["Vipassana", "Aloke Pay Tayar"],
      priority: "0.8",
      changefreq: "monthly",
      robots: "index, follow",
      prerenderHtml: "<main><h1>001. Aloke Pay Tayar</h1></main>",
      jsonLd: { "@context": "https://schema.org", "@type": "Article", headline: "Aloke Pay Tayar" },
    },
  });

  assert.ok(rendered.includes("<title>001. Aloke Pay Tayar — Vipassanā Bhāvanā</title>"));
  assert.ok(rendered.includes('<link rel="canonical" href="https://theartofnoting.com/practice/ang-thu-kha/001" />'));
  assert.ok(rendered.includes('<meta property="og:url" content="https://theartofnoting.com/practice/ang-thu-kha/001" />'));
  assert.ok(rendered.includes('<meta name="robots" content="index, follow" />'));
  assert.ok(rendered.includes('<div id="root"><main><h1>001. Aloke Pay Tayar</h1></main></div>'));
});

test("extractPlainTextSummary parses trilingual transcript title and clean excerpt", () => {
  const sample = `<!-- filename.txt -->
Số 001. Pháp thoại Hướng dẫn Thực hành Thiền.
[00:00] Namo Tassa Bhagavato Arahato Sammasambuddhassa.
[00:45] Hôm nay là bài pháp thoại hướng dẫn thực hành thiền Minh Sát.`;

  const summary = extractPlainTextSummary(sample);
  assert.equal(summary.title, "Số 001. Pháp thoại Hướng dẫn Thực hành Thiền.");
  assert.ok(summary.excerpt.includes("Namo Tassa"));
  assert.ok(!summary.excerpt.includes("[00:00]"));
});
