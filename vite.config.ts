import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { defineConfig, type Plugin } from 'vite';
import {
  buildCatalogFromEntries,
  findIndexedTextOnlyAudioProblems,
  isDiscourseMetaPublic,
  buildTeacherUrlSlug,
  encodeAssetPath,
  isDatedTeacherNumber,
  isPublicDiscourseAsset,
  publicDiscourseMeta,
  materializeDiscoursesWithMeta,
  type DiscourseMetaLike,
  type RawAssetEntry,
} from './src/shared/catalog';
import {
  buildCanonicalUrl,
  buildDiscourseBreadcrumbJsonLd,
  buildRobotsTxt,
  buildSitemapXml,
  DEFAULT_OG_IMAGE_PATH,
  escapeHtml,
  extractPlainTextSummary,
  renderStaticSeoHtml,
  resolveCanonicalSiteBase,
  type StaticSeoRouteSpec,
} from './src/shared/seoBuild';
import { resolveAudioBooks, type ResolvedBook } from './src/utils/audioBooks';
import { BOOKS_COPY, chapterLabel, describeAttribution } from './src/data/booksCopy';
import { splitBookText } from './src/shared/fileBooks';
import { scanFileBooksOnDisk } from './src/server/fileBooks';
import type { AudioBook, SayadawProfile } from './src/types/archive';
import {
  buildBurmeseEditingPath,
  buildEditingHierarchy,
} from './src/shared/burmeseEditingPortal';

const BASE_SEO_KEYWORDS = [
  'Vipassanā Bhāvanā',
  'The Art of Noting',
  'Pháp thoại',
  'Thiền Minh Sát',
  'Theravada',
  'Dhamma discourses',
  'Dòng thiền',
  'Sổ tay thực hành',
  'Satipatthana',
  'Sayadaw',
  'ဝိပဿနာ',
  'တရားတော်များ',
  'ရှုမှတ်နည်းများ',
];

function walkAssetsDir(dir: string, rootDir: string, entries: RawAssetEntry[]): void {
  if (!fs.existsSync(dir)) return;
  for (const dirent of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, dirent.name);
    if (dirent.isDirectory()) {
      // DECISION (ADR-008): Skip editorial images, AI Studio temp uploads, and Pāli flashcard
      // pronunciation audio (`public/assets/pali/audio/*.wav`) when scanning the discourse catalog.
      // Vite still copies `public/assets/pali/` verbatim into `dist/assets/pali/` for static GitHub Pages serving.
      const dirLower = dirent.name.toLowerCase();
      if (
        (dirLower === 'images' || dirLower === 'aistudio' || dirLower === 'pali') &&
        path.basename(dir) === 'assets'
      ) {
        continue;
      }
      walkAssetsDir(fullPath, rootDir, entries);
    } else if (dirent.isFile()) {
      const relFromPublic = path.relative(rootDir, fullPath).split(path.sep).join('/');
      const stat = fs.statSync(fullPath);
      entries.push({
        path: `public/${relFromPublic}`,
        size: stat.size,
        source: 'local',
        url: `/${encodeAssetPath(relFromPublic)}`,
      });
    }
  }
}

function readLocalTranscriptText(publicDir: string, repoPath?: string): string {
  if (!repoPath) return '';
  const rel = repoPath.replace(/^public\/+/i, '');
  const full = path.resolve(publicDir, rel);
  if (!full.startsWith(publicDir + path.sep) || !fs.existsSync(full)) {
    return '';
  }
  try {
    return fs.readFileSync(full, 'utf-8');
  } catch {
    return '';
  }
}

function writeRouteHtml(distDir: string, routePath: string, html: string): void {
  const cleanRel = routePath.replace(/^\/+|\/+$/g, '');
  if (!cleanRel) {
    fs.writeFileSync(path.join(distDir, 'index.html'), html, 'utf-8');
    return;
  }
  const targetDir = path.join(distDir, ...cleanRel.split('/'));
  fs.mkdirSync(targetDir, { recursive: true });
  fs.writeFileSync(path.join(targetDir, 'index.html'), html, 'utf-8');
}

