export type SiteLocale = "vi" | "en" | "my";

export interface UiDictionary {
  brand: string;
  navDiscourses: string;
  navReader: string;
  navCodeBlocks: string;
  navStudio: string;
  ctaListen: string;
  ctaSynthesizing: string;
  seriesKicker: string;
  heroTitle: string;
  heroSubtitle: string;
  refreshGithub: string;
  importPair: string;
  folderIndexTitle: string;
  folderIndexSubtitle: string;
  searchPlaceholder: string;
  hostedAudioLabel: string;
  studioTtsLabel: string;
  openParallelReader: string;
  openCodeBlocks: string;
  listenEng: string;
  listenViet: string;
  listenBurm: string;
  langBurm: string;
  langEng: string;
  langViet: string;
  editScripts: string;
  doneEditing: string;
  loadingArchive: string;
}

export const UI_DICTIONARY: Record<SiteLocale, UiDictionary> = {
  vi: {
    brand: "Vipassana Bhavana",
    navDiscourses: "Pháp thoại",
    navReader: "Đọc song ngữ",
    navCodeBlocks: "Khối văn bản",
    navStudio: "Phòng thu TTS",
    ctaListen: "Nghe Pháp thoại",
    ctaSynthesizing: "Đang tạo giọng...",
    seriesKicker: "Aung Thu Kha · Tập 03 · Ovāda Kathā",
    heroTitle: "Kho Pháp Thoại Đa Ngữ",
    heroSubtitle:
      "Đọc đối chiếu ba ngôn ngữ Miến Điện, Anh và Việt theo từng mốc thời gian từ thư mục STT, đồng thời nghe trực tiếp tệp âm thanh lưu trữ trên kho GitHub hoặc tạo giọng đọc bổ sung bằng Gemini TTS.",
    refreshGithub: "Đồng bộ GitHub",
    importPair: "Thêm bài giảng",
    folderIndexTitle: "Danh mục Pháp thoại",
    folderIndexSubtitle:
      "Tự động kết nối các tệp văn bản STT (MY · EN · VI) và tệp âm thanh .wav từ kho lưu trữ.",
    searchPlaceholder: "Tìm số bài, tiêu đề, ngày hoặc thuật ngữ...",
    hostedAudioLabel: "WAV từ kho lưu trữ",
    studioTtsLabel: "Tạo bằng Gemini TTS",
    openParallelReader: "Đọc đối chiếu",
    openCodeBlocks: "Khối mã",
    listenEng: "Nghe tiếng Anh",
    listenViet: "Nghe tiếng Việt",
    listenBurm: "Nghe tiếng Miến",
    langBurm: "Miến Điện",
    langEng: "Tiếng Anh",
    langViet: "Tiếng Việt",
    editScripts: "Chỉnh văn bản",
    doneEditing: "Xong chỉnh sửa",
    loadingArchive: "Đang đồng bộ Pháp thoại từ kho lưu trữ GitHub...",
  },
  en: {
    brand: "Vipassana Bhavana",
    navDiscourses: "Discourses",
    navReader: "Parallel Reader",
    navCodeBlocks: "Code Blocks",
    navStudio: "Audio Studio",
    ctaListen: "Listen Now",
    ctaSynthesizing: "Synthesizing...",
    seriesKicker: "Aung Thu Kha · Series 03 · Ovāda Kathā",
    heroTitle: "Trilingual Dhamma Discourses",
    heroSubtitle:
      "Read Burmese, English, and Vietnamese transcripts aligned side-by-side by timestamp from the STT repository, play hosted GitHub WAV recordings directly, or synthesize missing tracks with Gemini TTS.",
    refreshGithub: "Sync GitHub",
    importPair: "Import Discourse",
    folderIndexTitle: "Discourse Index",
    folderIndexSubtitle:
      "Automatically paired from content/media/Aung_Thu_Kha/03/STT transcripts and hosted .wav files.",
    searchPlaceholder: "Search discourse number, title, date, or Pali term...",
    hostedAudioLabel: "Hosted GitHub WAV",
    studioTtsLabel: "Gemini TTS",
    openParallelReader: "Parallel Reader",
    openCodeBlocks: "Code Blocks",
    listenEng: "Listen English",
    listenViet: "Listen Vietnamese",
    listenBurm: "Listen Burmese",
    langBurm: "Burmese",
    langEng: "English",
    langViet: "Vietnamese",
    editScripts: "Edit Scripts",
    doneEditing: "Done Editing",
    loadingArchive: "Syncing trilingual discourses from GitHub...",
  },
  my: {
    brand: "Vipassana Bhavana",
    navDiscourses: "တရားတော်များ",
    navReader: "ယှဉ်တွဲဖတ်ရန်",
    navCodeBlocks: "စာသားကုဒ်",
    navStudio: "အသံစတူဒီယို",
    ctaListen: "တရားနာရန်",
    ctaSynthesizing: "အသံဖန်တီးနေသည်...",
    seriesKicker: "Aung Thu Kha · အတွဲ ၀၃ · ဩဝါဒကထာ",
    heroTitle: "ဘာသာစကားသုံးမျိုး တရားတော်မှတ်တမ်း",
    heroSubtitle:
      "မြန်မာ၊ အင်္ဂလိပ်နှင့် ဗီယက်နမ် စာသားများကို အချိန်အမှတ်အသားအလိုက် ယှဉ်တွဲဖတ်ရှုပြီး GitHub မှ WAV အသံဖိုင်များကို တိုက်ရိုက်နားဆင်နိုင်ပါသည်။",
    refreshGithub: "GitHub ချိတ်ဆက်ရန်",
    importPair: "တရားအသစ်ထည့်ရန်",
    folderIndexTitle: "တရားတော်စာရင်း",
    folderIndexSubtitle:
      "content/media/Aung_Thu_Kha/03/STT စာသားဖိုင်များနှင့် WAV အသံဖိုင်များကို အလိုအလျောက်တွဲဖက်ထားပါသည်။",
    searchPlaceholder: "တရားနံပါတ်၊ ခေါင်းစဉ် သို့မဟုတ် နေ့စွဲရှာရန်...",
    hostedAudioLabel: "GitHub WAV ဖိုင်",
    studioTtsLabel: "Gemini TTS",
    openParallelReader: "ယှဉ်တွဲဖတ်ရန်",
    openCodeBlocks: "စာသားကုဒ်",
    listenEng: "အင်္ဂလိပ်အသံ",
    listenViet: "ဗီယက်နမ်အသံ",
    listenBurm: "မြန်မာအသံ",
    langBurm: "မြန်မာ",
    langEng: "အင်္ဂလိပ်",
    langViet: "ဗီယက်နမ်",
    editScripts: "စာသားပြင်ရန်",
    doneEditing: "ပြင်ဆင်ပြီး",
    loadingArchive: "GitHub မှ တရားတော်ဖိုင်များ ရယူနေသည်...",
  },
};
