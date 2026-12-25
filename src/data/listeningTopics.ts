import type { LocalizedText } from "../types/archive";
import { LISTENING_TOPIC_IDS, type ListeningTopicId } from "../shared/topicIds";

export type TopicGroupId = "sitting" | "life" | "teaching";

export interface ListeningTopic {
  id: ListeningTopicId;
  group: TopicGroupId;
  /** Said the way a meditator would say it. */
  label: Required<LocalizedText>;
  about: Required<LocalizedText>;
  /** Other words visitors type for the same need. */
  aliases: string[];
}

// Burmese labels are pending native review, like the Burmese text in booksCopy.ts.
const TOPICS: Record<ListeningTopicId, Omit<ListeningTopic, "id">> = {
  "bat-dau": {
    group: "sitting",
    label: { vi: "Tôi mới bắt đầu", en: "I am just starting", my: "စတင်ကျင့်သူများအတွက်" },
    about: { vi: "Hướng dẫn căn bản", en: "Basic instructions", my: "အခြေခံ နည်းပြချက်" },
    aliases: ["người mới", "bắt đầu", "cách ngồi thiền", "căn bản", "beginner", "how to meditate"],
  },
  "tho-dau": {
    group: "sitting",
    label: { vi: "Ngồi lâu bị đau", en: "Pain while sitting", my: "ထိုင်ရင်း နာကျင်သောအခါ" },
    about: { vi: "Thọ khổ, cảm thọ", en: "Painful feeling, vedanā", my: "ဝေဒနာ" },
    aliases: ["đau", "nhức", "tê", "mỏi", "thọ khổ", "cảm thọ", "cơn đau", "pain", "vedana", "ဝေဒနာ"],
  },
  "tam-dinh": {
    group: "sitting",
    label: { vi: "Tâm cứ phóng đi", en: "My mind keeps wandering", my: "စိတ်ပျံ့လွင့်သောအခါ" },
    about: { vi: "Định tâm, hơi thở", en: "Concentration, breath", my: "သမာဓိ၊ အာနာပါန" },
    aliases: [
      "phóng tâm", "phóng dật", "định", "định tâm", "hơi thở", "buồn ngủ", "hôn trầm", "suy nghĩ",
      "samadhi", "anapana", "concentration", "wandering mind", "သမာဓိ",
    ],
  },
  "chinh-sua": {
    group: "sitting",
    label: { vi: "Tập mãi không tiến bộ", en: "My practice is stuck", my: "တရားမတိုးတက်သောအခါ" },
    about: { vi: "Chỉnh lại cách hành", en: "Adjusting the practice", my: "အကျင့်ကို ပြုပြင်ခြင်း" },
    aliases: ["không tiến bộ", "sai lầm", "tà định", "thiền sai", "quân bình", "ghi nhận", "stuck"],
  },
  "phien-nao": {
    group: "life",
    label: { vi: "Đang giận, buồn phiền", en: "Anger and distress", my: "ဒေါသနှင့် စိတ်ဆင်းရဲခြင်း" },
    about: { vi: "Tham, sân, ngã mạn", en: "Craving, anger, conceit", my: "ကိလေသာ" },
    aliases: ["giận", "sân", "sân hận", "buồn", "tham ái", "ngã mạn", "phiền não", "anger", "craving", "kilesa", "ဒေါသ"],
  },
  "doi-song": {
    group: "life",
    label: { vi: "Giữ chánh niệm mỗi ngày", en: "Mindful every day", my: "နေ့စဉ် သတိရှိခြင်း" },
    about: { vi: "Đời sống, lời nói, ứng xử", en: "Daily life, speech, others", my: "နေ့စဉ်ဘဝ" },
    aliases: ["đời sống", "hằng ngày", "gia đình", "công việc", "lời nói", "chánh niệm", "daily life", "mindfulness", "သတိ"],
  },
  "dong-luc": {
    group: "life",
    label: { vi: "Đang nản, cần tinh tấn", en: "I need encouragement", my: "အားထုတ်ရန် အားပေးမှု" },
    about: { vi: "Khích lệ, gương tu tập", en: "Effort, life stories", my: "ဝီရိယ" },
    aliases: ["nản", "chán nản", "lười", "tinh tấn", "động lực", "effort", "motivation", "ဝီရိယ"],
  },
  "vo-nga": {
    group: "teaching",
    label: { vi: "Vì sao nói là vô ngã?", en: "Why “non-self”?", my: "အနတ္တဟု ဆိုရခြင်း" },
    about: { vi: "Ngũ uẩn, tam tướng, tà kiến", en: "Aggregates, wrong view", my: "ခန္ဓာငါးပါး၊ လက္ခဏာသုံးပါး" },
    aliases: ["vô ngã", "ngũ uẩn", "năm uẩn", "vô thường", "tam tướng", "tà kiến", "anatta", "anicca", "aggregates", "ခန္ဓာ", "အနတ္တ"],
  },
  "luan-hoi": {
    group: "teaching",
    label: { vi: "Nghiệp và luân hồi", en: "Kamma and rebirth", my: "ကံနှင့် သံသရာ" },
    about: { vi: "Nhân quả, các cõi", en: "Cause and effect, planes", my: "ပဋိစ္စသမုပ္ပါဒ်" },
    aliases: ["nghiệp", "luân hồi", "nhân quả", "tái sinh", "duyên khởi", "kamma", "karma", "samsara", "သံသရာ", "ကံ"],
  },
  "thoat-kho": {
    group: "teaching",
    label: { vi: "Con đường thoát khổ", en: "The way out of suffering", my: "ဒုက္ခမှ လွတ်မြောက်ရာလမ်း" },
    about: { vi: "Tứ Diệu Đế, Niết-bàn", en: "Four Noble Truths, Nibbāna", my: "သစ္စာလေးပါး၊ နိဗ္ဗာန်" },
    aliases: ["thoát khổ", "tứ diệu đế", "niết-bàn", "niết bàn", "đạo quả", "tuệ minh sát", "nibbana", "four noble truths", "နိဗ္ဗာန်"],
  },
  "gioi-thi": {
    group: "teaching",
    label: { vi: "Giữ giới, bố thí, lễ Phật", en: "Precepts, giving, homage", my: "သီလ၊ ဒါန၊ ဘုရားရှိခိုး" },
    about: { vi: "Phước báu và nghi lễ", en: "Merit and ceremony", my: "ကုသိုလ်" },
    aliases: ["giới", "thọ giới", "bát quan trai", "bố thí", "hồi hướng", "sám hối", "lễ phật", "tâm từ", "precepts", "dana", "သီလ", "ဒါန"],
  },
};

export const LISTENING_TOPICS: ListeningTopic[] = LISTENING_TOPIC_IDS.map(
  (id) => ({ id, ...TOPICS[id] })
);

export const TOPIC_GROUPS: Array<{
  id: TopicGroupId;
  label: Required<LocalizedText>;
}> = [
  { id: "sitting", label: { vi: "Khi ngồi thiền", en: "While sitting", my: "တရားထိုင်စဉ်" } },
  { id: "life", label: { vi: "Trong đời sống", en: "In daily life", my: "နေ့စဉ်ဘဝတွင်" } },
  { id: "teaching", label: { vi: "Hiểu giáo pháp", en: "Understanding the teaching", my: "တရားသဘော နားလည်ရန်" } },
];
