import type { PaliAudioLang, PaliTerm } from "../data/paliGlossary";
import {
  buildRawGitHubUrl,
  detectDefaultRepoTarget,
  resolvePublicUrl,
} from "../services/catalogClient";

/**
 * ARCHITECTURAL DECISION (ADR-008 — GitHub-Backed Static Audio, Zero Runtime AI Cost):
 * 1. Pronunciation clips for Pāli, Burmese, English, and Vietnamese are generated ONCE offline
 *    via `npx tsx scripts/generate-gemini-tts.ts --pali` and committed to GitHub under:
 *      `public/assets/pali/audio/<termId>_<lang>.wav`
 * 2. At runtime, the browser NEVER calls any paid/metered AI API. It loads static files in order:
 *      (a) Local/GitHub Pages static bundle URL (`resolvePublicUrl("/assets/pali/audio/...")`)
 *      (b) Direct GitHub raw CDN fallback (`raw.githubusercontent.com/.../public/assets/pali/audio/...`)
 * 3. Only if a clip has not yet been generated and pushed to GitHub does it fall back to the
 *    100% free, built-in browser Web Speech API (`window.speechSynthesis`) running locally on the
 *    user's device (no network request, no API key, $0 cost).
 */

const audioBlobCache = new Map<string, string>();
let activeAudio: HTMLAudioElement | null = null;
let activePlayToken = 0;

export function stopPaliPronunciation(): void {
  activePlayToken += 1;
  if (activeAudio) {
    activeAudio.pause();
    activeAudio.currentTime = 0;
    activeAudio = null;
  }
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore speechSynthesis cancel errors in restricted iframes.
    }
  }
}

function playAudioUrl(url: string, token: number): Promise<void> {
  return new Promise((resolve, reject) => {
    if (token !== activePlayToken) {
      resolve();
      return;
    }
    const audio = new Audio(url);
    activeAudio = audio;
    audio.onended = () => {
      if (activeAudio === audio) activeAudio = null;
      resolve();
    };
    audio.onerror = () => {
      if (activeAudio === audio) activeAudio = null;
      reject(new Error("Audio playback error"));
    };
    audio.play().catch((err) => {
      if (activeAudio === audio) activeAudio = null;
      reject(err);
    });
  });
}

/**
 * Normalizes romanized Pāli or Myanmar phonetic guides so built-in `en-US` Web Speech
 * voices avoid common English spelling traps (e.g., reading "than" as English /ðæn/,
 * "ti/di" as "tie/die", or "htan" as "h-tan").
 */
export function formatPhoneticForBrowserSpeech(
  phonetic: string,
  lang: "pali" | "burm"
): string {
  const cleaned = phonetic
    .replace(/·/g, ", ")
    .replace(/\./g, " ")
    .trim();
  if (!cleaned) return "";

  const tokens = cleaned
    .toLowerCase()
    .split(/([,\s]+)/)
    .map((part) => {
      if (!part || /^[,\s]+$/.test(part)) return part;
      return part
        .split("-")
        .map((syl) => {
          let s = syl.trim();
          if (!s) return "";
          if (lang === "burm") {
            // Myanmar aspirated 'ht' and 'hs' sound like crisp 't' and 's' to en-US TTS
            s = s.replace(/^ht/, "t").replace(/^hs/, "s");
            // Prevent 'en-US' from reading Burmese 'than' as English conjunction 'than'
            if (s === "than") s = "thun";
            // Open final '-i' and '-u' vowels so en-US reads 'ee'/'oo' instead of 'eye'/'uh'
            s = s.replace(/([^aeiou])i$/, "$1ee").replace(/([^aeiou])u$/, "$1oo");
            s = s.replace(/eik$/, "ayk");
          } else {
            // Pāli: keep pure open vowels and prevent 'ng'/'dh' misreads
            s = s.replace(/aa/g, "ah");
            if (s === "sahng") s = "sum";
            s = s.replace(/^dh/, "d");
          }
          return s;
        })
        .filter(Boolean)
        .join(" ");
    });

  return tokens.join("").replace(/\s+/g, " ").trim();
}

function speakWithBrowserFallback(
  term: PaliTerm,
  lang: PaliAudioLang,
  token: number
): Promise<boolean> {
  return new Promise((resolve) => {
    if (
      token !== activePlayToken ||
      typeof window === "undefined" ||
      !("speechSynthesis" in window)
    ) {
      resolve(false);
      return;
    }

    const synth = window.speechSynthesis;
    const voices = synth.getVoices();
    if (voices.length === 0) {
      resolve(false);
      return;
    }
    const utterance = new SpeechSynthesisUtterance();

    if (lang === "viet") {
      utterance.text = term.vietnameseTerm;
      utterance.lang = "vi-VN";
      utterance.rate = 0.9;
      const viVoice = voices.find((v) => v.lang.toLowerCase().startsWith("vi"));
      if (viVoice) utterance.voice = viVoice;
    } else if (lang === "eng") {
      utterance.text = term.englishTerm;
      utterance.lang = "en-US";
      utterance.rate = 0.9;
      const enVoice = voices.find((v) => v.lang.toLowerCase().startsWith("en"));
      if (enVoice) utterance.voice = enVoice;
    } else if (lang === "burm") {
      const myVoice = voices.find((v) => v.lang.toLowerCase().startsWith("my"));
      if (myVoice) {
        utterance.text = term.burmese;
        utterance.lang = "my-MM";
        utterance.voice = myVoice;
      } else {
        utterance.text = formatPhoneticForBrowserSpeech(term.phoneticMy, "burm");
        utterance.lang = "en-US";
      }
      utterance.rate = 0.82;
    } else {
      // Pāli fallback: pronounce normalized phonetic syllables slowly using built-in OS voice
      utterance.text = formatPhoneticForBrowserSpeech(term.phoneticEn, "pali");
      utterance.lang = "en-US";
      utterance.rate = 0.8;
    }

    let settled = false;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve(ok);
    };
    const timer = window.setTimeout(() => finish(false), 6000);

    utterance.onend = () => finish(true);
    utterance.onerror = () => finish(false);

    try {
      synth.cancel();
      synth.speak(utterance);
    } catch {
      finish(false);
    }
  });
}

