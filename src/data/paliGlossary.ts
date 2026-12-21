import type { SiteLocale } from "./i18n";
import extractedPaliTermsRaw from "./paliExtracted.json";

export type PaliCategory = "foundation" | "insight" | "virtue" | "mind" | "path";
export type PaliAudioLang = "pali" | "burm" | "eng" | "viet";

export interface PaliLocalizedText {
  vi: string;
  en: string;
  my: string;
}

export interface PaliTerm {
  id: string;
  pali: string;
  burmese: string;
  /** Concise English equivalent spoken for the English pronunciation track */
  englishTerm: string;
  /** Concise Vietnamese equivalent spoken for the Vietnamese pronunciation track */
  vietnameseTerm: string;
  phoneticEn: string;
  phoneticVi: string;
  /** Romanized Myanmar pronunciation as spoken by Burmese Sayadaws */
  phoneticMy: string;
  category: PaliCategory;
  meaning: PaliLocalizedText;
  practiceNote: PaliLocalizedText;
  /** Matching variants across English, Vietnamese, and Burmese transcripts */
  patterns: string[];
}

export type PaliTextSegment =
  | { type: "text"; value: string }
  | { type: "pali"; value: string; term: PaliTerm };

export const PALI_CATEGORY_LABELS: Record<PaliCategory, PaliLocalizedText> = {
  foundation: {
    vi: "Nền tảng Tu tập",
    en: "Practice Foundations",
    my: "အခြေခံ တရားများ",
  },
  insight: {
    vi: "Minh sát & Tướng chung",
    en: "Insight & Characteristics",
    my: "ဝိပဿနာနှင့် လက္ခဏာ",
  },
  virtue: {
    vi: "Giới đức & Phẩm hạnh",
    en: "Virtue & Qualities",
    my: "သီလနှင့် ပါရမီတရား",
  },
  mind: {
    vi: "Tâm & Phiền não",
    en: "Mind & Defilements",
    my: "စိတ်နှင့် ကိလေသာ",
  },
  path: {
    vi: "Đạo quả & Giải thoát",
    en: "Path & Liberation",
    my: "မဂ်ဖိုလ်နှင့် နိဗ္ဗာန်",
  },
};

