import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import {
  buildArchiveOrgPublicUrl,
  registerArchiveOrgUrlInArchiveJson,
  shouldHostOnArchiveOrg,
  validateArchiveOrgIdentifier,
  validateArchiveOrgRemoteFilename,
} from "./archiveOrgUpload.ts";

test("validateArchiveOrgIdentifier and filename reject path traversal and invalid chars", () => {
  assert.equal(
    validateArchiveOrgIdentifier("vipassana-bhavana-discourses"),
    "vipassana-bhavana-discourses"
  );
  assert.throws(() => validateArchiveOrgIdentifier("../etc"));
  assert.throws(() => validateArchiveOrgIdentifier("a"));

  assert.equal(
    validateArchiveOrgRemoteFilename("4.004_Bhavanga_Citta_19.7.2025_eng.mp3"),
    "4.004_Bhavanga_Citta_19.7.2025_eng.mp3"
  );
  assert.equal(
    validateArchiveOrgRemoteFilename("00-loi-mo-dau/001-anh-sang-than-thong_viet.mp3"),
    "00-loi-mo-dau/001-anh-sang-than-thong_viet.mp3"
  );
  assert.throws(() => validateArchiveOrgRemoteFilename("../secret.mp3"));
  assert.throws(() => validateArchiveOrgRemoteFilename("/leading/slash.mp3"));
  assert.throws(() => validateArchiveOrgRemoteFilename("00-ch/../evil.mp3"));
  assert.throws(() => validateArchiveOrgRemoteFilename("notes.txt"));
});

test("buildArchiveOrgPublicUrl builds canonical archive.org download link", () => {
  const url = buildArchiveOrgPublicUrl(
    "vipassana-bhavana-discourses",
    "4.004_Bhavanga_Citta_19.7.2025_eng.mp3"
  );
  assert.equal(
    url,
    "https://archive.org/download/vipassana-bhavana-discourses/4.004_Bhavanga_Citta_19.7.2025_eng.mp3"
  );

  const bookUrl = buildArchiveOrgPublicUrl(
    "theartofnoting-divine-light-and-dhamma-light",
    "00-loi-mo-dau/001-anh-sang-than-thong_viet.mp3"
  );
  assert.equal(
    bookUrl,
    "https://archive.org/download/theartofnoting-divine-light-and-dhamma-light/00-loi-mo-dau/001-anh-sang-than-thong_viet.mp3"
  );
});

test("shouldHostOnArchiveOrg applies 18 MB default threshold accurately (short -> GitHub, long -> Archive.org)", () => {
  assert.equal(shouldHostOnArchiveOrg(1_500_000), false);
  assert.equal(shouldHostOnArchiveOrg(10 * 1024 * 1024), false);
  assert.equal(shouldHostOnArchiveOrg(18 * 1024 * 1024), true);
  assert.equal(shouldHostOnArchiveOrg(28 * 1024 * 1024), true);
});

test("registerArchiveOrgUrlInArchiveJson writes externalAudioUrls atomically", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "archive-org-test-"));
  const jsonPath = path.join(tmpDir, "archive.json");
  fs.writeFileSync(
    jsonPath,
    JSON.stringify({ version: 2, updatedAt: "2026-01-01T00:00:00.000Z", discourseMeta: {} }),
    "utf8"
  );

  try {
    registerArchiveOrgUrlInArchiveJson({
      archiveJsonPath: jsonPath,
      recordId: "discourses/aung-thu-kha/4.004_bhavanga_citta_19.7.2025",
      lang: "eng",
      publicUrl:
        "https://archive.org/download/vipassana-bhavana-discourses/4.004_Bhavanga_Citta_19.7.2025_eng.mp3",
    });

    const saved = JSON.parse(fs.readFileSync(jsonPath, "utf8")) as {
      discourseMeta: Record<string, { externalAudioUrls?: Record<string, string> }>;
    };
    assert.equal(
      saved.discourseMeta["discourses/aung-thu-kha/4.004_bhavanga_citta_19.7.2025"]
        .externalAudioUrls?.eng,
      "https://archive.org/download/vipassana-bhavana-discourses/4.004_Bhavanga_Citta_19.7.2025_eng.mp3"
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
