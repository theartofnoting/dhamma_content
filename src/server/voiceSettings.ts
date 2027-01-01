import fs from "node:fs";
import path from "node:path";
import type { ChirpTargetLang } from "./cloudChirpTts";

interface VoiceSettings {
  viet: { default: string; books: Record<string, string> };
  eng: { default: string; monthlyCharacterLimit: number };
}

/** Reads `training/voices.json`, the one place where voices are chosen. */
export function loadVoiceSettings(root: string): VoiceSettings {
  return JSON.parse(fs.readFileSync(path.join(root, "training", "voices.json"), "utf8")) as VoiceSettings;
}

/** A book keeps one Vietnamese voice from its first lesson to its last. */
export function voiceFor(settings: VoiceSettings, lang: ChirpTargetLang, bookId?: string): string {
  if (lang === "eng") return settings.eng.default;
  return (bookId && settings.viet.books[bookId]) || settings.viet.default;
}

type Usage = Record<string, number>;
const usagePath = (root: string): string => path.join(root, "training", "wavenet_usage.json");
const monthOf = (now: Date): string => now.toISOString().slice(0, 7);

/** Characters sent to WaveNet this month, as recorded by earlier runs. */
export function wavenetCharactersUsed(root: string, now = new Date()): number {
  const file = usagePath(root);
  return fs.existsSync(file) ? ((JSON.parse(fs.readFileSync(file, "utf8")) as Usage)[monthOf(now)] ?? 0) : 0;
}

/** Google counts per month, so the record is kept in the repository between runs. */
export function recordWavenetCharacters(root: string, characters: number, now = new Date()): void {
  const file = usagePath(root);
  const usage: Usage = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : {};
  usage[monthOf(now)] = (usage[monthOf(now)] ?? 0) + characters;
  fs.writeFileSync(file, `${JSON.stringify(usage, null, 2)}\n`, "utf8");
}