export const PALI_GLOSSARY: PaliTerm[] = [
  {
    id: "ovada-katha",
    pali: "Ovāda Kathā",
    burmese: "ဩဝါဒကထာ",
    englishTerm: "Dhamma admonition",
    vietnameseTerm: "Lời huấn thị",
    phoneticEn: "oh-VAA-dah kah-THAA",
    phoneticVi: "Ô-va-đa Ca-tha",
    phoneticMy: "aw-wa-da ka-hta",
    category: "foundation",
    meaning: {
      vi: "Lời huấn thị, lời sách tấn ngắn gọn giúp hành giả điều chỉnh thái độ tu tập.",
      en: "Admonition or practical Dhamma counsel offered to guide meditators.",
      my: "ယောဂီသူတော်စင်များအား လမ်းညွှန်ဆုံးမသော ဩဝါဒစကား။",
    },
    practiceNote: {
      vi: "Lắng nghe với tâm khiêm hạ, soi lại chính mình thay vì tự bào chữa.",
      en: "Receive admonitions with humility and apply them directly to your own mind.",
      my: "မိမိကိုယ်ကို မကာကွယ်ဘဲ ဆုံးမလွယ်သောစိတ်ဖြင့် နာယူလိုက်နာပါ။",
    },
    patterns: ["Ovāda Kathā", "Ovada Katha", "ဩဝါဒကထာ", "ဩဝါဒ"],
  },
  {
    id: "vipassana",
    pali: "Vipassanā",
    burmese: "ဝိပဿနာ",
    englishTerm: "Insight meditation",
    vietnameseTerm: "Tuệ Minh sát",
    phoneticEn: "vee-PAH-sah-naa",
    phoneticVi: "Vi-pa-sa-na",
    phoneticMy: "wee-pa-tha-na",
    category: "insight",
    meaning: {
      vi: "Tuệ Minh sát — thấy rõ bản chất vô thường, khổ, vô ngã của danh sắc như chúng đang là.",
      en: "Insight meditation — seeing mind and matter clearly as impermanent, unsatisfactory, and non-self.",
      my: "ရုပ်နာမ်သင်္ခါရတို့၏ အနိစ္စ၊ ဒုက္ခ၊ အနတ္တ သဘောကို ကိုယ်တိုင်ဉာဏ်ဖြင့် ထိုးထွင်းသိမြင်ခြင်း။",
    },
    practiceNote: {
      vi: "Không ngồi để cầu hết đau hay cầu cảnh lạ, mà để thấy rõ sự sinh diệt của danh sắc.",
      en: "Sit not to chase pleasant states or make pain vanish, but to know reality as it arises and passes.",
      my: "ဝေဒနာပျောက်အောင် မဟုတ်ဘဲ ရုပ်နာမ်၏ အမှန်သဘောကို သိအောင် ရှုမှတ်ပါ။",
    },
    patterns: ["Vipassanā", "Vipassana", "ဝိပဿနာ"],
  },
  {
    id: "satipatthana",
    pali: "Satipaṭṭhāna",
    burmese: "သတိပဋ္ဌာန်",
    englishTerm: "Four Foundations of Mindfulness",
    vietnameseTerm: "Tứ Niệm Xứ",
    phoneticEn: "sah-tee-paht-THAA-nah",
    phoneticVi: "Sa-ti-pat-tha-na",
    phoneticMy: "tha-ti-pa-htan",
    category: "foundation",
    meaning: {
      vi: "Tứ Niệm Xứ — bốn nền tảng thiết lập chánh niệm: Thân, Thọ, Tâm và Pháp.",
      en: "The Four Foundations of Mindfulness: body, feelings, mind, and Dhamma phenomena.",
      my: "ကာယ၊ ဝေဒနာ၊ စိတ္တ၊ ဓမ္မ ဟူသော သတိတည်ရာ တရားလေးပါး။",
    },
    practiceNote: {
      vi: "Quán sát công bằng cả bốn niệm xứ, không thiên vị chỉ chọn đối tượng mình ưa thích.",
      en: "Observe all four foundations impartially without picking only what you prefer.",
      my: "ကိုယ်ကြိုက်တာ ရွေးမရှုဘဲ သတိပဋ္ဌာန် ၄ ပါးလုံးကို မျှမျှတတ ရှုမှတ်ပါ။",
    },
    patterns: ["Satipaṭṭhāna", "Satipaṭṭhānas", "Satipatthana", "Satipatthanas", "သတိပဋ္ဌာန်"],
  },
  {
    id: "kayanupassana",
    pali: "Kāyānupassanā",
    burmese: "ကာယာနုပဿနာ",
    englishTerm: "Contemplation of the body",
    vietnameseTerm: "Quán Thân",
    phoneticEn: "kaa-yaa-noo-pah-sah-NAA",
    phoneticVi: "Ca-ya-nu-pa-sa-na",
    phoneticMy: "ka-ya-nu-pa-tha-na",
    category: "foundation",
    meaning: {
      vi: "Quán Thân — theo dõi các hiện tượng vật chất như nóng, lạnh, cứng, mềm, căng, chuyển động.",
      en: "Contemplation of the body — observing physical sensations such as heat, coolness, stiffness, and movement.",
      my: "ကိုယ်ကာယရှိ ရုပ်တရားတို့၏ ဖြစ်ပျက်ပြောင်းလဲပုံကို သတိထားရှုမှတ်ခြင်း။",
    },
    practiceNote: {
      vi: "Không cần dùng danh từ sách vở; thấy nóng hay căng ở đâu, đưa tâm hay biết ngay tại đó.",
      en: "No need for textbook labels—when stiffness or coolness appears, place awareness right on it.",
      my: "ပညတ်တွေ ခွဲမနေဘဲ ပူတာ အေးတာ တောင့်တာ ပေါ်ရာနေရာသို့ စိတ်ကလေး ပို့မှတ်ပါ။",
    },
    patterns: ["Kāyānupassanā", "Kayanupassana", "ကာယာနုပဿနာ"],
  },
  {
    id: "vedananupassana",
    pali: "Vedanānupassanā",
    burmese: "ဝေဒနာနုပဿနာ",
    englishTerm: "Contemplation of feelings",
    vietnameseTerm: "Quán Thọ",
    phoneticEn: "veh-dah-naa-noo-pah-sah-NAA",
    phoneticVi: "Vê-đa-na-nu-pa-sa-na",
    phoneticMy: "way-da-na-nu-pa-tha-na",
    category: "foundation",
    meaning: {
      vi: "Quán Thọ — ghi nhận cảm giác dễ chịu (lạc thọ), khó chịu (khổ thọ) và trung tính khi sinh diệt.",
      en: "Contemplation of feelings — observing pleasant, unpleasant, and neutral feelings as they change.",
      my: "သုခ၊ ဒုက္ခ စသော ခံစားမှု ဝေဒနာတို့၏ ဖြစ်ပျက်မမြဲပုံကို ရှုမှတ်ခြင်း။",
    },
    practiceNote: {
      vi: "Khi đau xuất hiện, chỉ hay biết 'đau, đau' mà không mong nó mau hết.",
      en: "When pain intensifies, note 'pain, pain' steadily without wishing it away.",
      my: "ပျောက်ချင်လွန်းလို့ မမျှော်ကိုးဘဲ 'နာတယ်၊ နာတယ်' ဟု ရိုးရိုးလေး မှတ်ပါ။",
    },
    patterns: ["Vedanānupassanā", "Vedananupassana", "ဝေဒနာနုပဿနာ"],
  },
  {
    id: "cittanupassana",
    pali: "Cittānupassanā",
    burmese: "စိတ္တာနုပဿနာ",
    englishTerm: "Contemplation of mind",
    vietnameseTerm: "Quán Tâm",
    phoneticEn: "chit-taa-noo-pah-sah-NAA",
    phoneticVi: "Chít-ta-nu-pa-sa-na",
    phoneticMy: "seik-ta-nu-pa-tha-na",
    category: "foundation",
    meaning: {
      vi: "Quán Tâm — nhận biết trực tiếp các trạng thái tâm: vui, chán, muốn cử động, suy nghĩ, nghi ngờ.",
      en: "Contemplation of mind — noticing mental states such as joy, dislike, urges to move, and thinking.",
      my: "စိတ်၌ ဖြစ်ပျက်နေသော စိတ်ခံစားချက်နှင့် အတွေးအကြံများကို သိမှတ်ခြင်း။",
    },
    practiceNote: {
      vi: "Muốn nhúc nhích thì ghi nhận 'muốn nhúc nhích' — không làm theo mệnh lệnh của tâm.",
      en: "When the urge to shift arises, note 'wanting to move' instead of obeying the mind.",
      my: "လှုပ်ချင်ရင် မလှုပ်ဘဲ 'လှုပ်ချင်တယ်' ဟု စိတ်ကို ဦးစွာ မှတ်လိုက်ပါ။",
    },
    patterns: ["Cittānupassanā", "Cittanupassana", "စိတ္တာနုပဿနာ"],
  },
  {
    id: "dhammanupassana",
    pali: "Dhammānupassanā",
    burmese: "ဓမ္မာနုပဿနာ",
    englishTerm: "Contemplation of Dhamma",
    vietnameseTerm: "Quán Pháp",
    phoneticEn: "dahm-maa-noo-pah-sah-NAA",
    phoneticVi: "Đăm-ma-nu-pa-sa-na",
    phoneticMy: "da-ma-nu-pa-tha-na",
    category: "foundation",
    meaning: {
      vi: "Quán Pháp — quan sát các tiến trình thấy, nghe, ngửi, nếm, triền cái và pháp hữu vi nói chung.",
      en: "Contemplation of Dhamma phenomena — observing seeing, hearing, hindrances, and conditioned realities.",
      my: "မြင်ခြင်း၊ ကြားခြင်းနှင့် အထွေထွေ ရုပ်နာမ်သဘာဝတရားတို့ကို ရှုမှတ်ခြင်း။",
    },
    practiceNote: {
      vi: "Mọi hiện tượng qua sáu căn đều là đối tượng quán sát tự nhiên, không tách rời đời sống.",
      en: "Every experience through the six sense doors is an object of natural mindfulness.",
      my: "ဒွါရခြောက်ပါး၌ ပေါ်လာသမျှ အာရုံတိုင်းကို သတိကပ်၍ ရှုမှတ်ပါ။",
    },
    patterns: ["Dhammānupassanā", "Dhammanupassana", "ဓမ္မာနုပဿနာ"],
  },
  {
    id: "anicca",
    pali: "Anicca",
    burmese: "အနိစ္စ",
    englishTerm: "Impermanence",
    vietnameseTerm: "Vô thường",
    phoneticEn: "ah-NITCH-chah",
    phoneticVi: "A-ních-cha",
    phoneticMy: "ah-nayk-sa",
    category: "insight",
    meaning: {
      vi: "Vô thường — mọi hiện tượng danh sắc đều sinh khởi, biến đổi rồi hoại diệt, không tồn tại vĩnh viễn.",
      en: "Impermanence — all conditioned mental and physical phenomena constantly change and pass away.",
      my: "မမြဲသောသဘော — ဖြစ်ပြီးလျှင် ပျက်စီးပြောင်းလဲနေခြင်း။",
    },
    practiceNote: {
      vi: "Theo dõi cảm giác đau lan ra, dịch chuyển rồi tan biến chính là đang trực tiếp thấy Anicca.",
      en: "Watching a sensation shift, soften, or vanish is seeing Anicca directly.",
      my: "ဝေဒနာတစ်ခု ပြန့်သွား၊ ရွေ့သွား၊ ပျောက်သွားသည်ကို သိခြင်းသည် အနိစ္စကို မြင်ခြင်းဖြစ်သည်။",
    },
    patterns: ["Anicca", "အနိစ္စ"],
  },
  {
    id: "dukkha",
    pali: "Dukkha",
    burmese: "ဒုက္ခ",
    englishTerm: "Suffering and unsatisfactoriness",
    vietnameseTerm: "Khổ",
    phoneticEn: "DOOK-khah",
    phoneticVi: "Đúc-kha",
    phoneticMy: "doke-kha",
    category: "insight",
    meaning: {
      vi: "Khổ — tính chất bất toại nguyện, chịu sự bức bách của sinh diệt liên tục trong danh sắc.",
      en: "Unsatisfactoriness or suffering — the inherent pressure of constant arising and dissolution.",
      my: "ဆင်းရဲသောသဘော — ဖြစ်ပျက်ဒဏ်ချက်ဖြင့် အမြဲနှိပ်စက်ခံနေရခြင်း။",
    },
    practiceNote: {
      vi: "Ngay khi quán khổ của thân tâm, hành giả vẫn có thể nếm hương vị Pháp hỷ nhẹ nhàng.",
      en: "Even while contemplating Dukkha, the mind can stay steady and taste calm Dhamma joy.",
      my: "ခန္ဓာ၏ ဒုက္ခကို ရှုမှတ်စဉ်မှာပင် ဓမ္မပီတိအရသာကို ခံစားနိုင်ရမည်။",
    },
    patterns: ["Dukkha-vedanā", "Dukkha vedana", "Dukkha", "ဒုက္ခဝေဒနာ", "ဒုက္ခ"],
  },
  {
    id: "anatta",
    pali: "Anattā",
    burmese: "အနတ္တ",
    englishTerm: "Non-self",
    vietnameseTerm: "Vô ngã",
    phoneticEn: "ah-NAHT-taa",
    phoneticVi: "A-nát-ta",
    phoneticMy: "a-nat-ta",
    category: "insight",
    meaning: {
      vi: "Vô ngã — danh sắc vận hành theo nhân duyên, không có cái 'tôi' chủ tể điều khiển được theo ý muốn.",
      en: "Non-self — phenomena arise by conditions and cannot be controlled or owned as 'me' or 'mine'.",
      my: "အစိုးမရသောသဘော — ငါ၊ သူတစ်ပါး မဟုတ်ဘဲ အကြောင်းတရားအတိုင်း ဖြစ်ပျက်ခြင်း။",
    },
    practiceNote: {
      vi: "Cơn đau đến hay đi không theo lệnh của ta — đó là bài học trực tiếp về vô ngã.",
      en: "Notice that sensations neither arrive nor vanish on command—this directly reveals Anattā.",
      my: "မိမိအလိုအတိုင်း မဖြစ်ဘဲ သဘာဝအတိုင်း ဖြစ်ပျက်နေသည်ကို ရှုမြင်ပါ။",
    },
    patterns: ["Anattā", "Anatta", "အနတ္တ"],
  },
  {
    id: "nama-rupa",
    pali: "Nāma-Rūpa",
    burmese: "ရုပ်နာမ်",
    englishTerm: "Mind and matter",
    vietnameseTerm: "Danh và Sắc",
    phoneticEn: "NAA-mah ROO-pah",
    phoneticVi: "Na-ma Ru-pa",
    phoneticMy: "yoke-nan",
    category: "insight",
    meaning: {
      vi: "Danh và Sắc — hai thành phần căn bản của chúng sinh: tâm biết cảnh (Danh) và thân tứ đại (Sắc).",
      en: "Mind and matter — knowing mental processes (nāma) and physical elements (rūpa).",
      my: "သိတတ်သောစိတ် (နာမ်) နှင့် ဖောက်ပြန်တတ်သော ခန္ဓာကိုယ် (ရုပ်) နှစ်ပါး။",
    },
    practiceNote: {
      vi: "Khi nhìn kỹ, chỉ có tiến trình Danh hay biết Sắc đang biến đổi — không có 'nam' hay 'nữ'.",
      en: "Look beyond labels of 'man' or 'woman' to see simple processes of mind knowing matter.",
      my: "ငါ၊ သူတစ်ပါးဟု မယူဆဘဲ ရုပ်နှင့်နာမ် နှစ်ပါးမျှသာ ဖြစ်ပျက်နေသည်ကို သိပါ။",
    },
    patterns: ["Nāma-Rūpa", "Nama-Rupa", "nama-rupa", "Rūpa-nāma", "rūpa-nāma", "Rupa-nama", "rupa-nama", "ရုပ်နာမ်"],
  },
  {
    id: "sankhara",
    pali: "Saṅkhāra",
    burmese: "သင်္ခါရ",
    englishTerm: "Conditioned phenomena",
    vietnameseTerm: "Pháp hữu vi",
    phoneticEn: "sung-KHAA-rah",
    phoneticVi: "Săng-kha-ra",
    phoneticMy: "thin-kha-ya",
    category: "insight",
    meaning: {
      vi: "Các pháp hữu vi / hành — mọi hiện tượng do duyên tạo tác, tất yếu chịu sự hoại diệt.",
      en: "Conditioned phenomena — all formed mental and physical things subject to decay.",
      my: "အကြောင်းတရားတို့ဖြင့် ပြုပြင်စီရင်ထားသော ပျက်စီးတတ်သည့် ရုပ်နာမ်တရားများ။",
    },
    practiceNote: {
      vi: "Nhớ lời di huấn cuối cùng của Đức Phật: 'Các pháp hữu vi đều hoại diệt, hãy tinh tấn không phóng dật.'",
      en: "Remember the Buddha's last words: 'All conditioned things decay; strive with heedfulness.'",
      my: "ဝယဓမ္မာ သင်္ခါရာ — သင်္ခါရတရားအားလုံး ပျက်စီးတတ်သောသဘောရှိသည်ကို အမြဲဆင်ခြင်ပါ။",
    },
    patterns: ["Saṅkhāra", "Sankhara", "saṅkhārā", "sankhara", "သင်္ခါရ"],
  },
  {
    id: "sila",
    pali: "Sīla",
    burmese: "သီလ",
    englishTerm: "Morality",
    vietnameseTerm: "Giới hạnh",
    phoneticEn: "SEE-lah",
    phoneticVi: "Si-la",
    phoneticMy: "thee-la",
    category: "virtue",
    meaning: {
      vi: "Giới — giữ gìn thân và khẩu thanh tịnh, nền tảng đầu tiên của Tam học Giới – Định – Tuệ.",
      en: "Morality or ethical discipline — purifying bodily and verbal conduct as the foundation of practice.",
      my: "ကိုယ်နှုတ်ကို စောင့်ထိန်းခြင်း — သမာဓိနှင့် ပညာ၏ ပထမဆုံး အခြေခံသိက္ခာ။",
    },
    practiceNote: {
      vi: "Giữ giới trong sạch trước khi hành thiền giúp tâm không hối hận và dễ an định.",
      en: "Clean morality frees the heart from remorse so concentration settles naturally.",
      my: "သီလစင်ကြယ်မှ စိတ်ကြည်လင်ပြီး သမာဓိ လွယ်ကူစွာ တည်နိုင်မည်။",
    },
    patterns: ["Sīla", "Sila", "သီလ"],
  },
  {
    id: "ajivatthamaka-sila",
    pali: "Ājīvaṭṭhamaka-sīla",
    burmese: "အာဇီဝဋ္ဌမကသီလ",
    englishTerm: "Eightfold morality with right livelihood",
    vietnameseTerm: "Chánh Mạng Bát Giới",
    phoneticEn: "aa-JEE-vaht-thah-mah-kah SEE-lah",
    phoneticVi: "A-gi-vát-tha-ma-ca Si-la",
    phoneticMy: "ah-zee-wa-hta-ma-ka thee-la",
    category: "virtue",
    meaning: {
      vi: "Chánh Mạng Bát Giới — 8 giới gồm 3 thân nghiệp, 4 khẩu nghiệp và chánh mạng làm giới thứ tám.",
      en: "Eightfold morality with Right Livelihood as the eighth — guarding body, four forms of speech, and livelihood.",
      my: "ကာယကံ ၃ ပါး၊ ဝစီကံ ၄ ပါးနှင့် သမ္မာအာဇီဝ ပေါင်း ၈ ပါးသော သီလ။",
    },
    practiceNote: {
      vi: "Trong khóa thiền, giữ tịnh khẩu là cách trực tiếp bảo vệ trọn vẹn bốn khẩu giới.",
      en: "Maintaining noble silence during retreat directly protects all four verbal precepts.",
      my: "တရားစခန်း၌ စကားနည်းခြင်းသည် အာဇီဝဋ္ဌမကသီလကို အကောင်းဆုံး စောင့်ထိန်းခြင်းဖြစ်သည်။",
    },
    patterns: [
      "Ājīvaṭṭhamaka-sīla",
      "Ajivatthamaka-sila",
      "Ajivatthamaka sila",
      "အာဇီဝဋ္ဌမကသီလ",
    ],
  },
  {
    id: "samadhi",
    pali: "Samādhi",
    burmese: "သမာဓိ",
    englishTerm: "Concentration",
    vietnameseTerm: "Thiền định",
    phoneticEn: "sah-MAA-dhee",
    phoneticVi: "Sa-ma-đi",
    phoneticMy: "tha-ma-dee",
    category: "foundation",
    meaning: {
      vi: "Định — sự an trú vững vàng, nhất tâm và tĩnh lặng của tâm trên đề mục thiền.",
      en: "Concentration — steady, unified collectedness of mind resting on the meditation object.",
      my: "စိတ်၏ တည်ငြိမ်မှု — အာရုံတစ်ခုတည်း၌ စိတ်တည်ကြည်နေခြင်း။",
    },
    practiceNote: {
      vi: "Định vững là bệ phóng để chuyển sang quán tuệ Minh sát, không phải đích dừng lại cuối cùng.",
      en: "Use settled concentration as the springboard into Vipassanā wisdom, not as a final stop.",
      my: "သမာဓိတည်လာလျှင် နိမိတ်၌ မရပ်ဘဲ ပညာဘက်သို့ တက်လှမ်းရှုမှတ်ပါ။",
    },
    patterns: ["Samādhi", "Samadhi", "သမာဓိ"],
  },
  {
    id: "panna",
    pali: "Paññā",
    burmese: "ပညာ",
    englishTerm: "Wisdom",
    vietnameseTerm: "Trí tuệ",
    phoneticEn: "PAHN-nyaa",
    phoneticVi: "Păn-nha",
    phoneticMy: "pyin-nya",
    category: "insight",
    meaning: {
      vi: "Trí tuệ — sự hiểu biết chân thật về nhân duyên và tam tướng, dẫn đến đoạn trừ phiền não.",
      en: "Wisdom — penetrating understanding of reality that uproots delusion and defilements.",
      my: "အမှန်တရားကို ထိုးထွင်းသိမြင်သော အသိဉာဏ်ပညာ။",
    },
    practiceNote: {
      vi: "Kết hợp học hỏi đúng đắn (Suta-paññā) với tuệ kinh nghiệm trực tiếp khi hành thiền.",
      en: "Balance sound scriptural learning with direct experiential wisdom on the cushion.",
      my: "မှန်ကန်သော သုတပညာနှင့် လက်တွေ့ ဘာဝနာပညာကို တွဲဖက်အားထုတ်ပါ။",
    },
    patterns: ["Paññā", "Panna", "ပညာ"],
  },
  {
    id: "suta-panna",
    pali: "Suta-paññā",
    burmese: "သုတပညာ",
    englishTerm: "Wisdom from listening and learning",
    vietnameseTerm: "Văn tuệ",
    phoneticEn: "SOO-tah PAHN-nyaa",
    phoneticVi: "Su-ta Păn-nha",
    phoneticMy: "thu-ta pyin-nya",
    category: "foundation",
    meaning: {
      vi: "Văn tuệ — trí tuệ có được nhờ lắng nghe Chánh pháp và học hỏi lời dạy chân chánh từ bậc thiện trí.",
      en: "Wisdom gained through listening and studying authentic Dhamma teachings.",
      my: "တရားတော်ကို မှန်ကန်စွာ နာကြားသင်ယူခြင်းဖြင့် ရရှိသော အသိပညာ။",
    },
    practiceNote: {
      vi: "Nghe Pháp đúng giúp tránh hiểu lầm đường lối trước khi đi sâu vào thực hành.",
      en: "Reliable listening keeps meditation practice aligned with the Buddha's genuine path.",
      my: "ဗဟုသုတနည်းပြီး အတွေးမလွန်စေရန် မှန်ကန်သော သုတပညာကို ဆည်းပူးပါ။",
    },
    patterns: ["Suta-paññā", "Suta-panna", "Suta panna", "သုတပညာ"],
  },
  {
    id: "nibbana",
    pali: "Nibbāna",
    burmese: "နိဗ္ဗာန်",
    englishTerm: "Liberation, Nibbana",
    vietnameseTerm: "Niết-bàn",
    phoneticEn: "nib-BAA-nah",
    phoneticVi: "Níp-ba-na",
    phoneticMy: "nayk-ban",
    category: "path",
    meaning: {
      vi: "Niết-bàn — sự chấm dứt hoàn toàn tham, sân, si và mọi khổ đau luân hồi; trạng thái tối thượng an lạc.",
      en: "Nibbāna — the complete cessation of greed, hatred, delusion, and conditioned suffering.",
      my: "ရုပ်နာမ်သင်္ခါရနှင့် ကိလေသာအားလုံး အကြွင်းမဲ့ ချုပ်ငြိမ်းရာ အမြတ်ဆုံးချမ်းသာ။",
    },
    practiceNote: {
      vi: "Ghi nhận từng đối tượng đến khi tan biến hoàn toàn là từng bước tiến gần đến Niết-bàn.",
      en: "Noting each arising phenomenon through to its passing draws you step by step toward Nibbāna.",
      my: "မှတ်စရာ ပေါ်လာတိုင်း ကုန်ဆုံးပျောက်ပျက်သည်အထိ ရှုမှတ်ခြင်းသည် နိဗ္ဗာန်သို့ နီးစေသည်။",
    },
    patterns: ["Nibbāna", "Nibbana", "နိဗ္ဗာန်"],
  },
  {
    id: "appamada",
    pali: "Appamāda",
    burmese: "အပ္ပမာဒ",
    englishTerm: "Heedfulness",
    vietnameseTerm: "Không phóng dật",
    phoneticEn: "ahp-pah-MAA-dah",
    phoneticVi: "Áp-pa-ma-đa",
    phoneticMy: "at-pa-ma-da",
    category: "virtue",
    meaning: {
      vi: "Không phóng dật — luôn duy trì chánh niệm tỉnh giác liên tục trong mọi oai nghi, không buông lung.",
      en: "Heedfulness or non-negligence — continuous mindfulness without lapse in every posture.",
      my: "မမေ့မလျော့သော သတိတရား — အချိန်တိုင်း သတိကပ်နေခြင်း။",
    },
    practiceNote: {
      vi: "Đừng đợi đến khi ngồi thiền hay đau mới nhớ niệm; hãy giữ chánh niệm ngay khi đi, ăn và nằm.",
      en: "Do not wait for pain or the cushion to remember mindfulness—bring it to walking, eating, and resting.",
      my: "ထိမှ နာမှ သတိရခြင်းမဟုတ်ဘဲ သွား၊ စား၊ နေ အချိန်တိုင်း သတိကပ်ထားပါ။",
    },
    patterns: ["Appamāda", "Appamada", "အပ္ပမာဒ"],
  },
  {
    id: "yoniso-manasikara",
    pali: "Yoniso manasikāra",
    burmese: "ယောနိသောမနသိကာရ",
    englishTerm: "Wise attention",
    vietnameseTerm: "Như lý tác ý",
    phoneticEn: "YOH-nee-soh mah-nah-see-KAA-rah",
    phoneticVi: "Yô-ni-sô ma-na-si-ca-ra",
    phoneticMy: "yaw-ni-thaw ma-na-thi-ka-ya",
    category: "foundation",
    meaning: {
      vi: "Như lý tác ý — hướng tâm suy xét khéo léo, đúng chân lý và nhân duyên thay vì phản ứng theo phiền não.",
      en: "Wise attention — directing the mind skillfully in accordance with Dhamma and truth.",
      my: "မှန်ကန်သင့်တင့်စွာ နှလုံးသွင်းဆင်ခြင်ခြင်း။",
    },
    practiceNote: {
      vi: "Một niệm tác ý khéo đúng lúc có thể chặn đứng cả chuỗi sân hận và hiểu lầm.",
      en: "A single moment of wise attention can halt an entire chain of anger or misunderstanding.",
      my: "နှလုံးသွင်းမှန်ကန်မှ ကုသိုလ်စိတ်ဖြစ်၍ ဆင်းရဲဒုက္ခမှ ကင်းဝေးမည်။",
    },
    patterns: [
      "Yoniso manasikāra",
      "Yoniso manasikara",
      "Yoniso-manasikāra",
      "ယောနိသောမနသိကာရ",
    ],
  },
  {
    id: "viriya",
    pali: "Vīriya",
    burmese: "ဝီရိယ",
    englishTerm: "Diligent effort",
    vietnameseTerm: "Tinh tấn",
    phoneticEn: "VEE-ree-yah",
    phoneticVi: "Vi-ri-ya",
    phoneticMy: "wi-ri-ya",
    category: "virtue",
    meaning: {
      vi: "Tinh tấn — nghị lực bền bỉ, dũng mãnh vượt qua uể oải để duy trì chánh niệm liên tục.",
      en: "Energy or diligent effort — persevering wholeheartedly without slackening.",
      my: "ဇွဲလုံ့လ ကြိုးစားအားထုတ်မှု — မလျော့ရဲဘဲ စွဲမြဲစွာ အားထုတ်ခြင်း။",
    },
    practiceNote: {
      vi: "Như con bò kéo xe qua bùn lầy, hãy dốc toàn tâm tinh tấn ngay trong hiện tại.",
      en: "Like an ox pulling a cart through mud, apply resolute effort right here in the present.",
      my: "နွားကြီး ရွှံ့ထဲ၌ လှည်းရုန်းသကဲ့သို့ ဝီရိယအဓိပတိတက်၍ အားထုတ်ပါ။",
    },
    patterns: ["Vīriya", "Viriya", "ဝီရိယ"],
  },
  {
    id: "piti",
    pali: "Pīti",
    burmese: "ပီတိ",
    englishTerm: "Dhamma joy and rapture",
    vietnameseTerm: "Pháp hỷ",
    phoneticEn: "PEE-tee",
    phoneticVi: "Pi-ti",
    phoneticMy: "pi-ti",
    category: "mind",
    meaning: {
      vi: "Pháp hỷ — niềm hoan hỷ thanh lương, tươi mát sinh khởi khi hành thiền đúng đắn.",
      en: "Rapture or Dhamma joy — uplifting gladness that keeps meditation alive and fresh.",
      my: "တရား၌ မွေ့လျော်နှစ်သက်သော ဝမ်းမြောက်မှု ပီတိ။",
    },
    practiceNote: {
      vi: "Thiếu Pháp hỷ, việc ngồi thiền dễ trở nên khô khan máy móc như dây chuyền nhà máy.",
      en: "Without Dhamma joy, sitting can feel dry and mechanical; appreciate the quiet clarity of practice.",
      my: "တရားပီတိမရှိလျှင် တရားထိုင်ရသည်မှာ ခြောက်ကပ်သွားတတ်သည်။",
    },
    patterns: ["Pīti", "Piti", "ပီတိ"],
  },
  {
    id: "saddha",
    pali: "Saddhā",
    burmese: "သဒ္ဓါ",
    englishTerm: "Faith and confidence",
    vietnameseTerm: "Đức tin",
    phoneticEn: "SAHD-daa",
    phoneticVi: "Sát-đa",
    phoneticMy: "tha-da",
    category: "virtue",
    meaning: {
      vi: "Đức tin — niềm tin sáng suốt đặt nơi Tam Bảo, luật nhân quả và con đường tu tập.",
      en: "Confidence or faith — lucid trust grounded in the Triple Gem, kamma, and the path.",
      my: "ရတနာသုံးပါးနှင့် ကံ ကံ၏အကျိုးကို ကြည်လင်စွာ ယုံကြည်မှု။",
    },
    practiceNote: {
      vi: "Đức tin cần đi đôi với trí tuệ (Paññā) để không rơi vào mù quáng hay cực đoan.",
      en: "Balance faith with wisdom so confidence stays bright, steady, and realistic.",
      my: "သဒ္ဓါတရားကို ပညာနှင့် ညှိ၍ တရားအားထုတ်ပါ။",
    },
    patterns: ["Saddhā", "Saddha", "သဒ္ဓါ"],
  },
  {
    id: "hiri",
    pali: "Hiri",
    burmese: "ဟိရိ",
    englishTerm: "Moral shame",
    vietnameseTerm: "Tàm, lòng biết hổ thẹn",
    phoneticEn: "HEE-ree",
    phoneticVi: "Hi-ri",
    phoneticMy: "hi-ri",
    category: "virtue",
    meaning: {
      vi: "Tàm — lòng tự trọng, biết hổ thẹn bên trong trước hành động bất thiện.",
      en: "Moral shame — inner self-respect that recoils from unwholesome deeds.",
      my: "မကောင်းမှု အကုသိုလ်ပြုရမည်ကို ကိုယ်တိုင် ရှက်ကြောက်ခြင်း။",
    },
    practiceNote: {
      vi: "Hiri và Ottappa là hai pháp hộ trì thế gian, giữ tâm không buông thả vào bất thiện.",
      en: "Together with Ottappa, Hiri safeguards the heart from sliding into unwholesome habits.",
      my: "ဟိရိ ဩတ္တပ္ပရှိမှ အကုသိုလ်ပြုရန် မရဲတင်းဘဲ သီလလုံခြုံမည်။",
    },
    patterns: ["Hiri", "ဟိရိ"],
  },
  {
    id: "ottappa",
    pali: "Ottappa",
    burmese: "ဩတ္တပ္ပ",
    englishTerm: "Moral dread",
    vietnameseTerm: "Quý, lòng ghê sợ tội lỗi",
    phoneticEn: "oht-TAHP-pah",
    phoneticVi: "Ót-táp-pa",
    phoneticMy: "awt-tat-pa",
    category: "virtue",
    meaning: {
      vi: "Quý — sự ghê sợ hậu quả đau khổ của việc ác, ngăn mình làm hại mình và người.",
      en: "Moral dread — wise fear of the painful consequences of unwholesome actions.",
      my: "မကောင်းမှု အကုသိုလ်၏ အကျိုးဆက်ကို ကြောက်ရွံ့ထိတ်လန့်ခြင်း။",
    },
    practiceNote: {
      vi: "Thấy rõ quả khổ của lời nói và việc làm bất thiện giúp tâm lập tức dừng lại.",
      en: "Seeing the real harm of unwholesome speech or deeds naturally restrains the mind.",
      my: "အကုသိုလ်၏ အပြစ်ကို မြင်၍ ကြောက်ရွံ့စောင့်စည်းပါ။",
    },
    patterns: ["Ottappa", "ဩတ္တပ္ပ"],
  },
  {
    id: "santi",
    pali: "Santi",
    burmese: "သန္တိ",
    englishTerm: "Inner peace",
    vietnameseTerm: "Tịch tịnh, an bình nội tâm",
    phoneticEn: "SAHN-tee",
    phoneticVi: "San-ti",
    phoneticMy: "thun-tee",
    category: "path",
    meaning: {
      vi: "Tịch tịnh / An bình nội tâm — sự lắng dịu sâu xa khi biết nhẫn nại và buông xả phiền não.",
      en: "Inner peace and stillness — deep calm born of patience and letting go.",
      my: "ကိလေသာအပူငြိမ်း၍ စိတ်နှလုံး ငြိမ်းအေးခြင်း။",
    },
    practiceNote: {
      vi: "Nhẫn nại trước thăng trầm cuộc đời và cảm thọ trên thân là cánh cửa dẫn tới sự an bình thật sự.",
      en: "Enduring worldly ups and downs and bodily sensations with patience unlocks genuine peace.",
      my: "လောကဓံနှင့် ဝေဒနာများကို သည်းခံနိုင်မှ ငြိမ်းအေးမှု အစစ်ကို ရရှိမည်။",
    },
    patterns: ["Santi", "သန္တိ"],
  },
  {
    id: "sakkaya-ditthi",
    pali: "Sakkāya-diṭṭhi",
    burmese: "သက္ကာယဒိဋ္ဌိ",
    englishTerm: "Identity view",
    vietnameseTerm: "Thân kiến",
    phoneticEn: "sahk-KAA-yah DIT-thee",
    phoneticVi: "Sắc-ca-ya Đít-thi",
    phoneticMy: "thet-ka-ya dayk-htee",
    category: "mind",
    meaning: {
      vi: "Thân kiến — chấp lầm năm uẩn danh sắc này là 'ta', 'của ta', đàn ông hay đàn bà thật sự.",
      en: "Identity view — falsely taking the five aggregates of mind and matter to be a permanent 'I' or self.",
      my: "ခန္ဓာ ၅ ပါး ရုပ်နာမ်ပေါ်၌ ငါ၊ သူတစ်ပါး၊ ယောက်ျား၊ မိန်းမဟု မှားယွင်းစွဲယူခြင်း။",
    },
    practiceNote: {
      vi: "Đây là sợi dây trói buộc đầu tiên cần đoạn trừ tận gốc bằng tuệ Minh sát và Tu-đà-hoàn đạo.",
      en: "This is the very first fetter to uproot—until it falls, release from saṃsāra cannot begin.",
      my: "သံသရာဝဋ်မှ လွတ်မြောက်ရန် ပထမဆုံး ပယ်သတ်ရမည့် အယူမှားဖြစ်သည်။",
    },
    patterns: ["Sakkāya-diṭṭhi", "Sakkaya-ditthi", "Sakkaya ditthi", "သက္ကာယဒိဋ္ဌိ"],
  },
  {
    id: "ditthi",
    pali: "Diṭṭhi",
    burmese: "ဒိဋ္ဌိ",
    englishTerm: "Wrong view",
    vietnameseTerm: "Tà kiến",
    phoneticEn: "DIT-thee",
    phoneticVi: "Đít-thi",
    phoneticMy: "dayk-htee",
    category: "mind",
    meaning: {
      vi: "Tà kiến — quan điểm sai lầm về bản chất sự thật, nguyên nhân giữ chúng sinh trong vòng luân hồi.",
      en: "Wrong view — distorted belief about reality that keeps beings bound in cyclic existence.",
      my: "အမှန်တရားကို လွဲမှားစွာ စွဲယူသော အယူမှား။",
    },
    practiceNote: {
      vi: "Soi chiếu mọi quan điểm cá nhân qua lời dạy chân chính của Đức Phật để không rơi vào cố chấp.",
      en: "Check personal assumptions against the Buddha's teaching and direct observation.",
      my: "ဒိဋ္ဌိကွာမှ သံသရာဝဋ်ဆင်းရဲမှ လွတ်မြောက်နိုင်မည်။",
    },
    patterns: ["Diṭṭhi", "Ditthi", "ဒိဋ္ဌိ"],
  },
  {
    id: "asmimana",
    pali: "Asmimāna",
    burmese: "အသ္မိမာန",
    englishTerm: "The conceit I am",
    vietnameseTerm: "Ngã mạn",
    phoneticEn: "ahs-mee-MAA-nah",
    phoneticVi: "Át-mi-ma-na",
    phoneticMy: "ah-tha-mi-ma-na",
    category: "mind",
    meaning: {
      vi: "Ngã mạn — cảm giác vi tế 'tôi là', gốc rễ của tâm so sánh hơn thua và tự ái.",
      en: "The conceit 'I am' — the subtle sense of self-importance underlying all comparison.",
      my: "'ငါ' ဟူသော သိမ်မွေ့သည့် ထောင်လွှားစွဲလမ်းမှု မာန။",
    },
    practiceNote: {
      vi: "Đức Phật dạy: nhiếp phục được ngã mạn 'tôi là' chính là niềm hạnh phúc tối thượng.",
      en: "The Buddha declared that removing the conceit 'I am' is the supreme happiness.",
      my: "အသ္မိမာနကို ဖယ်ရှားနိုင်ခြင်းသည် အမြတ်ဆုံးချမ်းသာ ဖြစ်သည်။",
    },
    patterns: ["Asmimāna", "Asmimana", "အသ္မိမာန"],
  },
  {
    id: "mana",
    pali: "Māna",
    burmese: "မာန",
    englishTerm: "Conceit",
    vietnameseTerm: "Mạn, tâm so sánh",
    phoneticEn: "MAA-nah",
    phoneticVi: "Ma-na",
    phoneticMy: "ma-na",
    category: "mind",
    meaning: {
      vi: "Mạn — tâm so sánh mình với người (hơn, bằng hay thua), tự cao hoặc không chịu thua kém.",
      en: "Conceit — comparing oneself as superior, equal, or inferior to others.",
      my: "'သူပဲ ငါပဲ' နှိုင်းယှဉ်ခြင်း၊ ထောင်လွှားခြင်းနှင့် မခံချင်စိတ်ဖြစ်ခြင်း။",
    },
    practiceNote: {
      vi: "Ngay cả tự ti hay khó chịu khi bị góp ý cũng là một dạng vi tế của Māna.",
      en: "Not only arrogance, but defensiveness and resentment under comparison are also Māna.",
      my: "ထောင်လွှားရုံသာမက နှိုင်းယှဉ်မခံချင်စိတ်သည်လည်း မာနပင်ဖြစ်သည်။",
    },
    patterns: ["Māna", "Mana", "မာန"],
  },
  {
    id: "vicikiccha",
    pali: "Vicikicchā",
    burmese: "ဝိစိကိစ္ဆာ",
    englishTerm: "Skeptical doubt",
    vietnameseTerm: "Hoài nghi",
    phoneticEn: "vee-chee-KITCH-chaa",
    phoneticVi: "Vi-chi-kích-cha",
    phoneticMy: "wee-si-kayk-hsa",
    category: "mind",
    meaning: {
      vi: "Hoài nghi — sự phân vân, thiếu tin tưởng vào pháp hành, Tam Bảo hoặc kết quả tu tập.",
      en: "Skeptical doubt — wavering uncertainty about the method, Dhamma, or one's practice.",
      my: "တရားလမ်းစဉ်နှင့် ရတနာသုံးပါးအပေါ် ဝေခွဲမရ ယုံမှားသံသယဖြစ်ခြင်း။",
    },
    practiceNote: {
      vi: "Khi tâm tự hỏi 'liệu niệm có hết đau không?', hãy ghi nhận ngay 'hoài nghi, hoài nghi'.",
      en: "When thoughts ask 'Does this really work?', simply note 'doubting, doubting.'",
      my: "'ဟုတ်ရဲ့လား' ဟု သံသယဝင်လာလျှင် သံသယစိတ်ကိုပင် တိုက်ရိုက်မှတ်ပါ။",
    },
    patterns: ["Vicikicchā", "Vicikiccha", "ဝိစိကိစ္ဆာ"],
  },
  {
    id: "lobha-dosa-moha",
    pali: "Lobha · Dosa · Moha",
    burmese: "လောဘ၊ ဒေါသ၊ မောဟ",
    englishTerm: "Greed, hatred, and delusion",
    vietnameseTerm: "Tham, Sân, Si",
    phoneticEn: "LOH-bah · DOH-sah · MOH-hah",
    phoneticVi: "Lô-ba · Đô-sa · Mô-ha",
    phoneticMy: "law-ba, daw-tha, maw-ha",
    category: "mind",
    meaning: {
      vi: "Tham – Sân – Si: ba gốc rễ bất thiện tạo nên mọi khổ đau và hành động sai lầm.",
      en: "Greed, hatred, and delusion — the three unwholesome roots of suffering.",
      my: "အကုသိုလ်အားလုံး၏ မူလအမြစ်သုံးပါး — တပ်မက်မှု၊ အမျက်ထွက်မှုနှင့် တွေဝေမှု။",
    },
    practiceNote: {
      vi: "Ngay cả một thoáng 'không ưa' vi tế cũng có thể châm ngòi cho cả ba gốc Tham, Sân, Si.",
      en: "Even subtle displeasure can spark greed, aversion, and confusion if left unnoticed.",
      my: "သိမ်မွေ့သော မကြည်ဖြူစိတ်ကလေးကို ချက်ချင်းသတိထား ပြုပြင်ပါ။",
    },
    patterns: ["Lobha", "Dosa", "Moha", "လောဘ", "ဒေါသ", "မောဟ"],
  },
  {
    id: "pisunavaca",
    pali: "Pisuṇavācā",
    burmese: "ပိသုဏဝါစာ",
    englishTerm: "Divisive speech",
    vietnameseTerm: "Lời nói chia rẽ",
    phoneticEn: "pee-soo-nah-VAA-chaa",
    phoneticVi: "Pi-su-na-va-cha",
    phoneticMy: "pi-thu-na wa-sa",
    category: "virtue",
    meaning: {
      vi: "Lời nói chia rẽ / đâm thọc — lời nói làm rạn nứt tình thương và sự hòa hợp giữa mọi người.",
      en: "Divisive or slanderous speech — words that sow discord and break harmony.",
      my: "ကုန်းချောစကား — သူတစ်ပါး အချစ်ပျက်၊ ညီညွတ်မှုပျက်စေသော စကား။",
    },
    practiceNote: {
      vi: "Cẩn trọng ngay cả khi kể chuyện bản thân mà vô tình kéo lỗi của người khác vào.",
      en: "Watch even casual stories about yourself so others' faults do not slip in.",
      my: "မိမိအကြောင်း ပြောရင်းဖြင့်ပင် သူတစ်ပါးအပြစ် မပါသွားအောင် သတိထားပါ။",
    },
    patterns: ["Pisuṇavācā", "Pisunavaca", "Pisunavācā", "ပိသုဏဝါစာ"],
  },
  {
    id: "brahmavihara",
    pali: "Brahmavihāra",
    burmese: "ဗြဟ္မဝိဟာရ",
    englishTerm: "Four Sublime Abodes",
    vietnameseTerm: "Tứ Vô Lượng Tâm",
    phoneticEn: "brah-mah-vee-HAA-rah",
    phoneticVi: "Bơ-ram-ma-vi-ha-ra",
    phoneticMy: "bya-ma wi-ha-ya",
    category: "virtue",
    meaning: {
      vi: "Tứ Vô Lượng Tâm — Từ (Mettā), Bi (Karuṇā), Hỷ (Muditā) và Xả (Upekkhā).",
      en: "The Four Sublime Abodes: loving-kindness, compassion, appreciative joy, and equanimity.",
      my: "မေတ္တာ၊ ကရုဏာ၊ မုဒိတာ၊ ဥပေက္ခာ ဟူသော မြင့်မြတ်သည့် စိတ်နေစိတ်ထား လေးပါး။",
    },
    practiceNote: {
      vi: "Sống công bằng, không thiên vị (không theo Agati) là biểu hiện thực tế của Tứ Vô Lượng Tâm.",
      en: "Practicing fairness without bias brings the Brahmavihāras alive in daily conduct.",
      my: "အဂတိမလိုက်ဘဲ ဗြဟ္မဝိဟာရတရား ၄ ပါးကို နေ့စဉ်ပွားများပါ။",
    },
    patterns: ["Brahmavihāra", "Brahmavihara", "ဗြဟ္မဝိဟာရ"],
  },
  {
    id: "kalyanamitta",
    pali: "Kalyāṇamitta",
    burmese: "ကလျာဏမိတ္တ",
    englishTerm: "Noble spiritual friend",
    vietnameseTerm: "Thiện tri thức",
    phoneticEn: "kahl-yaa-nah-MIT-tah",
    phoneticVi: "Can-ya-na-mít-ta",
    phoneticMy: "ka-lya-na mayk-ta",
    category: "virtue",
    meaning: {
      vi: "Thiện tri thức / Bạn lành trong Đạo — bậc thầy hoặc bạn đồng tu hướng dẫn mình sống đúng Chánh pháp.",
      en: "Noble friend or spiritual mentor — a wise teacher or companion guiding you in Dhamma.",
      my: "ကောင်းမြတ်သော မိတ်ဆွေ — တရားလမ်းမှန်ကို ညွှန်ပြဆုံးမပေးသော ဆရာကောင်း သမားကောင်း။",
    },
    practiceNote: {
      vi: "Gần gũi bậc thiện tri thức, trình pháp trung thực và giữ tâm dễ dạy như Sa-di Rāhula.",
      en: "Stay close to a wise teacher, report your meditation honestly, and stay easy to instruct.",
      my: "ဆရာကောင်းထံ အနီးကပ် ဆုံးမခံယူပြီး တစ်ကြိမ်မှားလျှင် ထပ်မမှားအောင် ပြင်ပါ။",
    },
    patterns: ["Kalyāṇamitta", "Kalyanamitta", "ကလျာဏမိတ္တ"],
  },
  {
    id: "agati",
    pali: "Agati",
    burmese: "အဂတိ",
    englishTerm: "Bias and partiality",
    vietnameseTerm: "Thiên vị",
    phoneticEn: "ah-GAH-tee",
    phoneticVi: "A-ga-ti",
    phoneticMy: "ah-ga-tee",
    category: "mind",
    meaning: {
      vi: "Bốn đường thiên vị — hành xử lệch lạc vì thương (tham), ghét (sân), sợ hãi hoặc si mê.",
      en: "Bias or prejudice — acting unfairly out of favoritism, anger, fear, or delusion.",
      my: "ချစ်ခြင်း၊ မုန်းခြင်း၊ ကြောက်ခြင်း၊ မသိခြင်းကြောင့် ဘက်လိုက်မိသော အဂတိတရား ၄ ပါး။",
    },
    practiceNote: {
      vi: "Giữ tâm công bằng trước mọi người và mọi đối tượng thiền giúp trí tuệ sáng tỏ.",
      en: "Impartiality toward people and meditation objects keeps awareness clear and balanced.",
      my: "သမာသမတ်ကျပြီး အဂတိမလိုက်ဘဲ မျှမျှတတ ကျင့်သုံးပါ။",
    },
    patterns: ["Agati", "အဂတိ"],
  },
  {
    id: "cetana",
    pali: "Cetanā",
    burmese: "စေတနာ",
    englishTerm: "Volition and intention",
    vietnameseTerm: "Tác ý",
    phoneticEn: "CHEH-tah-naa",
    phoneticVi: "Chê-ta-na",
    phoneticMy: "say-da-na",
    category: "virtue",
    meaning: {
      vi: "Tác ý / Chủ tâm — động lực thiện hay bất thiện quyết định phẩm chất của nghiệp (trước, trong và sau khi làm).",
      en: "Volition or intention — the mental drive that shapes kamma before, during, and after an act.",
      my: "စေ့ဆော်တတ်သောစိတ် — ဒါနနှင့် ကုသိုလ်ပြုရာ၌ ရှေ့၊ လယ်၊ နောက် စေတနာသုံးတန်။",
    },
    practiceNote: {
      vi: "Khi bố thí hay hành thiện, giữ trọn vẹn cả ba tác ý: hoan hỷ trước, trong và sau khi làm.",
      en: "Keep your intention bright before, during, and after every act of generosity.",
      my: "ပုဗ္ဗ၊ မုဉ္စ၊ အပရ စေတနာသုံးတန် ပြည့်စုံမှ ကုသိုလ်အကျိုးပေး ပြည့်စုံမည်။",
    },
    patterns: [
      "Pubba-cetanā",
      "Muñca-cetanā",
      "Apara-cetanā",
      "Cetanā",
      "Cetana",
      "စေတနာ",
    ],
  },
  {
    id: "kammatthana",
    pali: "Kammaṭṭhāna",
    burmese: "ကမ္မဋ္ဌာန်း",
    englishTerm: "Meditation subject",
    vietnameseTerm: "Đề mục hành thiền",
    phoneticEn: "kahm-maht-THAA-nah",
    phoneticVi: "Căm-mát-tha-na",
    phoneticMy: "ka-ma-htan",
    category: "foundation",
    meaning: {
      vi: "Nghiệp xứ / Đề mục hành thiền — đối tượng cốt lõi làm chỗ đứng để tâm quán sát liên tục.",
      en: "Meditation subject or primary working ground for mindfulness practice.",
      my: "တရားအားထုတ်ရာ ပင်တိုင်အာရုံ — စိတ်တည်ဆောက်၍ ရှုမှတ်ရာ နေရာ။",
    },
    practiceNote: {
      vi: "Như con nhện giữa lưới, sau khi ghi nhận đối tượng phụ tan biến, hãy quay về đề mục chính.",
      en: "Like a spider returning to the center of its web, come back to your primary anchor once a distraction passes.",
      my: "မှတ်စရာ ပျောက်သွားလျှင် ပင်တိုင်ကမ္မဋ္ဌာန်းသို့ ပြန်လာမှတ်ပါ။",
    },
    patterns: ["Kammaṭṭhāna", "Kammatthana", "ကမ္မဋ္ဌာန်း"],
  },
  {
    id: "nimitta",
    pali: "Nimitta",
    burmese: "နိမိတ်",
    englishTerm: "Mental sign",
    vietnameseTerm: "Thiền tướng",
    phoneticEn: "nee-MIT-tah",
    phoneticVi: "Ni-mít-ta",
    phoneticMy: "na-mayk",
    category: "foundation",
    meaning: {
      vi: "Thiền tướng — ánh sáng hoặc hình ảnh tâm lý xuất hiện khi định tâm bắt đầu vững mạnh.",
      en: "Mental sign or light appearing as concentration becomes steady.",
      my: "သမာဓိတည်လာသောအခါ စိတ်၌ ထင်မြင်လာသော အရောင်အလင်း နိမိတ်။",
    },
    practiceNote: {
      vi: "Nimitta chỉ báo hiệu định tâm đang tụ; không bám chấp mà tiếp tục quán sát bản chất vô thường.",
      en: "Treat a nimitta simply as a sign of settling concentration; do not cling to it.",
      my: "နိမိတ်သည် သမာဓိတည်မှုကို ပြရုံမျှသာဖြစ်၍ စွဲလမ်းမနေဘဲ ဝိပဿနာသို့ ဆက်ရှုပါ။",
    },
    patterns: ["Nimitta", "နိမိတ်"],
  },
  {
    id: "nivarana",
    pali: "Nīvaraṇa",
    burmese: "နီဝရဏ",
    englishTerm: "Five Hindrances",
    vietnameseTerm: "Triền cái",
    phoneticEn: "NEE-vah-rah-nah",
    phoneticVi: "Ni-va-ra-na",
    phoneticMy: "nee-wa-ra-na",
    category: "mind",
    meaning: {
      vi: "Triền cái — năm chướng ngại che lấp tâm thiền: tham dục, sân hận, hôn trầm thụy miên, trạo cử hối quá, hoài nghi.",
      en: "The Five Hindrances that cloud clarity: sensual desire, ill-will, sloth-torpor, restlessness, and doubt.",
      my: "ကုသိုလ်တရားနှင့် ဉာဏ်အမြင်ကို ပိတ်ပင်တားဆီးတတ်သော တရား ၅ ပါး။",
    },
    practiceNote: {
      vi: "Khi buồn ngủ hay phóng tâm khởi lên, đừng bực bội — ghi nhận thẳng 'buồn ngủ', 'phóng tâm'.",
      en: "When drowsiness or restlessness appears, do not fight it—note it plainly as an object.",
      my: "အိပ်ငိုက်ခြင်း၊ စိတ်ပျံ့လွင့်ခြင်း ပေါ်လာလျှင်လည်း မချန်ဘဲ တိုက်ရိုက်မှတ်ပါ။",
    },
    patterns: ["Nīvaraṇa", "Nivarana", "နီဝရဏ"],
  },
  {
    id: "samsara",
    pali: "Saṃsāra",
    burmese: "သံသရာ",
    englishTerm: "Cyclic existence",
    vietnameseTerm: "Luân hồi",
    phoneticEn: "sum-SAA-rah",
    phoneticVi: "Săm-sa-ra",
    phoneticMy: "thun-dha-ya",
    category: "path",
    meaning: {
      vi: "Luân hồi — vòng quay sinh tử nối tiếp nhau bất tận do vô minh, tà kiến và ái dục thúc đẩy.",
      en: "Cyclic existence — the continuous round of birth, aging, sickness, and death.",
      my: "အဝိဇ္ဇာနှင့် တဏှာကြောင့် မဆုံးနိုင်ဘဲ လည်ပတ်နေသော ဘဝသံသရာ။",
    },
    practiceNote: {
      vi: "Chuẩn bị hành trang Chánh pháp ngay hôm nay thay vì đợi khi già, bệnh, chết bất ngờ ập tới.",
      en: "Prepare through practice now rather than grieving when aging, illness, and death arrive.",
      my: "အို၊ နာ၊ သေဘေး ကြုံမှ ပူဆွေးမနေဘဲ ယခုပင် တရားဖြင့် ကြိုတင်ပြင်ဆင်ပါ။",
    },
    patterns: ["Saṃsāra", "Samsara", "သံသရာ"],
  },
  {
    id: "magga-phala",
    pali: "Magga-Phala",
    burmese: "မဂ်ဖိုလ်",
    englishTerm: "Noble Path and Fruition",
    vietnameseTerm: "Đạo và Quả",
    phoneticEn: "MAHG-gah PHAH-lah",
    phoneticVi: "Mắc-ga Pha-la",
    phoneticMy: "met-hpo",
    category: "path",
    meaning: {
      vi: "Đạo và Quả — khoảnh khắc Thánh đạo đoạn trừ kiết sử và Thánh quả nếm hưởng Niết-bàn.",
      en: "Noble Path and Fruition — the supramundane insight that eradicates fetters and realizes Nibbāna.",
      my: "ကိလေသာကို ပယ်သတ်သော မဂ်ဉာဏ်နှင့် နိဗ္ဗာန်ကို ခံစားသော ဖိုလ်ဉာဏ်။",
    },
    practiceNote: {
      vi: "Đạo quả sinh khởi tự nhiên khi Giới trong sạch, Định vững vàng và Tuệ Minh sát chín muồi.",
      en: "Path and Fruition ripen naturally when morality, concentration, and insight mature together.",
      my: "သီလ၊ သမာဓိ၊ ပညာ ပြည့်စုံရင့်ကျက်သောအခါ မဂ်ဉာဏ် ဖိုလ်ဉာဏ် ဖြစ်ပေါ်လာမည်။",
    },
    patterns: ["Magga-Phala", "Magga Phala", "Magga Nana", "Phala Nana", "မဂ်ဖိုလ်", "မဂ်ဉာဏ်"],
  },
  {
    id: "vibhajjavada",
    pali: "Vibhajjavāda",
    burmese: "ဝိဘဇ္ဇဝါဒ",
    englishTerm: "Analytical doctrine",
    vietnameseTerm: "Phân biệt thuyết",
    phoneticEn: "vee-bahj-jah-VAA-dah",
    phoneticVi: "Vi-bách-cha-va-đa",
    phoneticMy: "wee-ba-za wa-da",
    category: "insight",
    meaning: {
      vi: "Phân biệt thuyết — tinh thần phân tích khách quan, thấy đúng như thật của Đức Phật, không mù quáng.",
      en: "Analytical doctrine — the Buddha's method of examining reality objectively rather than blind optimism.",
      my: "ကိုယ်တိုင် ခွဲခြမ်းဝေဖန် စိစစ်သုံးသပ်၍ အမှန်အတိုင်း မြင်သော ဘုရားရှင်၏ ဝါဒ။",
    },
    practiceNote: {
      vi: "Đạo Phật không phải lạc quan mù quáng, mà là thấy rõ sự thật (Realistic thinking) qua tự thân trải nghiệm.",
      en: "The Dhamma is realistic investigation—verify truth directly through your own mindful observation.",
      my: "အကောင်းမြင်ဝါဒ မဟုတ်ဘဲ အမှန်မြင်ဝါဒဖြင့် ကိုယ်တိုင်စိစစ် သိမြင်အောင် အားထုတ်ပါ။",
    },
    patterns: ["Vibhajjavāda", "Vibhajjavada", "ဝိဘဇ္ဇဝါဒ"],
  },
  {
    id: "sadhu",
    pali: "Sādhu",
    burmese: "သာဓု",
    englishTerm: "Well done",
    vietnameseTerm: "Lành thay",
    phoneticEn: "SAA-dhoo",
    phoneticVi: "Sa-đu",
    phoneticMy: "tha-doo",
    category: "virtue",
    meaning: {
      vi: "Lành thay! — lời tán thán, tùy hỷ công đức và xác nhận sự đồng thuận với điều thiện lành.",
      en: "Well done! — an expression of joyful appreciation and rejoicing in wholesome Dhamma.",
      my: "ကောင်းလေစွ — ကုသိုလ်ကောင်းမှုနှင့် တရားတော်ကို ဝမ်းမြောက်အနုမောဒနာပြုခြင်း။",
    },
    practiceNote: {
      vi: "Niệm 'Sādhu' bằng cả tấm lòng tùy hỷ sau thời pháp giúp nuôi dưỡng thiện tâm hoan hỷ.",
      en: "Saying 'Sādhu' sincerely rejoices in the Dhamma and brightens the heart.",
      my: "တရားနာပြီးတိုင်း ကြည်လင်ဝမ်းမြောက်စွာ သာဓုခေါ်ဆိုခြင်းသည် ကုသိုလ်ပွားစေသည်။",
    },
    patterns: ["Sādhu", "Sadhu", "သာဓု"],
  },
];

