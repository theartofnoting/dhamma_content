import type { SiteLocale } from "../data/i18n";
import type { DiscourseRecord, LoadedTranscripts } from "../data/lectures";
import {
  buildCanonicalUrl,
  buildDiscourseBreadcrumbJsonLd,
  DEFAULT_OG_IMAGE_PATH,
} from "../shared/seoBuild";
import type { ActivityEvent } from "../types/archive";

const BASE_KEYWORDS = [
  "Vipassana Bhavana",
  "Pháp thoại",
  "Thiền Minh Sát",
  "Theravada",
  "Dhamma discourses",
  "Dòng thiền",
  "Sổ tay thực hành",
  "Satipatthana",
  "Sayadaw",
  "ဝိပဿနာ",
  "တရားတော်များ",
  "ရှုမှတ်နည်းများ",
];

function upsertMeta(
  selector: string,
  attrName: string,
  attrValue: string,
  content: string
): void {
  let el = document.head.querySelector<HTMLMetaElement>(selector);
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute(attrName, attrValue);
    document.head.appendChild(el);
  }
  el.setAttribute("content", content);
}

function upsertCanonical(url: string): void {
  let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!link) {
    link = document.createElement("link");
    link.setAttribute("rel", "canonical");
    document.head.appendChild(link);
  }
  link.setAttribute("href", url);
}

function upsertJsonLd(data: Record<string, unknown>): void {
  let script = document.getElementById("vipassana-jsonld") as HTMLScriptElement | null;
  if (!script) {
    script = document.createElement("script");
    script.id = "vipassana-jsonld";
    script.type = "application/ld+json";
    document.head.appendChild(script);
  }
  script.textContent = JSON.stringify(data).replace(/</g, "\\u003c");
}

export function updatePageSeo(params: {
  locale: SiteLocale;
  pageTitle: string;
  pageDescription: string;
  discourse?: DiscourseRecord | null;
  transcripts?: LoadedTranscripts;
  extraKeywords?: string[];
  events?: ActivityEvent[];
  noIndex?: boolean;
}): void {
  const {
    locale,
    pageTitle,
    pageDescription,
    discourse,
    transcripts,
    extraKeywords = [],
    events = [],
    noIndex = false,
  } = params;

  document.documentElement.lang = locale;
  document.title = pageTitle;

  // Clean non-hash canonical URL (Google ignores URL fragments `#...`)
  const origin = window.location.origin;
  const canonicalUrl = buildCanonicalUrl(origin, window.location.pathname);
  const ogImageUrl = `${origin}${DEFAULT_OG_IMAGE_PATH}`;

  upsertCanonical(canonicalUrl);
  upsertMeta(
    'meta[name="robots"]',
    "name",
    "robots",
    noIndex ? "noindex, nofollow" : "index, follow"
  );

  const mergedKeywords = Array.from(
    new Set([
      ...BASE_KEYWORDS,
      ...(discourse?.keywords ?? []),
      ...(discourse?.lineage ? [discourse.lineage] : []),
      ...(discourse?.sayadaw && discourse.sayadaw !== "Unknown"
        ? [discourse.sayadaw]
        : []),
      ...extraKeywords,
    ])
  ).join(", ");

  upsertMeta('meta[name="description"]', "name", "description", pageDescription);
  upsertMeta('meta[name="keywords"]', "name", "keywords", mergedKeywords);
  upsertMeta('meta[property="og:title"]', "property", "og:title", pageTitle);
  upsertMeta(
    'meta[property="og:description"]',
    "property",
    "og:description",
    pageDescription
  );
  upsertMeta('meta[property="og:url"]', "property", "og:url", canonicalUrl);
  upsertMeta('meta[property="og:image"]', "property", "og:image", ogImageUrl);
  upsertMeta(
    'meta[property="og:type"]',
    "property",
    "og:type",
    discourse ? "article" : "website"
  );
  upsertMeta('meta[name="twitter:title"]', "name", "twitter:title", pageTitle);
  upsertMeta(
    'meta[name="twitter:description"]',
    "name",
    "twitter:description",
    pageDescription
  );
  upsertMeta('meta[name="twitter:image"]', "name", "twitter:image", ogImageUrl);

  const ogLocale = locale === "vi" ? "vi_VN" : locale === "my" ? "my_MM" : "en_US";
  upsertMeta('meta[property="og:locale"]', "property", "og:locale", ogLocale);

  if (discourse) {
    const audioList = Object.entries(discourse.audioFiles).map(([lang, ref]) => ({
      "@type": "AudioObject",
      name: `${pageTitle} (${lang.toUpperCase()})`,
      contentUrl: ref.url.startsWith("http") ? ref.url : `${origin}${ref.url}`,
      inLanguage: lang === "viet" ? "vi" : lang === "burm" ? "my" : "en",
    }));

    const articleSchema: Record<string, unknown> = {
      "@type": "Article",
      headline: pageTitle,
      description: pageDescription,
      inLanguage: Object.keys(discourse.textFiles).map((k) =>
        k === "viet" ? "vi" : k === "burm" ? "my" : "en"
      ),
      author: {
        "@type": "Person",
        name:
          discourse.sayadaw === "Unknown" ? "Vipassana Bhavana" : discourse.sayadaw,
      },
      publisher: {
        "@type": "Organization",
        name: "Vipassana Bhavana",
        url: `${origin}/`,
      },
      keywords: mergedKeywords,
      mainEntityOfPage: canonicalUrl,
      url: canonicalUrl,
      image: ogImageUrl,
      ...(discourse.dateRaw ? { datePublished: discourse.dateRaw } : {}),
      ...(transcripts?.previews.eng
        ? { abstract: transcripts.previews.eng.slice(0, 240) }
        : {}),
      ...(audioList.length > 0 ? { associatedMedia: audioList } : {}),
    };

    const breadcrumbSchema = buildDiscourseBreadcrumbJsonLd(
      origin,
      discourse,
      pageTitle
    );

    upsertJsonLd({
      "@context": "https://schema.org",
      "@graph": [articleSchema, breadcrumbSchema],
    });
    return;
  }

  const eventSchemas = events.slice(0, 5).map((ev) => ({
    "@type": "Event",
    name: ev.title,
    startDate: ev.startDate,
    endDate: ev.endDate || ev.startDate,
    description: ev.description,
    location: {
      "@type": "Place",
      name: ev.locationOrLink,
    },
  }));

  upsertJsonLd({
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: pageTitle,
    description: pageDescription,
    url: canonicalUrl,
    inLanguage: ["vi", "en", "my"],
    keywords: mergedKeywords,
    ...(eventSchemas.length > 0 ? { hasPart: eventSchemas } : {}),
  });
}
