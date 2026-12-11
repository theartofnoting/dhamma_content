import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { defineConfig, type Plugin } from 'vite';
import {
  buildCatalogFromEntries,
  encodeAssetPath,
  mergeDiscourseWithMeta,
  type DiscourseMetaLike,
  type RawAssetEntry,
} from './src/shared/catalog';

function walkAssetsDir(dir: string, rootDir: string, entries: RawAssetEntry[]): void {
  if (!fs.existsSync(dir)) return;
  for (const dirent of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, dirent.name);
    if (dirent.isDirectory()) {
      // Skip editorial images & uploaded photo folders
      const dirLower = dirent.name.toLowerCase();
      if ((dirLower === 'images' || dirLower === 'aistudio') && path.basename(dir) === 'assets') {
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

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function generateStaticManifestAndSeoPlugin(): Plugin {
  return {
    name: 'generate-static-manifest-and-seo',
    apply: 'build',
    closeBundle(error?: Error): void {
      if (error) return;
      const publicDir = path.resolve(__dirname, 'public');
      const distDir = path.resolve(__dirname, 'dist');
      if (!fs.existsSync(distDir)) return;

      const entries: RawAssetEntry[] = [];
      walkAssetsDir(path.join(publicDir, 'assets'), publicDir, entries);

      const owner = (process.env.VITE_GITHUB_OWNER || 'theartofnoting').trim();
      const repo = (process.env.VITE_GITHUB_REPO || 'dhamma_content').trim();
      const manifest = buildCatalogFromEntries(entries, `${owner}/${repo}`);

      // Read optional archive.json overrides so sitemap.xml emits clean final slugs
      let discourseMetaMap: Record<string, DiscourseMetaLike> = {};
      let practiceMetaMap: Record<string, DiscourseMetaLike> = {};
      const archivePath = path.join(publicDir, 'content', 'archive.json');
      if (fs.existsSync(archivePath)) {
        try {
          const parsed = JSON.parse(fs.readFileSync(archivePath, 'utf-8')) as {
            discourseMeta?: Record<string, DiscourseMetaLike>;
            practiceMeta?: Record<string, DiscourseMetaLike>;
          };
          discourseMetaMap = parsed.discourseMeta ?? {};
          practiceMetaMap = parsed.practiceMeta ?? {};
        } catch {
          discourseMetaMap = {};
          practiceMetaMap = {};
        }
      }

      // 1. Static zero-hardcode assets manifest for GitHub Pages
      fs.writeFileSync(
        path.join(distDir, 'assets-manifest.json'),
        JSON.stringify(manifest, null, 2),
        'utf-8'
      );

      // 2. Auto-generated static sitemap.xml & robots.txt for SEO crawlers
      const siteBase = (
        process.env.VITE_SITE_URL ||
        `https://${owner}.github.io/${repo}`
      ).replace(/\/+$/, '');
      const today = new Date().toISOString().slice(0, 10);

      const urls: Array<{ loc: string; priority: string }> = [
        { loc: `${siteBase}/`, priority: '1.0' },
        { loc: `${siteBase}/#discourses`, priority: '0.9' },
        { loc: `${siteBase}/#lineage`, priority: '0.8' },
        { loc: `${siteBase}/#tips`, priority: '0.8' },
        { loc: `${siteBase}/#events`, priority: '0.7' },
        { loc: `${siteBase}/#forms`, priority: '0.6' },
      ];

      for (const group of manifest.teachers) {
        for (const d of group.discourses) {
          const isPractice = d.collection === 'practice';
          const metaOverride = isPractice
            ? practiceMetaMap[d.id]
            : discourseMetaMap[d.id];
          const merged = mergeDiscourseWithMeta(d, metaOverride);
          urls.push({
            loc: `${siteBase}/#${isPractice ? 'practice' : 'discourse'}/${merged.urlSlug}`,
            priority: '0.8',
          });
        }
      }

      const sitemapXml = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
        ...urls.map(
          (u) =>
            `  <url>\n    <loc>${escapeXml(u.loc)}</loc>\n    <lastmod>${today}</lastmod>\n    <priority>${u.priority}</priority>\n  </url>`
        ),
        '</urlset>',
        '',
      ].join('\n');

      fs.writeFileSync(path.join(distDir, 'sitemap.xml'), sitemapXml, 'utf-8');
      fs.writeFileSync(
        path.join(distDir, 'robots.txt'),
        `User-agent: *\nAllow: /\n\nSitemap: ${siteBase}/sitemap.xml\n`,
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
    server: {
      host: '0.0.0.0',
      port: 3000,
      allowedHosts: true as const,
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