const CORE_IDS = new Set(PALI_GLOSSARY.map((t) => t.id));
const EXTRACTED_PALI_TERMS: PaliTerm[] = (
  Array.isArray(extractedPaliTermsRaw) ? extractedPaliTermsRaw : []
)
  .filter(
    (item): item is PaliTerm =>
      Boolean(item) &&
      typeof item === "object" &&
      typeof (item as PaliTerm).id === "string" &&
      !CORE_IDS.has((item as PaliTerm).id)
  );

if (EXTRACTED_PALI_TERMS.length > 0) {
  PALI_GLOSSARY.push(...EXTRACTED_PALI_TERMS);
}

const MASTERED_STORAGE_KEY = "tala_pali_mastered_v1";
const HIGHLIGHT_STORAGE_KEY = "tala_pali_highlight_v1";
const TERM_BY_ID = new Map<string, PaliTerm>(
  PALI_GLOSSARY.map((term) => [term.id, term])
);

export function getPaliTermById(id: string): PaliTerm | undefined {
  return TERM_BY_ID.get(id);
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function isMyanmarPattern(pattern: string): boolean {
  return /[\u1000-\u109F]/.test(pattern);
}

interface CompiledPattern {
  pattern: string;
  term: PaliTerm;
}

const COMPILED_PATTERNS: CompiledPattern[] = PALI_GLOSSARY.flatMap((term) =>
  term.patterns.map((pattern) => ({ pattern, term }))
).sort((a, b) => b.pattern.length - a.pattern.length);

const LATIN_LOOKUP = new Map<string, PaliTerm>();
const MYANMAR_LOOKUP = new Map<string, PaliTerm>();
const LATIN_SOURCES: string[] = [];
const MYANMAR_SOURCES: string[] = [];

for (const entry of COMPILED_PATTERNS) {
  if (isMyanmarPattern(entry.pattern)) {
    if (!MYANMAR_LOOKUP.has(entry.pattern)) {
      MYANMAR_LOOKUP.set(entry.pattern, entry.term);
      MYANMAR_SOURCES.push(escapeRegExp(entry.pattern));
    }
  } else {
    const key = entry.pattern.toLowerCase();
    if (!LATIN_LOOKUP.has(key)) {
      LATIN_LOOKUP.set(key, entry.term);
      LATIN_SOURCES.push(escapeRegExp(entry.pattern));
    }
  }
}

const COMBINED_PALI_REGEX = new RegExp(
  [
    LATIN_SOURCES.length > 0
      ? `(?<![\\p{L}\\p{N}])(?:${LATIN_SOURCES.join("|")})(?![\\p{L}\\p{N}])`
      : "",
    MYANMAR_SOURCES.length > 0 ? `(?:${MYANMAR_SOURCES.join("|")})` : "",
  ]
    .filter(Boolean)
    .join("|"),
  "giu"
);

function lookupTermForMatch(matched: string): PaliTerm | undefined {
  if (isMyanmarPattern(matched)) {
    return MYANMAR_LOOKUP.get(matched);
  }
  return LATIN_LOOKUP.get(matched.toLowerCase());
}

/**
 * Splits a paragraph into plain text and recognized Pāli term segments
 * using longest-match-first Unicode-safe boundary detection.
 */
export function tokenizeTextWithPali(text: string): PaliTextSegment[] {
  if (!text) return [];
  const segments: PaliTextSegment[] = [];
  const regex = new RegExp(COMBINED_PALI_REGEX.source, COMBINED_PALI_REGEX.flags);
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    const matchedValue = match[0];
    const term = lookupTermForMatch(matchedValue);
    if (!term) continue;

    if (match.index > lastIndex) {
      segments.push({ type: "text", value: text.slice(lastIndex, match.index) });
    }
    segments.push({ type: "pali", value: matchedValue, term });
    lastIndex = match.index + matchedValue.length;
  }

  if (lastIndex < text.length) {
    segments.push({ type: "text", value: text.slice(lastIndex) });
  }

  return segments;
}

