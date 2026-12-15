import type { PaliAudioLang, PaliTerm } from "../data/paliGlossary";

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
        utterance.text = term.phoneticMy.replace(/-/g, " ");
        utterance.lang = "en-US";
      }
      utterance.rate = 0.85;
    } else {
      // Pāli fallback: pronounce phonetic syllables slowly
      utterance.text = term.phoneticEn.toLowerCase().replace(/-/g, " ");
      utterance.lang = "en-US";
      utterance.rate = 0.82;
    }

    utterance.onend = () => resolve(true);
    utterance.onerror = () => resolve(false);

    try {
      synth.cancel();
      synth.speak(utterance);
    } catch {
      resolve(false);
    }
  });
}

/**
 * Plays authentic pronunciation for a Pāli glossary term in Pāli, Burmese, English,
 * or Vietnamese. Checks in-memory cache -> static cached WAV -> server Gemini TTS
 * endpoint -> graceful browser Web Speech fallback.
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

  // 1. Try static cached WAV (instant on both dev/prod server and static GitHub Pages)
  const staticUrl = `/assets/pali/audio/${encodeURIComponent(term.id)}_${lang}.wav`;
  const endpoints = [
    staticUrl,
    `/api/pali/pronounce?termId=${encodeURIComponent(term.id)}&lang=${lang}`,
  ];

  for (const endpoint of endpoints) {
    if (token !== activePlayToken) return "none";
    try {
      const res = await fetch(endpoint);
      const contentType = res.headers.get("content-type") || "";
      if (res.ok && contentType.includes("audio")) {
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
      // Try next endpoint or fall through to speechSynthesis
    }
  }

  // 2. Seamless browser Web Speech fallback if server TTS is offline/quota-limited
  if (token !== activePlayToken) return "none";
  options?.onPlaybackStart?.();
  const spoke = await speakWithBrowserFallback(term, lang, token);
  return spoke ? "speech" : "none";
}