const availablePaliFilesPromiseMap = {
  promise: null as Promise<Set<string> | null> | null,
};

async function loadAvailablePaliAudioFiles(): Promise<Set<string> | null> {
  if (typeof fetch !== "function" || typeof window === "undefined") {
    return null;
  }
  if (!availablePaliFilesPromiseMap.promise) {
    // DECISION (ADR-012): Fetch static manifest emitted by Vite/Express once so
    // ungenerated clips jump immediately to free browser speech with zero 404 errors.
    const nextPromise = fetch(
      resolvePublicUrl("/pali-audio-manifest.json"),
      { cache: "default" }
    )
      .then(async (res) => {
        if (!res.ok) return null;
        const ct = (res.headers.get("content-type") || "").toLowerCase();
        if (!ct.includes("application/json")) return null;
        const payload = (await res.json()) as { files?: unknown };
        if (!Array.isArray(payload.files)) return null;
        return new Set(
          payload.files.filter(
            (f): f is string => typeof f === "string" && f.length > 0
          )
        );
      })
      .catch(() => null);
    availablePaliFilesPromiseMap.promise = nextPromise;
    nextPromise.then((result) => {
      if (result === null && availablePaliFilesPromiseMap.promise === nextPromise) {
        availablePaliFilesPromiseMap.promise = null;
      }
    });
  }
  return availablePaliFilesPromiseMap.promise;
}

/**
 * Returns the ordered static candidate URLs for a pre-generated Pāli audio clip:
 * 1. Local / GitHub Pages static path (respecting Vite `BASE_URL`)
 * 2. Direct `raw.githubusercontent.com` URL for immediate playback after pushing to GitHub
 */
export function buildPaliStaticAudioCandidates(
  termId: string,
  lang: PaliAudioLang,
  ext: "wav" | "mp3" = "wav"
): string[] {
  const filename = `${encodeURIComponent(termId)}_${lang}.${ext}`;
  const relativePublicPath = `/assets/pali/audio/${filename}`;
  const localUrl = resolvePublicUrl(relativePublicPath);
  const rawGitHubUrl = buildRawGitHubUrl(
    detectDefaultRepoTarget(),
    `public/assets/pali/audio/${termId}_${lang}.${ext}`,
    false
  );
  return localUrl === rawGitHubUrl ? [localUrl] : [localUrl, rawGitHubUrl];
}

/**
 * Plays authentic pronunciation for a Pāli glossary term in Pāli, Burmese, English,
 * or Vietnamese using committed static audio in GitHub (`public/assets/pali/audio/`),
 * with zero runtime AI API calls and a free built-in browser speech fallback.
 */
export async function playPaliPronunciation(
  term: PaliTerm,
  lang: PaliAudioLang,
  options?: { onPlaybackStart?: () => void }
): Promise<"audio" | "speech" | "none"> {
  stopPaliPronunciation();
  const token = activePlayToken;
  const key = `${term.id}:${lang}`;

  const cachedBlobUrl = audioBlobCache.get(key);
  if (cachedBlobUrl) {
    try {
      options?.onPlaybackStart?.();
      await playAudioUrl(cachedBlobUrl, token);
      return "audio";
    } catch {
      audioBlobCache.delete(key);
    }
  }

  // 1. Check build/server-generated static index before fetching network audio
  const availableFiles = await loadAvailablePaliAudioFiles();
  if (token !== activePlayToken) return "none";

  const mp3Name = `${term.id}_${lang}.mp3`;
  const wavName = `${term.id}_${lang}.wav`;
  const candidates: string[] = [];

  if (availableFiles === null) {
    candidates.push(
      ...buildPaliStaticAudioCandidates(term.id, lang, "mp3"),
      ...buildPaliStaticAudioCandidates(term.id, lang, "wav")
    );
  } else {
    if (availableFiles.has(wavName)) {
      candidates.push(...buildPaliStaticAudioCandidates(term.id, lang, "wav"));
    }
    if (availableFiles.has(mp3Name)) {
      candidates.push(...buildPaliStaticAudioCandidates(term.id, lang, "mp3"));
    }
  }

  for (const url of candidates) {
    if (token !== activePlayToken) return "none";
    try {
      const res = await fetch(url);
      const contentType = (res.headers.get("content-type") || "").toLowerCase();
      // Reject SPA HTML fallback (text/html) returned for missing static files
      const isHtml = contentType.includes("text/html");
      if (res.ok && !isHtml) {
        const blob = await res.blob();
        if (blob.size > 44) {
          const blobUrl = URL.createObjectURL(blob);
          audioBlobCache.set(key, blobUrl);
          if (token !== activePlayToken) return "none";
          options?.onPlaybackStart?.();
          await playAudioUrl(blobUrl, token);
          return "audio";
        }
      }
    } catch {
      // Try next static mirror or fall through to free browser Web Speech API
    }
  }

  // 2. Free on-device browser Web Speech API fallback (only if clip is not yet pushed to GitHub)
  if (token !== activePlayToken) return "none";
  options?.onPlaybackStart?.();
  const spoke = await speakWithBrowserFallback(term, lang, token);
  return spoke ? "speech" : "none";
}
