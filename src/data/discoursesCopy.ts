import type { LanguageKey } from "../shared/catalog";
import type { SiteLocale } from "./i18n";

interface DiscoursesCopy {
  title: string;
  searchPlaceholder: string;
  clearSearch: string;
  sortDefault: string;
  talks: (n: number) => string;
  /** Language names as they read inside a sentence. */
  languages: Record<LanguageKey, string>;
  withAudio: (n: number, language: string) => string;
  found: (n: number) => string;
  /** Short label of the play button of one talk. */
  play: string;
  playAll: string;
  pauseAll: string;
  resumeAll: string;
  continueLabel: string;
  placeInTalk: (at: string, total: string) => string;
  allTalks: string;
  allTopics: string;
  topicMatch: string;
  playTopic: string;
  noAudio: string;
  heard: string;
  heardCount: (heard: number, total: number) => string;
}

// Burmese text is pending native review, like booksCopy.ts.
export const DISCOURSES_COPY: Record<SiteLocale, DiscoursesCopy> = {
  vi: {
    title: "Hôm nay bạn muốn nghe về điều gì?",
    searchPlaceholder: "Tìm chủ đề, tên bài, từ Pāli...",
    clearSearch: "Xóa ô tìm kiếm",
    sortDefault: "gợi ý",
    talks: (n) => `${n} bài`,
    languages: { viet: "tiếng Việt", eng: "tiếng Anh", burm: "tiếng Miến" },
    withAudio: (n, language) => `${n} bài có âm thanh ${language}`,
    found: (n) => `Tìm thấy ${n} bài`,
    play: "Nghe",
    playAll: "Nghe tất cả",
    pauseAll: "Tạm dừng",
    resumeAll: "Nghe tiếp",
    continueLabel: "Nghe tiếp",
    placeInTalk: (at, total) => `Đang ở ${at} / ${total}`,
    allTalks: "Tất cả pháp thoại",
    allTopics: "Tất cả chủ đề",
    topicMatch: "Chủ đề",
    playTopic: "Nghe cả chủ đề",
    noAudio: "Chưa có âm thanh ở ngôn ngữ này",
    heard: "Đã nghe",
    heardCount: (heard, total) => `Đã nghe ${heard}/${total}`,
  },
  en: {
    title: "What would you like to hear about today?",
    searchPlaceholder: "Search topics, titles, Pāli words...",
    clearSearch: "Clear search",
    sortDefault: "suggested",
    talks: (n) => (n === 1 ? "1 talk" : `${n} talks`),
    languages: { viet: "Vietnamese", eng: "English", burm: "Burmese" },
    withAudio: (n, language) => `${n} with ${language} audio`,
    found: (n) => `${n === 1 ? "1 talk" : `${n} talks`} found`,
    play: "Listen",
    playAll: "Play all",
    pauseAll: "Pause",
    resumeAll: "Resume",
    continueLabel: "Continue",
    placeInTalk: (at, total) => `At ${at} / ${total}`,
    allTalks: "All discourses",
    allTopics: "All topics",
    topicMatch: "Topic",
    playTopic: "Play the whole topic",
    noAudio: "No audio in this language yet",
    heard: "Heard",
    heardCount: (heard, total) => `Heard ${heard}/${total}`,
  },
  my: {
    title: "ယနေ့ မည်သည့်အကြောင်းကို နာကြားလိုပါသလဲ။",
    searchPlaceholder: "အကြောင်းအရာ၊ ခေါင်းစဉ်၊ ပါဠိ ရှာရန်...",
    clearSearch: "ရှာဖွေမှုကို ဖယ်ရန်",
    sortDefault: "အကြံပြု",
    talks: (n) => `${n} ပုဒ်`,
    languages: { viet: "ဗီယက်နမ်", eng: "အင်္ဂလိပ်", burm: "မြန်မာ" },
    withAudio: (n, language) => `${language} အသံဖြင့် ${n} ပုဒ်`,
    found: (n) => `${n} ပုဒ် တွေ့ရှိသည်`,
    play: "နာရန်",
    playAll: "အားလုံး နာကြားရန်",
    pauseAll: "ခေတ္တရပ်ရန်",
    resumeAll: "ဆက်နာရန်",
    continueLabel: "ဆက်နာရန်",
    placeInTalk: (at, total) => `${at} / ${total}`,
    allTalks: "တရားတော် အားလုံး",
    allTopics: "အကြောင်းအရာ အားလုံး",
    topicMatch: "အကြောင်းအရာ",
    playTopic: "ဤအကြောင်းအရာကို အစဉ်လိုက် နာကြားရန်",
    noAudio: "ဤဘာသာစကားဖြင့် အသံ မရှိသေးပါ",
    heard: "နာပြီး",
    heardCount: (heard, total) => `${heard}/${total} နာပြီး`,
  },
};
