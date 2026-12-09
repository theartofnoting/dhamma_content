import type { SiteLocale } from "../data/i18n";
import type { DiscourseRecord, LoadedTranscripts } from "../data/lectures";
import type { ActivityEvent } from "../types/archive";

const BASE_KEYWORDS = [
  "Vipassana Bhavana",
  "Pháp thoại",
  "Thiền Minh Sát",
  "Theravada",
  "Dhamma discourses",
  "Ovada Katha",
  "Dòng thiền",
  "Sổ tay thực hành",
  "Satipatthana",
  "Sayadaw",
  "ဝိပဿနာ",
  "တရားတော်များ",
  "ရှုမှတ်နည်းများ",
];

function upsertMeta(selector: string, attrName: string, attrValue: string, content: string): void {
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
  script.textContent = JSON.stringify(data);
}

export function updatePageSeo(params: {
  locale: SiteLocale;
  pageTitle: string;
  pageDescription: string;
  discourse?: DiscourseRecord | null;
  transcripts?: LoadedTranscripts;
  extraKeywords?: string[];
  events?: ActivityEvent[];
}): void {
  const { locale, pageTitle, pageDescription, discourse, transcripts, extraKeywords = [], events = [] } = params;

  document.documentElement.lang = locale;
  document.title = pageTitle;

  const canonicalUrl = `${window.location.origin}${window.location.pathname}${window.location.hash}`;
  upsertCanonical(canonicalUrl);

  const mergedKeywords = Array.from(
    new Set([
      ...BASE_KEYWORDS,
      ...(discourse?.keywords ?? []),
      ...(discourse?.lineage ? [discourse.lineage] : []),
      ...(discourse?.sayadaw && discourse.sayadaw !== "Unknown" ? [discourse.sayadaw] : []),
      ...extraKeywords,
    ])
  ).join(", ");

  upsertMeta('meta[name="description"]', "name", "description", pageDescription);
  upsertMeta('meta[name="keywords"]', "name", "keywords", mergedKeywords);
  upsertMeta('meta[property="og:title"]', "property", "og:title", pageTitle);
  upsertMeta('meta[property="og:description"]', "property", "og:description", pageDescription);
  upsertMeta('meta[property="og:url"]', "property", "og:url", canonicalUrl);
  upsertMeta('meta[name="twitter:title"]', "name", "twitter:title", pageTitle);
  upsertMeta('meta[name="twitter:description"]', "name", "twitter:description", pageDescription);

  const ogLocale = locale === "vi" ? "vi_VN" : locale === "my" ? "my_MM" : "en_US";
  upsertMeta('meta[property="og:locale"]', "property", "og:locale", ogLocale);

  if (discourse) {
    const audioUrls = Object.values(discourse.audioFiles)
      .filter(Boolean)
      .map((a) => ({
        "@type": "AudioObject",
        name: a!.filename,
        contentUrl: a!.url,
      }));

    upsertJsonLd({
      "@context": "https://schema.org",
      "@type": "Article",
      headline: pageTitle,
      description: pageDescription,
      inLanguage: Object.keys(discourse.textFiles).map((k) =>
        k === "viet" ? "vi" : k === "burm" ? "my" : "en"
      ),
      author: {
        "@type": "Person",
        name: discourse.sayadaw === "Unknown" ? "Vipassana Bhavana" : discourse.sayadaw,
      },
      keywords: mergedKeywords,
      url: canonicalUrl,
      ...(transcripts?.previews.eng ? { abstract: transcripts.previews.eng.slice(0, 240) } : {}),
      ...(audioUrls.length > 0 ? { associatedMedia: audioUrls } : {}),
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
