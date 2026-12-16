import assert from "node:assert/strict";
import test from "node:test";
import {
  buildGoogleDriveFallbackOpenUrl,
  buildGoogleDrivePreviewEmbedUrl,
  extractGoogleDriveFileId,
  resolveAudioCrossOrigin,
} from "./audioCors.ts";

test("resolveAudioCrossOrigin keeps native audio in default no-cors mode", () => {
  assert.equal(
    resolveAudioCrossOrigin(
      "https://drive.usercontent.google.com/download?id=1LpqCSLkX7cxlG1BmtUVvDDO2DHHR0fk6&export=download&confirm=t"
    ),
    undefined
  );
  assert.equal(
    resolveAudioCrossOrigin(
      "https://raw.githubusercontent.com/theartofnoting/dhamma_content/main/public/assets/discourses/audio/Aung%20Thu%20Kha/3_eng/001.wav"
    ),
    undefined
  );
  assert.equal(
    resolveAudioCrossOrigin("/assets/discourses/audio/Aung%20Thu%20Kha/3_eng/001.wav"),
    undefined
  );
  assert.equal(resolveAudioCrossOrigin("blob:https://theartofnoting.com/123"), undefined);
  assert.equal(resolveAudioCrossOrigin(""), undefined);
});

test("extractGoogleDriveFileId, buildGoogleDrivePreviewEmbedUrl, and buildGoogleDriveFallbackOpenUrl extract valid Drive file IDs", () => {
  assert.equal(
    extractGoogleDriveFileId(
      "https://drive.usercontent.google.com/download?id=1LpqCSLkX7cxlG1BmtUVvDDO2DHHR0fk6&export=download&confirm=t"
    ),
    "1LpqCSLkX7cxlG1BmtUVvDDO2DHHR0fk6"
  );
  assert.equal(
    extractGoogleDriveFileId(
      "https://drive.google.com/file/d/1xCabYR8lIC1v1-FXsaAUefgF1uz51bd8/view"
    ),
    "1xCabYR8lIC1v1-FXsaAUefgF1uz51bd8"
  );
  assert.equal(
    buildGoogleDrivePreviewEmbedUrl(
      "https://drive.usercontent.google.com/download?id=1xCabYR8lIC1v1-FXsaAUefgF1uz51bd8&export=download&confirm=t"
    ),
    "https://drive.google.com/file/d/1xCabYR8lIC1v1-FXsaAUefgF1uz51bd8/preview"
  );
  assert.equal(
    buildGoogleDriveFallbackOpenUrl(
      "https://drive.usercontent.google.com/download?id=1xCabYR8lIC1v1-FXsaAUefgF1uz51bd8&export=download&confirm=t"
    ),
    "https://drive.google.com/file/d/1xCabYR8lIC1v1-FXsaAUefgF1uz51bd8/view"
  );

  assert.equal(
    buildGoogleDrivePreviewEmbedUrl("/assets/discourses/audio/Aung%20Thu%20Kha/3_eng/001.wav"),
    null
  );
  assert.equal(
    buildGoogleDriveFallbackOpenUrl("/assets/discourses/audio/Aung%20Thu%20Kha/3_eng/001.wav"),
    null
  );
  assert.equal(
    extractGoogleDriveFileId("https://example.com/audio.mp3?id=1234567890abcdef"),
    null
  );
});
