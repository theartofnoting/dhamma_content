import fs from "node:fs";
import path from "node:path";
import { encodeAssetPath, type RawAssetEntry } from "../shared/catalog";
import { scanFileBooks, type FileBookScan } from "../shared/fileBooks";
import type { ArchiveStoreData } from "../types/archive";

function listFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .flatMap((item) =>
      item.isDirectory()
        ? listFiles(path.join(dir, item.name))
        : item.isFile()
          ? [path.join(dir, item.name)]
          : []
    );
}

/** Scans `<publicDir>/assets/books/`. Used alike by the build, the audit and the dev server. */
export function scanFileBooksOnDisk(
  publicDir: string,
  archive: Partial<Pick<ArchiveStoreData, "audioBooks" | "sayadaws">> = {}
): FileBookScan {
  const entries = listFiles(path.join(publicDir, "assets", "books")).map(
    (file): RawAssetEntry => {
      const relative = path.relative(publicDir, file).split(path.sep).join("/");
      return {
        path: `public/${relative}`,
        size: fs.statSync(file).size,
        source: "local",
        url: `/${encodeAssetPath(relative)}`,
      };
    }
  );
  return scanFileBooks({
    entries,
    readFile: (repoPath) =>
      fs.readFileSync(path.join(publicDir, repoPath.slice("public/".length))),
    sayadaws: archive.sayadaws,
    reservedIds: archive.audioBooks?.map((book) => book.id),
  });
}