function generateStaticManifestAndSeoPlugin(): Plugin {
  return {
    name: 'generate-static-manifest-and-seo',
    apply: 'build',
    closeBundle(error?: Error): void {
      if (error) return;
      const publicDir = path.resolve(__dirname, 'public');
      const distDir = path.resolve(__dirname, 'dist');
      const templatePath = path.join(distDir, 'index.html');
      if (!fs.existsSync(distDir) || !fs.existsSync(templatePath)) return;

      const templateHtml = fs.readFileSync(templatePath, 'utf-8');
      const scannedEntries: RawAssetEntry[] = [];
      walkAssetsDir(path.join(publicDir, 'assets'), publicDir, scannedEntries);
      const entries = scannedEntries.filter((entry) => isPublicDiscourseAsset(entry.path));
      // Vite copies public/ BEFORE the catalog/SEO plugin runs. Pruning from
      // the manifest alone leaves the public raw transcript URL accessible.
      for (const entry of scannedEntries) {
        if (isPublicDiscourseAsset(entry.path)) continue;
        const target = path.resolve(distDir, entry.path.replace(/^public\/+/, ''));
        if (!target.startsWith(distDir + path.sep)) throw new Error('Invalid quarantined asset path');
        if (fs.existsSync(target)) fs.unlinkSync(target);
      }

      const owner = (process.env.VITE_GITHUB_OWNER || 'theartofnoting').trim();
      const repo = (process.env.VITE_GITHUB_REPO || 'dhamma_content').trim();

      // Read optional CNAME so custom domain (`theartofnoting.com`) is always canonical
      const cnamePath = path.join(publicDir, 'CNAME');
      const cnameContent = fs.existsSync(cnamePath)
        ? fs.readFileSync(cnamePath, 'utf-8')
        : '';
      const siteBase = resolveCanonicalSiteBase({
        envSiteUrl: process.env.VITE_SITE_URL,
        cnameContent,
        owner,
        repo,
      });

      // Read archive.json overrides so titles, slugs, lineages, externalAudioUrls, and descriptions stay accurate
      let discourseMetaMap: Record<string, DiscourseMetaLike> = {};
      let practiceMetaMap: Record<string, DiscourseMetaLike> = {};
      let archiveLineages: Array<{ id: string; name: string }> = [];
      let archiveSayadaws: Array<{
        id: string;
        lineageId?: string;
        name: string;
        bio?: { vi?: string; en?: string; my?: string };
      }> = [];
      let archiveBooks: AudioBook[] = [];
      const archivePath = path.join(publicDir, 'content', 'archive.json');
      if (fs.existsSync(archivePath)) {
        try {
          const parsed = JSON.parse(fs.readFileSync(archivePath, 'utf-8')) as {
            discourseMeta?: Record<string, DiscourseMetaLike>;
            practiceMeta?: Record<string, DiscourseMetaLike>;
            lineages?: Array<{ id: string; name: string }>;
            sayadaws?: Array<{
              id: string;
              lineageId?: string;
              name: string;
              bio?: { vi?: string; en?: string; my?: string };
            }>;
            audioBooks?: AudioBook[];
          };
          for (const [id, meta] of Object.entries(parsed.discourseMeta ?? {})) {
            if (meta?.readingCoverage === "indexed-review-text-only" && !isDiscourseMetaPublic(id, meta))
              throw new Error("Invalid indexed text-only reading: " + id);
          }
          discourseMetaMap = publicDiscourseMeta(parsed.discourseMeta);
          practiceMetaMap = publicDiscourseMeta(parsed.practiceMeta);
          fs.writeFileSync(path.join(distDir, 'content', 'archive.json'),
            JSON.stringify({ ...parsed, discourseMeta: discourseMetaMap, practiceMeta: practiceMetaMap }, null, 2));
          archiveLineages = parsed.lineages ?? [];
          archiveSayadaws = parsed.sayadaws ?? [];
          archiveBooks = parsed.audioBooks ?? [];
        } catch {
          throw new Error("Invalid public archive metadata; refusing to emit an unchecked artifact");
        }
      }

      // Prune redundant >= 18 MB audio copies from dist/ when already hosted via HTTPS externalAudioUrls (e.g. Archive.org)
      const ARCHIVE_OFFLOAD_THRESHOLD_BYTES = 18 * 1024 * 1024;
      const initialManifest = buildCatalogFromEntries(entries, `${owner}/${repo}`);
      const textOnlyProblems = findIndexedTextOnlyAudioProblems(initialManifest.teachers.flatMap(t=>t.discourses), discourseMetaMap);
      if (textOnlyProblems.length) throw new Error(textOnlyProblems.join("\n"));
      const offloadedPaths = new Set<string>();
      for (const group of initialManifest.teachers) {
        for (const d of group.discourses) {
          const metaOverride =
            d.collection === 'practice'
              ? practiceMetaMap[d.id]
              : discourseMetaMap[d.id];
          const extUrls = metaOverride?.externalAudioUrls;
          if (!extUrls) continue;
          for (const lang of ['burm', 'eng', 'viet'] as const) {
            const localAudio = d.audioFiles[lang];
            const extUrl = extUrls[lang]?.trim();
            if (
              localAudio &&
              localAudio.path &&
              (localAudio.size ?? 0) >= ARCHIVE_OFFLOAD_THRESHOLD_BYTES &&
              extUrl?.startsWith('https://')
            ) {
              offloadedPaths.add(localAudio.path);
              const distAudioPath = path.resolve(
                distDir,
                localAudio.path.replace(/^public\/+/i, '')
              );
              if (
                distAudioPath.startsWith(distDir + path.sep) &&
                fs.existsSync(distAudioPath)
              ) {
                fs.unlinkSync(distAudioPath);
              }
            }
          }
        }
      }

      const fileBooks = scanFileBooksOnDisk(publicDir, {
        audioBooks: archiveBooks,
        sayadaws: archiveSayadaws as SayadawProfile[],
      });
      for (const problem of fileBooks.problems) {
        console.warn(`Book left out: ${problem}`);
      }

      const manifest =
        offloadedPaths.size > 0
          ? buildCatalogFromEntries(
              entries.filter((e) => !offloadedPaths.has(e.path)),
              `${owner}/${repo}`
            )
          : initialManifest;

      // 1. Static zero-hardcode assets manifest for GitHub Pages
      fs.writeFileSync(
        path.join(distDir, 'assets-manifest.json'),
        JSON.stringify({ ...manifest, books: fileBooks.books }, null, 2),
        'utf-8'
      );

      // DECISION (ADR-012): Emit a static index of existing Pāli pronunciation audio files
      // so the client checks local/GitHub audio only when a file is committed, eliminating
      // 404 console spam on ungenerated terms.
      const paliAudioDir = path.join(publicDir, 'assets', 'pali', 'audio');
      const paliAudioFiles = fs.existsSync(paliAudioDir)
        ? fs
            .readdirSync(paliAudioDir, { withFileTypes: true })
            .filter((d) => d.isFile() && /\.(mp3|wav)$/i.test(d.name))
            .filter((d) => fs.statSync(path.join(paliAudioDir, d.name)).size > 44)
            .map((d) => d.name)
            .sort()
        : [];
      fs.writeFileSync(
        path.join(distDir, 'pali-audio-manifest.json'),
        JSON.stringify({ files: paliAudioFiles }, null, 2),
        'utf-8'
      );

      // 2. Collect merged discourses & practice guides with real transcript summaries
      const discourseLinks: Array<{
        path: string;
        title: string;
        summary: string;
        sayadaw: string;
        lineage: string;
      }> = [];
      const practiceLinks: Array<{ path: string; title: string; summary: string }> = [];
      const itemRoutes: StaticSeoRouteSpec[] = [];

      const discoveredAll = manifest.teachers.flatMap((g) => g.discourses);
      const materializedDiscourses = materializeDiscoursesWithMeta(
        discoveredAll.filter((d) => d.collection !== 'practice'),
        discourseMetaMap,
        'discourses'
      );
      const materializedPractice = materializeDiscoursesWithMeta(
        discoveredAll.filter((d) => d.collection === 'practice'),
        practiceMetaMap,
        'practice'
      );

      for (const merged of [...materializedDiscourses, ...materializedPractice]) {
          const isPractice = merged.collection === 'practice';
          const routePath = `/${isPractice ? 'practice' : 'discourse'}/${merged.urlSlug}`;

          const vietSummary = extractPlainTextSummary(
            readLocalTranscriptText(publicDir, merged.textFiles.viet?.path)
          );
          const engSummary = extractPlainTextSummary(
            readLocalTranscriptText(publicDir, merged.textFiles.eng?.path)
          );
          const burmSummary = extractPlainTextSummary(
            readLocalTranscriptText(publicDir, merged.textFiles.burm?.path)
          );

          const displayTitle =
            merged.customTitle?.vi?.trim() ||
            vietSummary.title ||
            merged.customTitle?.en?.trim() ||
            engSummary.title ||
            `${merged.number && !isDatedTeacherNumber(merged.number) ? `${merged.number}. ` : ''}${merged.slugTitle}`;

          const description =
            vietSummary.excerpt ||
            engSummary.excerpt ||
            burmSummary.excerpt ||
            `Đọc và nghe ${displayTitle} bằng tiếng Việt, tiếng Anh và tiếng Miến Điện tại Vipassanā Bhāvanā.`;

          const paragraphs =
            vietSummary.paragraphs.length > 0
              ? vietSummary.paragraphs
              : engSummary.paragraphs.length > 0
                ? engSummary.paragraphs
                : burmSummary.paragraphs;

          const canonicalUrl = buildCanonicalUrl(siteBase, routePath);
          const ogImageUrl = `${siteBase}${DEFAULT_OG_IMAGE_PATH}`;

          const audioList = Object.entries(merged.audioFiles).map(([lang, ref]) => ({
            '@type': 'AudioObject',
            name: `${displayTitle} (${lang.toUpperCase()})`,
            contentUrl: ref.url.startsWith('http') ? ref.url : `${siteBase}${ref.url}`,
            inLanguage: lang === 'viet' ? 'vi' : lang === 'burm' ? 'my' : 'en',
          }));

          const articleSchema: Record<string, unknown> = {
            '@type': 'Article',
            headline: displayTitle,
            description,
            inLanguage: (
              Object.keys(merged.textFiles).length > 0
                ? Object.keys(merged.textFiles)
                : Object.keys(merged.audioFiles)
            ).map((k) => (k === 'viet' ? 'vi' : k === 'burm' ? 'my' : 'en')),
            author: {
              '@type': 'Person',
              name: merged.sayadaw === 'Unknown' ? 'Vipassanā Bhāvanā' : merged.sayadaw,
            },
            publisher: {
              '@type': 'Organization',
              name: 'Vipassanā Bhāvanā',
              url: `${siteBase}/`,
            },
            mainEntityOfPage: canonicalUrl,
            url: canonicalUrl,
            image: ogImageUrl,
            ...(merged.dateRaw ? { datePublished: merged.dateRaw } : {}),
            ...(audioList.length > 0 ? { associatedMedia: audioList } : {}),
          };

          const breadcrumbSchema = buildDiscourseBreadcrumbJsonLd(
            siteBase,
            merged,
            displayTitle
          );

          const prerenderHtml = [
            `<main style="max-width:860px;margin:2rem auto;padding:0 1.25rem;font-family:system-ui,sans-serif;color:#14221d;background:#ffffff">`,
            `<nav aria-label="Breadcrumb"><a href="/">Vipassanā Bhāvanā</a> / <a href="${isPractice ? '/tips' : '/discourses'}">${isPractice ? 'Sổ tay thực hành' : 'Pháp thoại'}</a></nav>`,
            `<h1>${escapeHtml(displayTitle)}</h1>`,
            engSummary.title && engSummary.title !== displayTitle
              ? `<p><em>${escapeHtml(engSummary.title)}</em></p>`
              : '',
            `<p>${escapeHtml(merged.lineage)}${merged.sayadaw && merged.sayadaw !== 'Unknown' ? ` · ${escapeHtml(merged.sayadaw)}` : ''}${merged.dateDisplayViet ? ` · ${escapeHtml(merged.dateDisplayViet)}` : ''}</p>`,
            ...paragraphs.slice(0, 4).map((p) => `<p>${escapeHtml(p)}</p>`),
            `</main>`,
          ]
            .filter(Boolean)
            .join('');

          itemRoutes.push({
            path: routePath,
            title: `${displayTitle} — Vipassanā Bhāvanā`,
            description,
            keywords: [
              ...BASE_SEO_KEYWORDS,
              ...(merged.keywords ?? []),
              merged.lineage,
              ...(merged.sayadaw !== 'Unknown' ? [merged.sayadaw] : []),
            ],
            priority: '0.8',
            changefreq: 'monthly',
            robots: 'index, follow',
            prerenderHtml,
            jsonLd: {
              '@context': 'https://schema.org',
              '@graph': [articleSchema, breadcrumbSchema],
            },
          });

          const linkItem = {
            path: routePath,
            title: displayTitle,
            summary: description,
            sayadaw: merged.sayadaw,
            lineage: merged.lineage,
          };
          if (isPractice) {
            practiceLinks.push(linkItem);
          } else {
            discourseLinks.push(linkItem);
          }
      }

      const navLinksHtml = [
        '<nav aria-label="Primary">',
        '  <a href="/">Trang chủ</a> | ',
        '  <a href="/discourses">Pháp thoại</a> | ',
        ...(archiveBooks.length + fileBooks.books.length > 0
          ? [`  <a href="/books">${BOOKS_COPY.vi.nav}</a> | `]
          : []),
        '  <a href="/lineage">Dòng thiền</a> | ',
        '  <a href="/tips">Sổ tay thực hành</a> | ',
        '  <a href="/favorites">Của tôi</a>',
        '</nav>',
      ].join('');

      const listHtml = (items: Array<{ path: string; title: string }>) =>
        items.length > 0
          ? `<ul>${items
              .map(
                (i) =>
                  `<li><a href="${escapeHtml(i.path)}">${escapeHtml(i.title)}</a></li>`
              )
              .join('')}</ul>`
          : '';

      // Collect dedicated `/teacher/<slug>` playlist routes for every Sayadaw
      const teacherMap = new Map<
        string,
        {
          slug: string;
          name: string;
          lineageName: string;
          bio: string;
        }
      >();
      for (const s of archiveSayadaws) {
        if (!s.name?.trim()) continue;
        const slug = buildTeacherUrlSlug(s.name);
        const lineageName =
          archiveLineages.find((l) => l.id === s.lineageId)?.name || '';
        const bio = s.bio?.vi?.trim() || s.bio?.en?.trim() || '';
        if (!teacherMap.has(slug)) {
          teacherMap.set(slug, {
            slug,
            name: s.name.trim(),
            lineageName,
            bio,
          });
        }
      }
      for (const d of materializedDiscourses) {
        if (!d.sayadaw?.trim() || d.sayadaw === 'Unknown') continue;
        const slug = buildTeacherUrlSlug(d.sayadaw);
        if (!teacherMap.has(slug)) {
          teacherMap.set(slug, {
            slug,
            name: d.sayadaw.trim(),
            lineageName: d.lineage || '',
            bio: '',
          });
        }
      }

      const teacherLinks: Array<{ path: string; title: string }> = [];
      const teacherRoutes: StaticSeoRouteSpec[] = [];
      for (const teacher of teacherMap.values()) {
        const routePath = `/teacher/${teacher.slug}`;
        const talks = discourseLinks.filter(
          (item) => buildTeacherUrlSlug(item.sayadaw) === teacher.slug
        );
        const description =
          teacher.bio ||
          `Danh sách pháp thoại của ${teacher.name}${
            teacher.lineageName ? ` (${teacher.lineageName})` : ''
          } tại Vipassanā Bhāvanā.`;
        teacherLinks.push({
          path: routePath,
          title: teacher.lineageName
            ? `${teacher.name} (${teacher.lineageName})`
            : teacher.name,
        });
        teacherRoutes.push({
          path: routePath,
          title: `${teacher.name} — Pháp thoại — Vipassanā Bhāvanā`,
          description,
          keywords: [
            ...BASE_SEO_KEYWORDS,
            teacher.name,
            ...(teacher.lineageName ? [teacher.lineageName] : []),
          ],
          priority: '0.8',
          changefreq: 'weekly',
          robots: 'index, follow',
          prerenderHtml: `<main style="max-width:960px;margin:2rem auto;padding:0 1.25rem;font-family:system-ui,sans-serif;color:#14221d;background:#ffffff">${navLinksHtml}<h1>${escapeHtml(teacher.name)}</h1>${teacher.lineageName ? `<p>${escapeHtml(teacher.lineageName)}</p>` : ''}${teacher.bio ? `<p>${escapeHtml(teacher.bio)}</p>` : ''}${listHtml(talks)}</main>`,
          jsonLd: {
            '@context': 'https://schema.org',
            '@type': 'CollectionPage',
            name: `${teacher.name} — Pháp thoại — Vipassanā Bhāvanā`,
            description,
            url: buildCanonicalUrl(siteBase, routePath),
            inLanguage: ['vi', 'en', 'my'],
          },
        });
      }

      // `/books` and `/books/<id>`: talks grouped into chapters (ADR-022)
      const bookRoutes: StaticSeoRouteSpec[] = [];
      const addBookRoute = (
        routePath: string,
        name: string,
        description: string,
        bodyHtml: string
      ) =>
        bookRoutes.push({
          path: routePath,
          title: `${name} — Vipassanā Bhāvanā`,
          description,
          keywords: [...BASE_SEO_KEYWORDS, BOOKS_COPY.vi.nav, name],
          priority: '0.8',
          changefreq: 'weekly',
          robots: 'index, follow',
          prerenderHtml: `<main style="max-width:960px;margin:2rem auto;padding:0 1.25rem;font-family:system-ui,sans-serif;color:#14221d;background:#ffffff">${navLinksHtml}<h1>${escapeHtml(name)}</h1><p>${escapeHtml(description)}</p>${bodyHtml}</main>`,
          jsonLd: {
            '@context': 'https://schema.org',
            '@type': 'CollectionPage',
            name: `${name} — Vipassanā Bhāvanā`,
            description,
            url: buildCanonicalUrl(siteBase, routePath),
            inLanguage: ['vi', 'en', 'my'],
          },
        });
      const resolvedBooks = resolveAudioBooks(
        [...archiveBooks, ...fileBooks.books.map((b) => b.book)],
        [
          ...materializedDiscourses,
          ...fileBooks.books.flatMap((b) => b.records),
        ],
        discourseMetaMap
      );
      const viText = (text?: { vi?: string; en?: string }) =>
        text?.vi || text?.en || '';
      if (resolvedBooks.length > 0) {
        addBookRoute(
          '/books',
          BOOKS_COPY.vi.title,
          BOOKS_COPY.vi.subtitle,
          listHtml(
            resolvedBooks.map((b) => ({
              path: `/books/${b.id}`,
              title: viText(b.title),
            }))
          )
        );
      }
      const buildAttributionHtml = ({ attribution }: ResolvedBook): string =>
        attribution
          ? describeAttribution(BOOKS_COPY.vi, attribution, 'vi')
              .map((line) => `<p>${escapeHtml(line)}</p>`)
              .join('')
          : '';
      const linkByPath = new Map(discourseLinks.map((l) => [l.path, l]));
      for (const book of resolvedBooks) {
        addBookRoute(
          `/books/${book.id}`,
          viText(book.title),
          viText(book.description) ||
            (book.attribution
              ? `Đọc ${viText(book.title)} — ${book.attribution.author}.`
              : `Nghe trọn ${viText(book.title)}.`),
          buildAttributionHtml(book) + book.chapters
            .map(
              (c) =>
                `<h2>${escapeHtml(
                  [viText(c.label), viText(c.title)].filter(Boolean).join(' · ')
                )}</h2><ul>${c.talks
                  .map(({ title, record }) => {
                    const link =
                      record?.collection === 'books'
                        ? { path: `/books/${record.urlSlug}`, title: record.slugTitle }
                        : record && linkByPath.get(`/discourse/${record.urlSlug}`);
                    return link
                      ? `<li><a href="${escapeHtml(link.path)}">${escapeHtml(link.title)}</a></li>`
                      : `<li>${escapeHtml(viText(title))}</li>`;
                  })
                  .join('')}</ul>`
            )
            .join('')
        );
        // Every track of a file book has its own reading page.
        for (const chapter of book.chapters) {
          for (const record of chapter.records) {
            if (record.collection !== 'books') continue;
            const ref =
              record.textFiles.viet ?? record.textFiles.eng ?? record.textFiles.burm;
            const { title, body } = splitBookText(
              readLocalTranscriptText(publicDir, ref?.path)
            );
            const paragraphs = body.split(/\r?\n/).filter((line) => line.trim());
            addBookRoute(
              `/books/${record.urlSlug}`,
              `${title} — ${viText(book.title)}`,
              paragraphs.join(' ').slice(0, 158).trim(),
              `<p><a href="/books/${book.id}">${escapeHtml(viText(book.title))}</a> · ${escapeHtml(
                chapterLabel(BOOKS_COPY.vi, chapter, 'vi')
              )}</p>${buildAttributionHtml(book)}${paragraphs
                .slice(0, 4)
                .map((p) => `<p>${escapeHtml(p)}</p>`)
                .join('')}`
            );
          }
        }
      }

      const sectionRoutes: StaticSeoRouteSpec[] = [
        {
          path: '/',
          title: 'Vipassanā Bhāvanā — Pháp Thoại & Trilingual Dhamma Archive',
          description:
            'Đọc và nghe Pháp thoại Theravāda ba ngôn ngữ (Việt, Anh, Miến Điện), sổ tay thực hành Vipassanā, dòng thiền, lịch các hoạt động và biểu mẫu.',
          keywords: BASE_SEO_KEYWORDS,
          priority: '1.0',
          changefreq: 'weekly',
          robots: 'index, follow',
          prerenderHtml: `<main style="max-width:960px;margin:2rem auto;padding:0 1.25rem;font-family:system-ui,sans-serif;color:#14221d;background:#ffffff">${navLinksHtml}<h1>Vipassanā Bhāvanā — Pháp Thoại &amp; Sổ Tay Thực Hành Minh Sát</h1><p>Thư viện Pháp thoại Theravāda ba ngôn ngữ Việt, Anh, Miến Điện kèm pháp âm, sổ tay thực hành thiền Minh Sát và lịch các hoạt động cộng đồng.</p><h2>Pháp thoại</h2>${listHtml(discourseLinks)}<h2>Sổ tay thực hành</h2>${listHtml(practiceLinks)}</main>`,
          jsonLd: {
            '@context': 'https://schema.org',
            '@type': 'WebSite',
            name: 'Vipassanā Bhāvanā',
            alternateName: ['Vipassana Bhavana', 'The Art of Noting', 'Pháp Thoại Minh Sát'],
            url: `${siteBase}/`,
            description:
              'Theravāda Vipassanā trilingual Dhamma archive featuring Vietnamese, English, and Burmese discourses, audio recordings, practice tips, lineage profiles, and community activities.',
            inLanguage: ['vi', 'en', 'my'],
          },
        },
        {
          path: '/discourses',
          title: 'Pháp thoại Theravāda 3 Ngôn Ngữ — Vipassanā Bhāvanā',
          description:
            'Danh sách Pháp thoại Minh Sát (Vipassanā) có văn bản đối chiếu tiếng Việt, tiếng Anh, tiếng Miến Điện kèm pháp âm theo từng mốc thời gian.',
          keywords: [...BASE_SEO_KEYWORDS, 'Ovada Katha', 'Aung Thu Kha'],
          priority: '0.9',
          changefreq: 'weekly',
          robots: 'index, follow',
          prerenderHtml: `<main style="max-width:960px;margin:2rem auto;padding:0 1.25rem;font-family:system-ui,sans-serif;color:#14221d;background:#ffffff">${navLinksHtml}<h1>Pháp thoại Minh Sát</h1>${listHtml(discourseLinks)}</main>`,
          jsonLd: {
            '@context': 'https://schema.org',
            '@type': 'CollectionPage',
            name: 'Pháp thoại — Vipassanā Bhāvanā',
            url: buildCanonicalUrl(siteBase, '/discourses'),
            inLanguage: ['vi', 'en', 'my'],
          },
        },
        {
          path: '/lineage',
          title: 'Dòng thiền & Chư vị Thiền sư — Vipassanā Bhāvanā',
          description:
            'Tìm hiểu truyền thừa Dòng thiền Theravāda Vipassanā, tiểu sử các vị Thiền sư và tài liệu học tập theo từng dòng thiền.',
          keywords: [...BASE_SEO_KEYWORDS, 'Lineage', 'Sayadaw'],
          priority: '0.8',
          changefreq: 'monthly',
          robots: 'index, follow',
          prerenderHtml: `<main style="max-width:960px;margin:2rem auto;padding:0 1.25rem;font-family:system-ui,sans-serif;color:#14221d;background:#ffffff">${navLinksHtml}<h1>Dòng thiền &amp; Chư vị Thiền sư</h1><p>Truyền thừa giáo pháp và hồ sơ các dòng thiền Minh Sát tại Vipassanā Bhāvanā.</p>${listHtml(teacherLinks)}</main>`,
          jsonLd: {
            '@context': 'https://schema.org',
            '@type': 'CollectionPage',
            name: 'Dòng thiền — Vipassanā Bhāvanā',
            url: buildCanonicalUrl(siteBase, '/lineage'),
            inLanguage: ['vi', 'en', 'my'],
          },
        },
        {
          path: '/tips',
          title: 'Sổ tay thực hành Thiền Minh Sát — Vipassanā Bhāvanā',
          description:
            'Hướng dẫn thực hành thiền Minh Sát (Aloke Pay Tayar) 3 ngôn ngữ, ghi chú hành thiền hằng ngày, infographic và truyện ngắn minh họa.',
          keywords: [...BASE_SEO_KEYWORDS, 'Aloke Pay Tayar', 'Practice Guides'],
          priority: '0.9',
          changefreq: 'weekly',
          robots: 'index, follow',
          prerenderHtml: `<main style="max-width:960px;margin:2rem auto;padding:0 1.25rem;font-family:system-ui,sans-serif;color:#14221d;background:#ffffff">${navLinksHtml}<h1>Sổ tay thực hành Minh Sát</h1>${listHtml(practiceLinks)}</main>`,
          jsonLd: {
            '@context': 'https://schema.org',
            '@type': 'CollectionPage',
            name: 'Sổ tay thực hành — Vipassanā Bhāvanā',
            url: buildCanonicalUrl(siteBase, '/tips'),
            inLanguage: ['vi', 'en', 'my'],
          },
        },
        {
          path: '/events',
          title: 'Lịch các hoạt động & Khóa thiền — Vipassanā Bhāvanā',
          description:
            'Lịch các khóa thiền, buổi pháp thoại và hoạt động tu học cộng đồng Vipassanā Bhāvanā.',
          keywords: [...BASE_SEO_KEYWORDS, 'Khóa thiền', 'Retreat schedule'],
          priority: '0.7',
          changefreq: 'weekly',
          robots: 'index, follow',
          prerenderHtml: `<main style="max-width:960px;margin:2rem auto;padding:0 1.25rem;font-family:system-ui,sans-serif;color:#14221d;background:#ffffff">${navLinksHtml}<h1>Lịch các hoạt động</h1><p>Theo dõi lịch khóa thiền và các buổi sinh hoạt cộng đồng tại Vipassanā Bhāvanā.</p></main>`,
          jsonLd: {
            '@context': 'https://schema.org',
            '@type': 'CollectionPage',
            name: 'Lịch các hoạt động — Vipassanā Bhāvanā',
            url: buildCanonicalUrl(siteBase, '/events'),
            inLanguage: ['vi', 'en', 'my'],
          },
        },
        {
          path: '/forms',
          title: 'Biểu mẫu đăng ký & Liên hệ — Vipassanā Bhāvanā',
          description:
            'Biểu mẫu đăng ký tham dự khóa thiền, trình pháp và đóng góp tài liệu cộng đồng Vipassanā Bhāvanā.',
          keywords: [...BASE_SEO_KEYWORDS, 'Đăng ký khóa thiền'],
          priority: '0.6',
          changefreq: 'monthly',
          robots: 'index, follow',
          prerenderHtml: `<main style="max-width:960px;margin:2rem auto;padding:0 1.25rem;font-family:system-ui,sans-serif;color:#14221d;background:#ffffff">${navLinksHtml}<h1>Biểu mẫu</h1><p>Đăng ký tham dự và kết nối cộng đồng thực hành Minh Sát.</p></main>`,
          jsonLd: {
            '@context': 'https://schema.org',
            '@type': 'WebPage',
            name: 'Biểu mẫu — Vipassanā Bhāvanā',
            url: buildCanonicalUrl(siteBase, '/forms'),
            inLanguage: ['vi', 'en', 'my'],
          },
        },
        {
          path: '/utilities',
          title: 'Tiện ích khác — Lịch hoạt động & Biểu mẫu — Vipassanā Bhāvanā',
          description:
            'Theo dõi lịch các hoạt động, khóa thiền, giờ hành thiền nhóm và biểu mẫu đăng ký của cộng đồng Vipassanā Bhāvanā.',
          keywords: [...BASE_SEO_KEYWORDS, 'Lịch hoạt động', 'Biểu mẫu'],
          priority: '0.7',
          changefreq: 'weekly',
          robots: 'index, follow',
          prerenderHtml: `<main style="max-width:960px;margin:2rem auto;padding:0 1.25rem;font-family:system-ui,sans-serif;color:#14221d;background:#ffffff">${navLinksHtml}<h1>Tiện ích khác</h1><p>Lịch các hoạt động và biểu mẫu cộng đồng Vipassanā Bhāvanā.</p></main>`,
          jsonLd: {
            '@context': 'https://schema.org',
            '@type': 'CollectionPage',
            name: 'Tiện ích khác — Vipassanā Bhāvanā',
            url: buildCanonicalUrl(siteBase, '/utilities'),
            inLanguage: ['vi', 'en', 'my'],
          },
        },
        {
          path: '/favorites',
          title: 'Danh sách ưa thích (Playlist) & Ghi chú cá nhân — Vipassanā Bhāvanā',
          description:
            'Playlist Pháp thoại ưa thích nghe liên tiếp và ghi chú hành thiền cá nhân lưu trực tiếp trên thiết bị của bạn.',
          keywords: [...BASE_SEO_KEYWORDS],
          priority: '0.2',
          changefreq: 'monthly',
          robots: 'noindex, follow',
          prerenderHtml: `<main style="max-width:960px;margin:2rem auto;padding:0 1.25rem;font-family:system-ui,sans-serif;color:#14221d;background:#ffffff">${navLinksHtml}<h1>Danh sách ưa thích</h1><p>Playlist các bài Pháp thoại ưa thích nghe liên tiếp và ghi chú cá nhân của thiền sinh.</p></main>`,
          jsonLd: {
            '@context': 'https://schema.org',
            '@type': 'WebPage',
            name: 'Danh sách ưa thích — Vipassanā Bhāvanā',
            url: buildCanonicalUrl(siteBase, '/favorites'),
            inLanguage: ['vi', 'en', 'my'],
          },
        },
        {
          path: '/playlist',
          title: 'Danh sách ưa thích (Playlist) — Vipassanā Bhāvanā',
          description:
            'Playlist Pháp thoại ưa thích nghe liên tiếp và ghi chú hành thiền cá nhân lưu trực tiếp trên thiết bị của bạn.',
          keywords: [...BASE_SEO_KEYWORDS],
          priority: '0.2',
          changefreq: 'monthly',
          robots: 'noindex, follow',
          prerenderHtml: `<main style="max-width:960px;margin:2rem auto;padding:0 1.25rem;font-family:system-ui,sans-serif;color:#14221d;background:#ffffff">${navLinksHtml}<h1>Danh sách ưa thích</h1><p>Playlist các bài Pháp thoại ưa thích nghe liên tiếp và ghi chú cá nhân của thiền sinh.</p></main>`,
          jsonLd: {
            '@context': 'https://schema.org',
            '@type': 'WebPage',
            name: 'Danh sách ưa thích — Vipassanā Bhāvanā',
            url: buildCanonicalUrl(siteBase, '/favorites'),
            inLanguage: ['vi', 'en', 'my'],
          },
        },
        {
          path: '/redistribution-policy',
          title: 'Quy định chia sẻ Pháp bảo — Vipassanā Bhāvanā',
          description:
            'Quy định chia sẻ Pháp bảo (Redistribution Policy) tại theartofnoting.com trên tinh thần Pháp thí miễn phí.',
          keywords: [...BASE_SEO_KEYWORDS, 'Dhamma-dana', 'Redistribution Policy'],
          priority: '0.5',
          changefreq: 'monthly',
          robots: 'index, follow',
          prerenderHtml: `<main style="max-width:960px;margin:2rem auto;padding:0 1.25rem;font-family:system-ui,sans-serif;color:#14221d;background:#ffffff">${navLinksHtml}<h1>Quy định chia sẻ Pháp bảo</h1><p>Toàn bộ bài giảng, bản dịch và tệp âm thanh được chia sẻ hoàn toàn miễn phí trên tinh thần Pháp thí.</p></main>`,
          jsonLd: {
            '@context': 'https://schema.org',
            '@type': 'WebPage',
            name: 'Quy định chia sẻ Pháp bảo — Vipassanā Bhāvanā',
            url: buildCanonicalUrl(siteBase, '/redistribution-policy'),
            inLanguage: ['vi', 'en', 'my'],
          },
        },
        {
          path: '/admin',
          title: 'Quản trị — Vipassanā Bhāvanā',
          description: 'Trang quản trị nội dung Vipassanā Bhāvanā.',
          keywords: ['Vipassanā Bhāvanā'],
          priority: '0.1',
          changefreq: 'monthly',
          robots: 'noindex, nofollow',
          prerenderHtml: '',
          jsonLd: {
            '@context': 'https://schema.org',
            '@type': 'WebPage',
            name: 'Admin — Vipassanā Bhāvanā',
          },
        },
        {
          path: '/drive-backup',
          title: 'Google Drive Audio Backup — Vipassanā Bhāvanā',
          description: 'Internal Google Drive audio backup tool for Vipassanā Bhāvanā.',
          keywords: ['Vipassanā Bhāvanā'],
          priority: '0.1',
          changefreq: 'monthly',
          robots: 'noindex, nofollow',
          prerenderHtml: '',
          jsonLd: {
            '@context': 'https://schema.org',
            '@type': 'WebPage',
            name: 'Google Drive Audio Backup — Vipassanā Bhāvanā',
          },
        },
        ...(() => {
          const editingHierarchy = buildEditingHierarchy(
            [...materializedDiscourses, ...materializedPractice],
            archiveLineages,
            archiveSayadaws
          );
          const paths = new Set<string>([buildBurmeseEditingPath({})]);
          for (const lin of editingHierarchy) {
            paths.add(buildBurmeseEditingPath({ lineage: lin.slug }));
            for (const say of lin.sayadaws) {
              paths.add(
                buildBurmeseEditingPath({
                  lineage: lin.slug,
                  sayadaw: say.slug,
                })
              );
              for (const disc of say.discourses) {
                paths.add(
                  buildBurmeseEditingPath({
                    lineage: lin.slug,
                    sayadaw: say.slug,
                    discourse: disc.slug,
                  })
                );
              }
            }
          }
          // Pages for the older addresses, so links already shared still answer HTTP 200.
          const current = buildBurmeseEditingPath({});
          const aliases = Array.from(paths, (p) => p.replace(current, '/burmese_editing'));
          return ['/proof_read', ...aliases, ...paths].map(
            (editingPath): StaticSeoRouteSpec => ({
              path: editingPath,
              title: 'Burmese Proofreading — Vipassanā Bhāvanā',
              description:
                'Help check and correct Burmese Dhamma talk transcripts.',
              keywords: ['Vipassanā Bhāvanā'],
              priority: '0.1',
              changefreq: 'monthly',
              robots: 'noindex, nofollow',
              prerenderHtml: '',
              jsonLd: {
                '@context': 'https://schema.org',
                '@type': 'WebPage',
                name: 'Burmese Proofreading — Vipassanā Bhāvanā',
              },
            })
          );
        })(),
      ];

      const allRoutes = [...sectionRoutes, ...bookRoutes, ...teacherRoutes, ...itemRoutes];
      const today = new Date().toISOString().slice(0, 10);

      // 3. Emit real static HTTP-200 HTML pages for every route
      for (const route of allRoutes) {
        const renderedHtml = renderStaticSeoHtml({
          templateHtml,
          siteBase,
          route,
        });
        writeRouteHtml(distDir, route.path, renderedHtml);
      }

      // 4. Emit clean non-hash sitemap.xml & robots.txt
      const sitemapXml = buildSitemapXml(siteBase, allRoutes, today);
      fs.writeFileSync(path.join(distDir, 'sitemap.xml'), sitemapXml, 'utf-8');
      fs.writeFileSync(
        path.join(distDir, 'robots.txt'),
        buildRobotsTxt(siteBase),
        'utf-8'
      );
    },
  };
}

export default defineConfig(() => {
  return {
    base: process.env.VITE_BASE_PATH || '/',
    plugins: [
      react(),
      tailwindcss(),
      generateStaticManifestAndSeoPlugin(),
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) return;
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, { recursive: true, force: true });
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    build: {
      sourcemap: false,
    },
    server: {
      host: '0.0.0.0',
      port: 3000,
      allowedHosts: true as const,
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
