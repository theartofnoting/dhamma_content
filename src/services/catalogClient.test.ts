import assert from "node:assert/strict";
import test from "node:test";
import {
  buildRawGitHubUrl,
  isValidTranscriptText,
  resolvePublicUrlWithBase,
} from "./catalogClient";

test("resolvePublicUrlWithBase is 100% idempotent with GitHub Pages base path (/dhamma_content/)", () => {
  const base = "/dhamma_content/";
  const raw = "/assets/discourses/text/Aung%20Thu%20Kha/001_Ovada_Katha_21.9.2024_viet.txt";

  const once = resolvePublicUrlWithBase(raw, base);
  assert.equal(
    once,
    "/dhamma_content/assets/discourses/text/Aung%20Thu%20Kha/001_Ovada_Katha_21.9.2024_viet.txt"
  );

  // Calling a second time MUST NOT produce /dhamma_content/dhamma_content/...
  const twice = resolvePublicUrlWithBase(once, base);
  assert.equal(twice, once);

  // Absolute URLs pass through untouched
  const abs = "https://raw.githubusercontent.com/theartofnoting/dhamma_content/main/public/assets/discourses/text/Aung%20Thu%20Kha/001_Ovada_Katha_21.9.2024_viet.txt";
  assert.equal(resolvePublicUrlWithBase(abs, base), abs);

  // Root base "/" keeps single leading slash
  assert.equal(resolvePublicUrlWithBase(raw, "/"), raw);
});

test("isValidTranscriptText rejects SPA HTML 404 fallback pages and accepts real transcripts", () => {
  assert.equal(
    isValidTranscriptText("<!doctype html><html><body>404</body></html>", "text/html"),
    false
  );
  assert.equal(
    isValidTranscriptText("<!DOCTYPE html>\n<html lang=\"vi\">", "text/plain"),
    false
  );
  assert.equal(
    isValidTranscriptText("   ", "text/plain"),
    false
  );
  assert.equal(
    isValidTranscriptText(
      "Title (Vietnamese): Số 001. Lời huấn thị Ovada Katha. Ngày 21 tháng 9 năm 2024.\n\n[00:00] Speaker 1 Hôm nay...",
      "text/plain; charset=utf-8"
    ),
    true
  );
});

test("buildRawGitHubUrl encodes spaces in folder paths accurately", () => {
  const url = buildRawGitHubUrl(
    { owner: "theartofnoting", repo: "dhamma_content", branch: "main" },
    "public/assets/discourses/text/Aung Thu Kha/001_Ovada_Katha_21.9.2024_viet.txt"
  );
  assert.equal(
    url,
    "https://raw.githubusercontent.com/theartofnoting/dhamma_content/main/public/assets/discourses/text/Aung%20Thu%20Kha/001_Ovada_Katha_21.9.2024_viet.txt"
  );
});
