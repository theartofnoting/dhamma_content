import { pickLocalizedText, type BookAttribution } from "../types/archive";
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
  textOnly: string;
  listen: string;
  readingLanguage: string;
  textFailed: string;
  previousTalk: string;
  nextTalk: string;
  trackSteps: string;
  author: string;
  translator: string;
  originalTitle: string;
  source: string;
  rights: string;
  downloadMp3: string;
  images: string;
  openImage: string;
  imagesTrack: string;
  previousImage: string;
  nextImage: string;
  warningTitle: string;
  warningAccept: string;
  warningDecline: string;
}

export const BOOKS_COPY: Record<SiteLocale, BooksCopy> = {
  vi: {
    nav: "Sách",
    title: "Sách",
    subtitle: "Sách về thiền tập, chia theo chương để đọc và nghe.",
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
    textOnly: "Sách hiện chỉ có bản đọc, chưa có âm thanh. Bấm vào tên bài để đọc.",
    listen: "Nghe từ bài này",
    readingLanguage: "Ngôn ngữ đọc",
    textFailed: "Chưa tải được nội dung bài này.",
    previousTalk: "Bài trước",
    nextTalk: "Bài tiếp theo",
    trackSteps: "Chuyển bài",
    author: "Tác giả",
    translator: "Người dịch",
    originalTitle: "Nguyên tác",
    source: "Nguồn",
    rights: "Bản quyền",
    downloadMp3: "Tải MP3",
    images: "Hình trong bài",
    openImage: "Mở hình lớn",
    imagesTrack: "Thanh cuộn hình",
    previousImage: "Hình trước",
    nextImage: "Hình tiếp theo",
    warningTitle: "Trước khi đọc",
    warningAccept: "Tôi đã hiểu, bắt đầu đọc",
    warningDecline: "Quay lại",
  },
  en: {
    nav: "Books",
    title: "Books",
    subtitle: "Books on meditation, arranged by chapter for reading and listening.",
    back: "All books",
    notFound: "This book could not be found.",
    playBook: "Play whole book",
    playChapter: "Play whole chapter",
    pause: "Pause",
    resume: "Resume",
    language: "Listening language",
    chapter: (n) => `Chapter ${n}`,
    chapters: (n) => (n === 1 ? "1 chapter" : `${n} chapters`),
    talks: (n) => (n === 1 ? "1 section" : `${n} sections`),
    someAudio: (ready, total) => `${ready} of ${total} sections have audio in this language`,
    noAudio: "No audio in this language yet",
    stopsHint: "Press a section to listen from there to the end of its chapter.",
    chapterEnded: (title) => `Finished ${title}`,
    bookEnded: (title) => `Finished the book: ${title}`,
    playNextChapter: (title) => `Continue with ${title}`,
    textOnly: "This book is text only for now, without audio. Press a title to read it.",
    listen: "Listen from here",
    readingLanguage: "Reading language",
    textFailed: "This text could not be loaded.",
    previousTalk: "Previous",
    nextTalk: "Next",
    trackSteps: "Previous and next",
    author: "Author",
    translator: "Translator",
    originalTitle: "Original title",
    source: "Source",
    rights: "Rights",
    downloadMp3: "Download MP3",
    images: "Pictures in this lesson",
    openImage: "Open full-size picture",
    imagesTrack: "Picture scroll position",
    previousImage: "Previous picture",
    nextImage: "Next picture",
    warningTitle: "Before you read",
    warningAccept: "I understand, start reading",
    warningDecline: "Go back",
  },
  // PENDING: native Burmese review of this whole block.
  my: {
    nav: "စာအုပ်များ",
    title: "စာအုပ်များ",
    subtitle: "တရားစာအုပ်များကို အခန်းအလိုက် ဖတ်ရှုနားဆင်နိုင်ပါသည်။",
    back: "စာအုပ်အားလုံး",
    notFound: "ဤစာအုပ်ကို ရှာမတွေ့ပါ။",
    playBook: "တစ်အုပ်လုံး နားဆင်ရန်",
    playChapter: "တစ်ခန်းလုံး နားဆင်ရန်",
    pause: "ခေတ္တရပ်ရန်",
    resume: "ဆက်လက်နားဆင်ရန်",
    language: "နားဆင်မည့် ဘာသာစကား",
    chapter: (n) => `အခန်း ${n}`,
    chapters: (n) => `အခန်း ${n} ခန်း`,
    talks: (n) => `${n} ပုဒ်`,
    someAudio: (ready, total) => `ဤဘာသာစကားဖြင့် အသံဖိုင် ${ready}/${total} ပုဒ် ရှိသည်`,
    noAudio: "ဤဘာသာစကားဖြင့် အသံဖိုင် မရှိသေးပါ",
    stopsHint: "တစ်ပုဒ်ကို နှိပ်ပါက ထိုအပုဒ်မှ အခန်းအဆုံးထိ နားဆင်ရပါမည်။",
    chapterEnded: (title) => `${title} ပြီးဆုံးပါပြီ`,
    bookEnded: (title) => `စာအုပ် ပြီးဆုံးပါပြီ — ${title}`,
    playNextChapter: (title) => `${title} ဆက်လက်နားဆင်ရန်`,
    textOnly: "ဤစာအုပ်တွင် စာသားသာ ရှိပြီး အသံဖိုင် မရှိသေးပါ။ ဖတ်ရန် ခေါင်းစဉ်ကို နှိပ်ပါ။",
    listen: "ဤနေရာမှ နားဆင်ရန်",
    readingLanguage: "ဖတ်ရှုမည့် ဘာသာစကား",
    textFailed: "ဤစာသားကို ဖွင့်၍ မရပါ။",
    previousTalk: "ရှေ့တစ်ပုဒ်",
    nextTalk: "နောက်တစ်ပုဒ်",
    trackSteps: "အပုဒ်ပြောင်းရန်",
    author: "ရေးသားသူ",
    translator: "ဘာသာပြန်သူ",
    originalTitle: "မူရင်းအမည်",
    source: "ရင်းမြစ်",
    rights: "မူပိုင်ခွင့်",
    downloadMp3: "MP3 ဒေါင်းလုဒ်",
    images: "ပုံများ",
    openImage: "ပုံကြီးကို ဖွင့်ရန်",
    imagesTrack: "ပုံများ ရွှေ့ရန် ဘား",
    previousImage: "ယခင်ပုံ",
    nextImage: "နောက်ပုံ",
    warningTitle: "မဖတ်မီ",
    warningAccept: "နားလည်ပါပြီ၊ စတင်ဖတ်ရန်",
    warningDecline: "နောက်သို့ ပြန်ရန်",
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

/** "Author: …", "Rights: …": one line for each fact the book states. */
export function describeAttribution(
  copy: BooksCopy,
  attribution: BookAttribution,
  locale: SiteLocale
): string[] {
  const { author, translator, originalTitle, source, rights } = attribution;
  return [
    [copy.author, author],
    [copy.translator, translator],
    [copy.originalTitle, originalTitle],
    [copy.source, source],
    [copy.rights, attribution.showRights === false ? undefined : pickLocalizedText(rights, locale)],
  ].flatMap(([label, value]) => (value ? [`${label}: ${value}`] : []));
}
