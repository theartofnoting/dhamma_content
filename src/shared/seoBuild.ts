import type { DiscourseRecord } from "../data/lectures";

export const DEFAULT_SITE_URL = "https://theartofnoting.com";
export const DEFAULT_OG_IMAGE_PATH =
  "/assets/aistudio/939705623_122154095427110394_7672531894338171166_n_83643bd7.jpg";

export interface StaticSeoRouteSpec {
  /** Clean path starting with `/`, e.g. `/`, `/discourses`, `/discourse/aung-thu-kha/3-001` */
  path: string;
  title: string;
  description: string;
  keywords: string[];
  priority: string;
  changefreq: "daily" | "weekly" | "monthly";
  robots: string;
  /** Optional rich HTML snapshot placed inside `<div id="root">` for crawlers without JS */
  prerenderHtml: string;
  /** Structured data JSON-LD object */
  jsonLd: Record<string, unknown>;
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/**
 * Resolves the canonical public origin from (in priority order):
 * 1. Explicit envSiteUrl (`VITE_SITE_URL`)
 * 2. Custom domain inside `public/CNAME` (e.g., `theartofnoting.com` -> `https://theartofnoting.com`)
 * 3. GitHub Pages fallback or `DEFAULT_SITE_URL`
 */
export function resolveCanonicalSiteBase(params: {
  envSiteUrl?: string;
  cnameContent?: string;
  owner?: string;
  repo?: string;
}): string {
  const fromEnv = (params.envSiteUrl ?? "").trim().replace(/\/+$/, "");
  if (fromEnv && /^https?:\/\//i.test(fromEnv)) {
    return fromEnv;
  }

  const cnameLine = (params.cnameContent ?? "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .find((l) => Boolean(l) && !l.startsWith("#"));
  if (cnameLine) {
    const cleanHost = cnameLine
      .replace(/^https?:\/\//i, "")
      .replace(/\/+$/, "");
    if (cleanHost) {
      return `https://${cleanHost}`;
    }
  }

  if (params.owner && params.repo) {
    return `https://${params.owner.trim()}.github.io/${params.repo.trim()}`;
  }

  return DEFAULT_SITE_URL;
}

/**
 * Normalizes a route path so sitemap and canonical URLs NEVER contain `#` fragments
 * or duplicate slashes.
 */
export function normalizeCanonicalPath(routePath: string): string {
  const withoutHash = routePath.split("#")[0].split("?")[0].trim();
  if (!withoutHash || withoutHash === "/") return "/";
  const cleaned = withoutHash.replace(/^\/+|\/+$/g, "");
  return cleaned ? `/${cleaned}` : "/";
}

export function buildCanonicalUrl(siteBase: string, routePath: string): string {
  const cleanBase = siteBase.replace(/\/+$/, "");
  const cleanPath = normalizeCanonicalPath(routePath);
  return cleanPath === "/" ? `${cleanBase}/` : `${cleanBase}${cleanPath}`;
}

export function buildRobotsTxt(siteBase: string): string {
  const cleanBase = siteBase.replace(/\/+$/, "");
  return [
    "User-agent: *",
    "Allow: /",
    "Disallow: /admin",
    "Disallow: /proofread",
    "Disallow: /drive-backup",
    "",
    `Sitemap: ${cleanBase}/sitemap.xml`,
    "",
  ].join("\n");
}

export function buildSitemapXml(
  siteBase: string,
  routes: Array<{
    path: string;
    priority: string;
    changefreq: "daily" | "weekly" | "monthly";
    robots?: string;
  }>,
  lastmod: string
): string {
  const seen = new Set<string>();
  const entries: string[] = [];

  for (const r of routes) {
    if (r.robots && r.robots.toLowerCase().includes("noindex")) {
      continue;
    }
    const loc = buildCanonicalUrl(siteBase, r.path);
    if (seen.has(loc)) continue;
    seen.add(loc);

    entries.push(
      [
        "  <url>",
        `    <loc>${escapeXml(loc)}</loc>`,
        `    <lastmod>${escapeXml(lastmod)}</lastmod>`,
        `    <changefreq>${escapeXml(r.changefreq)}</changefreq>`,
        `    <priority>${escapeXml(r.priority)}</priority>`,
        "  </url>",
      ].join("\n")
    );
  }

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...entries,
    "</urlset>",
    "",
  ].join("\n");
}

/**
 * Extracts a clean plain-text title & description preview from a raw `.txt`
 * transcript (skipping optional filename comments and timestamp tags).
 */
export function extractPlainTextSummary(rawText: string): {
  title: string;
  excerpt: string;
  paragraphs: string[];
} {
  const lines = rawText
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => Boolean(l) && !/^<!--.*-->$/.test(l) && !/^#+\s*$/.test(l));

  let title = "";
  const paragraphs: string[] = [];

  for (const line of lines) {
    const cleaned = line
      .replace(/^\[?\d{1,2}:\d{2}(?::\d{2})?\]?\s*/, "")
      .replace(/^#+\s*/, "")
      .trim();
    if (!cleaned) continue;

    if (!title && !/^\[?\d{1,2}:\d{2}/.test(line) && cleaned.length <= 180) {
      title = cleaned;
      continue;
    }
    paragraphs.push(cleaned);
    if (paragraphs.length >= 6) break;
  }

  const excerpt = paragraphs.join(" ").slice(0, 158).trim();
  return { title, excerpt, paragraphs };
}

/**
 * Injects route-specific `<title>`, `<meta>`, `<link rel="canonical">`,
 * OpenGraph/Twitter tags, JSON-LD, and crawlable semantic HTML inside
 * `<div id="root">...</div>` into a built Vite `index.html` template.
 */
export function renderStaticSeoHtml(params: {
  templateHtml: string;
  siteBase: string;
  route: StaticSeoRouteSpec;
  ogImagePath?: string;
}): string {
  const { templateHtml, siteBase, route } = params;
  const canonicalUrl = buildCanonicalUrl(siteBase, route.path);
  const ogImageUrl = `${siteBase.replace(/\/+$/, "")}${params.ogImagePath || DEFAULT_OG_IMAGE_PATH}`;
  const safeTitle = escapeHtml(route.title);
  const safeDesc = escapeHtml(route.description);
  const safeKeywords = escapeHtml(Array.from(new Set(route.keywords)).join(", "));
  const safeRobots = escapeHtml(route.robots || "index, follow");
  const safeJsonLd = JSON.stringify(route.jsonLd).replace(/</g, "\\u003c");

  let html = templateHtml;

  // Replace <title>...</title>
  html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${safeTitle}</title>`);

  // Strip existing dynamic meta/canonical/jsonld tags we are about to replace cleanly
  const tagsToStrip = [
    /<meta\s+name="description"[\s\S]*?\/>/gi,
    /<meta\s+name="keywords"[\s\S]*?\/>/gi,
    /<meta\s+name="robots"[\s\S]*?\/>/gi,
    /<link\s+rel="canonical"[\s\S]*?\/>/gi,
    /<meta\s+property="og:url"[\s\S]*?\/>/gi,
    /<meta\s+property="og:title"[\s\S]*?\/>/gi,
    /<meta\s+property="og:description"[\s\S]*?\/>/gi,
    /<meta\s+property="og:image"[\s\S]*?\/>/gi,
    /<meta\s+name="twitter:title"[\s\S]*?\/>/gi,
    /<meta\s+name="twitter:description"[\s\S]*?\/>/gi,
    /<meta\s+name="twitter:image"[\s\S]*?\/>/gi,
    /<script\s+id="vipassana-jsonld"[\s\S]*?<\/script>/gi,
  ];
  for (const regex of tagsToStrip) {
    html = html.replace(regex, "");
  }

  const injectedHeadBlock = [
    `    <meta name="description" content="${safeDesc}" />`,
    `    <meta name="keywords" content="${safeKeywords}" />`,
    `    <meta name="robots" content="${safeRobots}" />`,
    `    <link rel="canonical" href="${escapeHtml(canonicalUrl)}" />`,
    `    <meta property="og:url" content="${escapeHtml(canonicalUrl)}" />`,
    `    <meta property="og:title" content="${safeTitle}" />`,
    `    <meta property="og:description" content="${safeDesc}" />`,
    `    <meta property="og:image" content="${escapeHtml(ogImageUrl)}" />`,
    `    <meta name="twitter:title" content="${safeTitle}" />`,
    `    <meta name="twitter:description" content="${safeDesc}" />`,
    `    <meta name="twitter:image" content="${escapeHtml(ogImageUrl)}" />`,
    `    <script id="vipassana-jsonld" type="application/ld+json">${safeJsonLd}</script>`,
  ].join("\n");

  html = html.replace(/<\/head>/i, `${injectedHeadBlock}\n  </head>`);

  // Inject crawlable semantic HTML inside <div id="root"> (seamlessly replaced on React mount)
  if (route.prerenderHtml) {
    html = html.replace(
      /<div id="root"><\/div>/i,
      `<div id="root">${route.prerenderHtml}</div>`
    );
  }

  return html;
}

export function buildDiscourseBreadcrumbJsonLd(
  siteBase: string,
  record: DiscourseRecord,
  displayTitle: string
): Record<string, unknown> {
  const isPractice = record.collection === "practice";
  const sectionPath = isPractice ? "/tips" : "/discourses";
  const sectionName = isPractice ? "Sổ tay thực hành" : "Pháp thoại";
  const itemPath = isPractice
    ? `/practice/${record.urlSlug}`
    : `/discourse/${record.urlSlug}`;

  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: "Vipassanā Bhāvanā",
        item: buildCanonicalUrl(siteBase, "/"),
      },
      {
        "@type": "ListItem",
        position: 2,
        name: sectionName,
        item: buildCanonicalUrl(siteBase, sectionPath),
      },
      {
        "@type": "ListItem",
        position: 3,
        name: displayTitle,
        item: buildCanonicalUrl(siteBase, itemPath),
      },
    ],
  };
}
