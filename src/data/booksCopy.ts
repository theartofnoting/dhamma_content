import { pickLocalizedText } from "../types/archive";
import type { ResolvedChapter } from "../utils/audioBooks";
import type { SiteLocale } from "./i18n";

interface BooksCopy {
  nav: string;
  title: string;
  subtitle: string;
  back: string;
  notFound: string;
  playBook: string;
  playChapter: string;
  pause: string;
  resume: string;
  language: string;
  chapter: (n: number) => string;
  chapters: (n: number) => string;
  talks: (n: number) => string;
  someAudio: (ready: number, total: number) => string;
  noAudio: string;
  stopsHint: string;
  chapterEnded: (title: string) => string;
  bookEnded: (title: string) => string;
  playNextChapter: (title: string) => string;
}

export const BOOKS_COPY: Record<SiteLocale, BooksCopy> = {
  vi: {
    nav: "Sách nghe",
    title: "Sách nghe",
    subtitle: "Các bài pháp thoại gom theo sách và chương để nghe liền mạch.",
    back: "Tất cả sách",
    notFound: "Không tìm thấy sách này.",
    playBook: "Nghe trọn sách",
    playChapter: "Nghe trọn chương",
    pause: "Tạm dừng",
    resume: "Nghe tiếp",
    language: "Ngôn ngữ nghe",
    chapter: (n) => `Chương ${n}`,
    chapters: (n) => `${n} chương`,
    talks: (n) => `${n} bài`,
    someAudio: (ready, total) => `${ready}/${total} bài có âm thanh ở ngôn ngữ này`,
    noAudio: "Chưa có âm thanh ở ngôn ngữ này",
    stopsHint: "Bấm vào một bài để nghe từ bài đó đến hết chương.",
    chapterEnded: (title) => `Đã nghe hết ${title}`,
    bookEnded: (title) => `Đã nghe hết sách: ${title}`,
    playNextChapter: (title) => `Nghe tiếp ${title}`,
  },
  en: {
    nav: "Books",
    title: "Listening books",
    subtitle: "Talks grouped into books and chapters for continuous listening.",
    back: "All books",
    notFound: "This book could not be found.",
    playBook: "Play whole book",
    playChapter: "Play whole chapter",
    pause: "Pause",
    resume: "Resume",
    language: "Listening language",
    chapter: (n) => `Chapter ${n}`,
    chapters: (n) => (n === 1 ? "1 chapter" : `${n} chapters`),
    talks: (n) => (n === 1 ? "1 talk" : `${n} talks`),
    someAudio: (ready, total) => `${ready} of ${total} talks have audio in this language`,
    noAudio: "No audio in this language yet",
    stopsHint: "Press a talk to listen from there to the end of its chapter.",
    chapterEnded: (title) => `Finished ${title}`,
    bookEnded: (title) => `Finished the book: ${title}`,
    playNextChapter: (title) => `Continue with ${title}`,
  },
  // PENDING: native Burmese review of this whole block.
  my: {
    nav: "စာအုပ်များ",
    title: "နားဆင်ရန် စာအုပ်များ",
    subtitle: "တရားတော်များကို စာအုပ်နှင့် အခန်းအလိုက် ဆက်တိုက်နားဆင်နိုင်ပါသည်။",
    back: "စာအုပ်အားလုံး",
    notFound: "ဤစာအုပ်ကို ရှာမတွေ့ပါ။",
    playBook: "တစ်အုပ်လုံး နားဆင်ရန်",
    playChapter: "တစ်ခန်းလုံး နားဆင်ရန်",
    pause: "ခေတ္တရပ်ရန်",
    resume: "ဆက်လက်နားဆင်ရန်",
    language: "နားဆင်မည့် ဘာသာစကား",
    chapter: (n) => `အခန်း ${n}`,
    chapters: (n) => `အခန်း ${n} ခန်း`,
    talks: (n) => `တရားတော် ${n} ပုဒ်`,
    someAudio: (ready, total) => `ဤဘာသာစကားဖြင့် အသံဖိုင် ${ready}/${total} ပုဒ် ရှိသည်`,
    noAudio: "ဤဘာသာစကားဖြင့် အသံဖိုင် မရှိသေးပါ",
    stopsHint: "တရားတစ်ပုဒ်ကို နှိပ်ပါက ထိုအပုဒ်မှ အခန်းအဆုံးထိ နားဆင်ရပါမည်။",
    chapterEnded: (title) => `${title} ပြီးဆုံးပါပြီ`,
    bookEnded: (title) => `စာအုပ် ပြီးဆုံးပါပြီ — ${title}`,
    playNextChapter: (title) => `${title} ဆက်လက်နားဆင်ရန်`,
  },
};

/** "Chapter 2 · Title". A chapter with its own label (e.g. a foreword) shows that, not a number. */
export function chapterLabel(
  copy: BooksCopy,
  chapter: Pick<ResolvedChapter, "label" | "number" | "title">,
  locale: SiteLocale
): string {
  const heading =
    chapter.number === null
      ? pickLocalizedText(chapter.label, locale)
      : copy.chapter(chapter.number);
  return [heading, pickLocalizedText(chapter.title, locale)]
    .filter(Boolean)
    .join(" · ");
}