/**
 * Extracts unique Pāli glossary terms occurring in a discourse or practice guide,
 * ordered by first appearance.
 */
export function extractPaliTermsFromText(text: string): PaliTerm[] {
  if (!text) return [];
  const seen = new Set<string>();
  const found: PaliTerm[] = [];

  for (const segment of tokenizeTextWithPali(text)) {
    if (segment.type === "pali" && !seen.has(segment.term.id)) {
      seen.add(segment.term.id);
      found.push(segment.term);
    }
  }

  return found;
}

export function pickPaliText(
  localized: PaliLocalizedText,
  locale: SiteLocale
): string {
  return localized[locale] || localized.en || localized.vi;
}

export function loadMasteredPaliIds(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(MASTERED_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((id): id is string => typeof id === "string")
      : [];
  } catch {
    return [];
  }
}

export function saveMasteredPaliIds(ids: string[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(MASTERED_STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // Ignore storage quota errors in private browsing modes.
  }
}

export function loadPaliHighlightEnabled(): boolean {
  if (typeof window === "undefined") return true;
  try {
    const raw = window.localStorage.getItem(HIGHLIGHT_STORAGE_KEY);
    if (raw === null) return true;
    return raw !== "false";
  } catch {
    return true;
  }
}

export function savePaliHighlightEnabled(enabled: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(HIGHLIGHT_STORAGE_KEY, String(enabled));
  } catch {
    // Ignore storage errors.
  }
}
