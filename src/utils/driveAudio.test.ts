import assert from "node:assert/strict";
import test from "node:test";
import {
  buildDriveEmbedPreviewUrl,
  buildDriveProxyAudioUrl,
  extractGoogleDriveFileId,
  isValidGoogleDriveFileId,
  resolvePlayableAudioSource,
} from "./driveAudio";

test("extractGoogleDriveFileId parses download, uc, and file/d URLs and rejects unsafe hosts", () => {
  assert.equal(
    extractGoogleDriveFileId(
      "https://drive.usercontent.google.com/download?id=1LpqCSLkX7cxlG1BmtUVvDDO2DHHR0fk6&export=download&confirm=t"
    ),
    "1LpqCSLkX7cxlG1BmtUVvDDO2DHHR0fk6"
  );
  assert.equal(
    extractGoogleDriveFileId(
      "https://drive.google.com/file/d/12WQpRxxtijksJSCsod-N2x8S-D4OG0Kp/view?usp=sharing"
    ),
    "12WQpRxxtijksJSCsod-N2x8S-D4OG0Kp"
  );
  assert.equal(
    extractGoogleDriveFileId(
      "https://raw.githubusercontent.com/theartofnoting/dhamma_content/main/public/assets/audio.mp3"
    ),
    null
  );
  assert.equal(
    extractGoogleDriveFileId("https://evil.example.com/download?id=1LpqCSLkX7cxlG1BmtUVvDDO2DHHR0fk6"),
    null
  );
  assert.equal(isValidGoogleDriveFileId("../etc/passwd"), false);
  assert.equal(isValidGoogleDriveFileId("1LpqCSLkX7cxlG1BmtUVvDDO2DHHR0fk6"), true);
});

test("resolvePlayableAudioSource routes Drive URLs to same-origin /api/drive-audio with Drive preview embed fallback", () => {
  const drive = resolvePlayableAudioSource(
    "https://drive.usercontent.google.com/download?id=1LpqCSLkX7cxlG1BmtUVvDDO2DHHR0fk6&export=download&confirm=t"
  );
  assert.equal(drive.driveFileId, "1LpqCSLkX7cxlG1BmtUVvDDO2DHHR0fk6");
  assert.equal(
    drive.primaryUrl,
    buildDriveProxyAudioUrl("1LpqCSLkX7cxlG1BmtUVvDDO2DHHR0fk6")
  );
  assert.equal(
    drive.embedFallbackUrl,
    buildDriveEmbedPreviewUrl("1LpqCSLkX7cxlG1BmtUVvDDO2DHHR0fk6")
  );

  const github = resolvePlayableAudioSource(
    "https://raw.githubusercontent.com/theartofnoting/dhamma_content/main/test.mp3"
  );
  assert.equal(github.driveFileId, null);
  assert.equal(github.embedFallbackUrl, null);
  assert.equal(
    github.primaryUrl,
    "https://raw.githubusercontent.com/theartofnoting/dhamma_content/main/test.mp3"
  );
});
