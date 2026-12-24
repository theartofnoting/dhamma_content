import type { BurmeseErrorType } from "./burmeseProofread";
import {
  formatDiscourseNumberLabel,
  isDatedTeacherNumber,
  slugifyUrlPart,
  type DiscourseRecord,
} from "./catalog";

export const MYAYZIN_REPO_OWNER = "theartofnoting";
export const MYAYZIN_REPO_NAME = "dhamma_content";
export const MYAYZIN_BRANCH = "myayzin-burmese-drafts";
export const BURMESE_EDITING_BASE_PATH = "/burmese_editing";

export type SuggestionStatus = "pending" | "accepted" | "rejected";

export type EditingErrorCategory = BurmeseErrorType | "asr_repetition";

export interface BurmeseEditingRoute {
  lineage: string | null;
  sayadaw: string | null;
  discourse: string | null;
}

export interface DraftSegment {
  id: string;
  index: number;
  /** e.g. "P001" for MyayZin drafts, null for standard [MM:SS] talks */
  paragraphTag: string | null;
  /** e.g. "Speaker 1", "Speaker 2", "uncertain", or null */
  speakerTag: string | null;
  /** e.g. "01:23" for main archive talks, null for undated MyayZin drafts */
  timestamp: string | null;
  seconds: number | null;
  originalText: string;
  text: string;
}

export interface TextSuggestion {
  id: string;
  segmentIndex: number;
  anchorTag: string;
  wrongText: string;
  rightText: string;
  comment: string;
  errorType: EditingErrorCategory;
  author: string;
  status: SuggestionStatus;
  createdAt: string;
  promoteToRule?: boolean;
  source?: "yogi" | "auto_repeat" | "auto_rule";
}

export type InlineTextRun =
  | { kind: "plain"; text: string }
  | { kind: "suggestion"; text: string; suggestion: TextSuggestion };

export interface AutoFixCandidate {
  id: string;
  sourceSuggestionId: string;
  wrongText: string;
  rightText: string;
  errorType: EditingErrorCategory;
  segmentIndex: number;
  anchorTag: string;
  contextSnippet: string;
}

export interface MyayZinDraftFile {
  filename: string;
  lineage: string;
  sayadaw: string;
  displayTitle: string;
  dateLabel: string;
  sizeBytes: number;
  repoPath: string;
  rawUrl: string;
  githubUrl: string;
  audioUrl: string;
}

export interface EditingSayadawGroup {
  slug: string;
  label: string;
  lineage: string;
  files: MyayZinDraftFile[];
}

export interface EditingLineageSummary {
  slug: string;
  label: string;
  source: "github_draft_branch" | "archive_catalog";
  branchNote?: string;
  description: string;
  sayadaws: EditingSayadawGroup[];
  totalFiles: number;
}

export interface EditingDiscourseItem {
  slug: string;
  label: string;
  burmeseTitle: string | null;
  numberBadge: string;
  hasBurmeseText: boolean;
  hasBurmeseAudio: boolean;
  record: DiscourseRecord;
}

export interface EditingSayadawNode {
  slug: string;
  label: string;
  lineageSlug: string;
  lineageLabel: string;
  discourses: EditingDiscourseItem[];
  editableCount: number;
}

export interface EditingLineageNode {
  slug: string;
  label: string;
  description: string;
  descriptions?: { vi?: string; en?: string; my?: string };
  sayadaws: EditingSayadawNode[];
  editableCount: number;
  totalCount: number;
}

export interface ResolvedEditingSelection {
  lineage: EditingLineageNode | null;
  sayadaw: EditingSayadawNode | null;
  discourse: EditingDiscourseItem | null;
}

function buildMyayZinFile(
  sayadaw: string,
  filename: string,
  sizeBytes: number,
  displayTitle: string,
  dateLabel: string,
  audioUrl: string
): MyayZinDraftFile {
  const repoPath = `public/assets/discourses/text/MyayZin/${sayadaw}/${filename}`;
  return {
    filename,
    lineage: "MyayZin",
    sayadaw,
    displayTitle,
    dateLabel,
    sizeBytes,
    repoPath,
    rawUrl: `https://raw.githubusercontent.com/${MYAYZIN_REPO_OWNER}/${MYAYZIN_REPO_NAME}/${MYAYZIN_BRANCH}/${repoPath}`,
    githubUrl: `https://github.com/${MYAYZIN_REPO_OWNER}/${MYAYZIN_REPO_NAME}/blob/${MYAYZIN_BRANCH}/${repoPath}`,
    audioUrl,
  };
}

export const MYAYZIN_DRAFT_FILES: readonly MyayZinDraftFile[] = [
  buildMyayZinFile(
    "Sayadaw_Kelasa",
    "02_08_26_Sayadaw_Kelasa_burm.txt",
    40622,
    "02/08/26 — Sayadaw Kelasa (Ovāda & ထိခြင်းငါးပါး)",
    "02.08.2026",
    "https://archive.org/download/theartofnoting-myay-zin/2026-08-02_Sayadaw_Kelasa_Dhamma_Talk.m4a"
  ),
  buildMyayZinFile(
    "Sayadaw_Kelasa",
    "03_08_26_Sayadaw_Kelasa_burm.txt",
    72386,
    "03/08/26 — Sayadaw Kelasa",
    "03.08.2026",
    "https://archive.org/download/theartofnoting-myay-zin/2026-08-03_Sayadaw_Kelasa_Dhamma_Talk.m4a"
  ),
  buildMyayZinFile(
    "Sayadaw_Kelasa",
    "11_08_26_Sayadaw_Kelasa_burm.txt",
    63650,
    "11/08/26 — Sayadaw Kelasa",
    "11.08.2026",
    "https://archive.org/download/theartofnoting-myay-zin/11-08-2026%20Sayadaw%20Kelasa.m4a"
  ),
  buildMyayZinFile(
    "Sayadaw_Kelasa",
    "17_08_26_Sayadaw_Kelasa_01_burm.txt",
    13981,
    "17/08/26 — Sayadaw Kelasa (Phần 1)",
    "17.08.2026",
    "https://archive.org/download/theartofnoting-myay-zin/17-08-2026%20Sayadaw%20Kelasa%2001.m4a"
  ),
  buildMyayZinFile(
    "Sayadaw_Kelasa",
    "17_08_26_Sayadaw_Kelasa_02_burm.txt",
    3664,
    "17/08/26 — Sayadaw Kelasa (Phần 2)",
    "17.08.2026",
    "https://archive.org/download/theartofnoting-myay-zin/17-08-2026%20Sayadaw%20Kelasa%2002.m4a"
  ),
  buildMyayZinFile(
    "Sayadaw_Kelasa",
    "17_08_26_Sayadaw_Kelasa_03_burm.txt",
    41755,
    "17/08/26 — Sayadaw Kelasa (Phần 3)",
    "17.08.2026",
    "https://archive.org/download/theartofnoting-myay-zin/17-08-2026%20Sayadaw%20Kelasa%2003.m4a"
  ),
  buildMyayZinFile(
    "Sayadaw_Kelasa",
    "18_08_26_Sayadaw_Kelasa_burm.txt",
    9290,
    "18/08/26 — Sayadaw Kelasa",
    "18.08.2026",
    "https://archive.org/download/theartofnoting-myay-zin/18-08-2026%20Sayadaw%20Kelasa.m4a"
  ),
  buildMyayZinFile(
    "Sayadaw_Kelasa",
    "21_08_26_Sayadaw_Kelasa_burm.txt",
    81245,
    "21/08/26 — Sayadaw Kelasa",
    "21.08.2026",
    "https://archive.org/download/theartofnoting-myay-zin/21-08-2026%20Sayadaw%20Kelasa.m4a"
  ),
  buildMyayZinFile(
    "Sayadaw_U_Panna_Dipa",
    "07_08_26_Sayadaw_U_Panna_Dipa_burm.txt",
    111564,
    "07/08/26 — Sayadaw U Panna Dipa",
    "07.08.2026",
    "https://archive.org/download/theartofnoting-myay-zin/07-08-2026%20Sayadaw%20U%20Panna%20Dipa.m4a"
  ),
  buildMyayZinFile(
    "Sayadaw_U_Panna_Dipa",
    "08_08_26_Sayadaw_U_Panna_Dipa_burm.txt",
    103733,
    "08/08/26 — Sayadaw U Panna Dipa",
    "08.08.2026",
    "https://archive.org/download/theartofnoting-myay-zin/08-08-2026%20Sayadaw%20U%20Panna%20Dipa.m4a"
  ),
  buildMyayZinFile(
    "Sayadaw_U_Panna_Dipa",
    "09_08_26_Sayadaw_U_Panna_Dipa_burm.txt",
    91551,
    "09/08/26 — Sayadaw U Panna Dipa",
    "09.08.2026",
    "https://archive.org/download/theartofnoting-myay-zin/2026-08-09_Sayadaw_U_Panna_Dipa_Dhamma_Talk.m4a"
  ),
  buildMyayZinFile(
    "Sayadaw_U_Panna_Dipa",
    "10_08_26_Sayadaw_U_Panna_Dipa_burm.txt",
    110185,
    "10/08/26 — Sayadaw U Panna Dipa",
    "10.08.2026",
    "https://archive.org/download/theartofnoting-myay-zin/10-08-2026%20Sayadaw%20U%20Panna%20Dipa.m4a"
  ),
  buildMyayZinFile(
    "Sayadaw_U_Panna_Dipa",
    "12_08_26_Sayadaw_U_Panna_Dipa_burm.txt",
    63797,
    "12/08/26 — Sayadaw U Panna Dipa",
    "12.08.2026",
    "https://archive.org/download/theartofnoting-myay-zin/12-08-2026%20Sayadaw%20U%20Panna%20Dipa.m4a"
  ),
  buildMyayZinFile(
    "Sayadaw_U_Panna_Dipa",
    "20_08_26_Sayadaw_U_Panna_Dipa_burm.txt",
    108055,
    "20/08/26 — Sayadaw U Panna Dipa",
    "20.08.2026",
    "https://archive.org/download/theartofnoting-myay-zin/20-08-2026%20Sayadaw%20U%20Panna%20Dipa.m4a"
  ),
  buildMyayZinFile(
    "Others",
    "13_08_26_Others_burm.txt",
    4198,
    "13/08/26 — Others",
    "13.08.2026",
    "https://archive.org/download/theartofnoting-myay-zin/13-08-2026%20Others.m4a"
  ),
];

export const MYAYZIN_DEFAULT_DEMO_FILENAME = "02_08_26_Sayadaw_Kelasa_burm.txt";

/**
 * Authentic excerpt from `myayzin-burmese-drafts/public/assets/discourses/text/MyayZin/Sayadaw_Kelasa/02_08_26_Sayadaw_Kelasa_burm.txt`
 * used for instant first paint and offline demo verification.
 */
export const DEMO_KELASA_EXCERPT_RAW = [
  "[P001] [Speaker 1 / Speaker 2 - mixed] တစ်မျိုး မင်္ဂ လက်မိုးအထက် လက်မိုးအထက် ထိုအထက်၌ ထိုအထက်၌ သင်လျက်ဦးခေါင်း သင်ရက်ဦးခေါင်း အားထုံဆောင်း၍ အားထုံဆောင်း၍ ကောင်းကောင်းရိုသေ ကောင်းကောင်းရိုသေ ရှိခိုးပေကား ရှိခိုးပေက လေးသွယ်ပါယ်ရွာ လေးသွယ်ပါယ်ရွာ လွတ်ကင်းရာသည် နှုတ်ကင်းရာသည် ငါးဖြာအကျိုး ငါးဖြာအကျိုး ရှိခိုးကျိုးတည်း ရှိခိုးကျိုးတည်း။",
  "[P002] [Speaker 1] အဲ့ဒီလို ထိခြင်းငါးပါးနဲ့ ရှိခိုးရင်တဲ့ ငရဲ၊ တိရစ္ဆာန်၊ ပြိတ္တာ၊ အသုရကာယ်တဲ့ အပါယ်လေးဘုံကို မကျရဘူးတဲ့။ ကံကောင်းထောက်မလို့ လူ့ဘဝ ရောက်လာနေလိုက်တဲ့အချိန်မှာ ဆင်းရဲတဲ့ အပါယ်ဘုံ ဘဝရောက်လေအောင် ပြန်မရောက်ရလေအောင် ဝတ်ကျေတန်းကျေ ရှိခိုးရမှာလား၊ ထိခြင်းငါးပါးနဲ့ ရှိခိုးရမှာလား။",
  "[P003] [Speaker 2] ထိခြင်းငါးပါးနဲ့ ရှိခိုးရမှာပါဘုရား။",
  "[P004] [Speaker 1] ငါများ ထိခြင်းငါးပါးနဲ့ မရှိခိုးလို့ အပါယ်ဘုံ ရောက်သွားရင် ငါ့အသားကို သူတစ်ပါးတွေ သတ်ဖြတ် စားသုံးကြမှာပါလားလို့ ကျက်စားမစား ဝက်သာဖြစ်ပင် စဉ်းစား။ ကြက်ဘဝပဲ ရောက်ရောက်၊ ဘဝရောက်ရောက် ဘဝရောက်ရောက် သူတို့တွေ အသက်ရှင်ဖို့အတွက် သူတို့ရဲ့ ဘဝ သေပေးရတယ်။ လူတိုင်းလူတိုင်း ကိုယ့်အသက်ကို အသတ်မခံချင်ဘူး၊ လူတိုင်းလူတိုင်း အသေမခံချင်ဘူး။ အဲ့ဒီတော့ အဲ့ဒီမှာ အဲ့ဒီလို အပါယ်ဆင်းရဲကြီးနဲ့ စာရင် တရားထိုင်တဲ့အခါမှာ ဒီရှိခိုးရတဲ့ ဆင်းရဲလေး၊ တရားထိုင်တဲ့အခါမှာ တွေ့ရမယ့် ဆင်းရဲလေး ပြောပလောက်သလား၊ မပြောပလောက်ဘူးလား။",
  "[P005] [Speaker 2] မပြောပလောက်ပါဘူးဘုရား။",
  "[P006] [Speaker 1 / Speaker 2 - mixed] မပြောပလောက်ဘူး ဖြစ်တယ်။ အဲ့ဒါ လိုက်ဆိုကြည့်။ ကြီးသောဆင်းရဲ ကြီးသောဆင်းရဲ ကြောက်လျှင်လည်း ကြောက်လျှင်လည်း ဆင်းရဲငယ်ကို သည်းခံလေ ဆင်းရဲငယ်ကို သည်းခံလေ ဤသို့ဆင်းရဲ ဤသို့ဆင်းရဲ ပျောက်လျှင်လည်း ကြောက်လျှင်လည်း ဆင်းရဲငယ်ကို သည်းခံလေ ဆင်းရဲငယ် သည်းခံလေ ဤသို့ဆင်းရဲ ဤသို့ဆင်းရဲ ပျောက်လျှင်လည်း ပျောက်လျှင်လည်း ဆင်းရဲငယ်ကို သည်းခံလေ ဆင်းရဲငယ်ကို သည်းခံလေ ထိုနှစ်ပါ။",
  "[P007] [Speaker 1] ဆင်းရဲကြောက်ရင်လည်း ဆင်းရဲကို သည်းခံ၊ ကြီးသောဆင်းရဲ ကြောက်ရင်လည်း ဆင်းရဲငယ်ကို သည်းခံ။ ရပြီ။ ချမ်းသာတောင့်တ ချမ်းသာငယ်ကို စွန့်လွှတ်လေတဲ့။ နိဗ္ဗာန်ဆိုတဲ့ ချမ်းသာကြီးကို လိုချင်ရင် ကိုယ့်အိမ်မှာ နေတဲ့အခါမှာ စားချင်သလိုစား၊ သောက်ချင်သလိုသောက်၊ ကြည့်ချင်သလိုကြည့်၊ ဝတ်ချင်သလိုဝတ်လို့ရတဲ့ အဲ့ဒီ ချမ်းသာအငယ်စားလေးတွေကို စွန့်လွှတ်နိုင်မှ နိဗ္ဗာန်ဆိုတဲ့ ကြီးသောချမ်းသာကြီးကို ရမှာဖြစ်တယ်။ အဲ့ဒါ လိုက်ဆိုကြည့်မယ်။ ကြီးသောချမ်းသာ။",
  "[P008] [uncertain] ကြီးသောချမ်းသာ ကောင်းလျှာ တောင်းသားရှာ ချမ်းသာငယ်ကို စွန့်လွှတ်လေ ချမ်းသာကို စွန့်လွှတ်လေ ဤသို့ချမ်းသာ ဤသို့ချမ်းသာ တောင့်တ ချမ်းသာကို စွန့်လွှတ်လေ ချမ်းသာ စွန့်လွှတ်လေ ချမ်းသာငယ်ကို လေ ချမ်းသာငယ် စွန့်လွှတ်လေ သုံးနှစ် ကြီးသောချမ်းသာ တောင့်တရှာ ချမ်းသာကို စွန့်လွှတ်လေ ကြီးသောချမ်းသာ တောင့်တလျှင် ချမ်းသာကို စွန့်လွှတ်လေ။",
  "[P009] [Speaker 1] ရပြီ။ အဲ့ဒီအခါ ဒီ ထိခြင်းငါးပါးနှင့် အကုန်လုံး ရှိခိုးမယ်။ ဘုရားကို ဝတ်ပြုကြမယ်၊ ဝတ်ပြုကြမယ် အကုန်လုံး။ ခုနကပြောတဲ့ ထိခြင်းငါးပါးနဲ့ ရှိခိုးမယ်။ ဘုရားရှိခိုးဝါကျ အတူတူပဲ။ သုံးကြိမ်ဝါကျ ဒီဘုရားကို ဝတ်ပြုရှိခိုးတာနဲ့ ဝါကျတာနဲ့ အတူတူပဲ။",
  "[P010] [Speaker 1] ဆရာသတိတရားမကောင်းတော်မြေ သီချင်းဆရာတော်ဘုရားကြီးက ခနဆရာတော်ဘုရားထံမှာ တရားအားထုတ်တယ်။ တရားအားထုတ်တော့ ခံဆရာတော်ဘုရားကြီးက အနှောင့်တောင်လည်း ရှိခိုးလိုက်၊ အနောက်တောင်တောင်လည်း ရှိခိုးလိုက်၊ အနောက်တောင်ရွတ်ခိုးလိုက် နေ့စဉ် ရှိခိုးတယ်။ ထိခြင်းငါးပါးနဲ့ ရှိခိုးတယ်။ ရှိခိုးတဲ့အခါမှာလည်းပဲ နမော တဿ သုံးကြိမ် ရွတ်ဆိုပြီးတော့ ရှိခိုးတယ်။",
].join("\n\n");

export function createDemoKelasaSuggestions(): TextSuggestion[] {
  return [
    {
      id: "demo-sug-1",
      segmentIndex: 0,
      anchorTag: "P001",
      wrongText: "နှုတ်ကင်းရာသည်",
      rightText: "လွတ်ကင်းရာသည်",
      comment:
        "Nghe lại âm đầu bị ASR nhận nhầm từ လွတ်ကင်းရာသည် thành နှုတ်ကင်းရာသည် (câu kệ đọc lặp lại ngay trước đó).",
      errorType: "homophone",
      author: "Yogi Demo",
      status: "pending",
      createdAt: "2026-12-23T08:15:00.000Z",
      promoteToRule: true,
      source: "yogi",
    },
    {
      id: "demo-sug-2",
      segmentIndex: 0,
      anchorTag: "P001",
      wrongText: "လက်မိုးအထက် လက်မိုးအထက်",
      rightText: "လက်မိုးအထက်",
      comment:
        "Đoạn tụng lặp câu nên ASR gộp đôi — cần giữ một lần sạch hơn.",
      errorType: "asr_repetition",
      author: "Yogi Demo",
      status: "pending",
      createdAt: "2026-12-23T08:18:00.000Z",
      promoteToRule: true,
      source: "yogi",
    },
    {
      id: "demo-sug-3",
      segmentIndex: 3,
      anchorTag: "P004",
      wrongText: "ဘဝရောက်ရောက် ဘဝရောက်ရောက်",
      rightText: "ဘဝရောက်ရောက်",
      comment: "Cụm từ lặp đôi liên tiếp do ASR.",
      errorType: "asr_repetition",
      author: "Sayadaw Reviewer",
      status: "accepted",
      createdAt: "2026-12-23T08:05:00.000Z",
      promoteToRule: true,
      source: "yogi",
    },
  ];
}

export function formatSayadawFolderLabel(folder: string): string {
  return folder.replace(/_/g, " ").trim() || folder;
}

export function buildMyayZinLineageSummary(): EditingLineageSummary {
  const bySayadaw = new Map<string, MyayZinDraftFile[]>();
  for (const file of MYAYZIN_DRAFT_FILES) {
    const existing = bySayadaw.get(file.sayadaw) ?? [];
    existing.push(file);
    bySayadaw.set(file.sayadaw, existing);
  }
  const sayadaws: EditingSayadawGroup[] = Array.from(bySayadaw.entries()).map(
    ([slug, files]) => ({
      slug,
      label: formatSayadawFolderLabel(slug),
      lineage: "MyayZin",
      files,
    })
  );
  return {
    slug: "MyayZin",
    label: "MyayZin",
    source: "github_draft_branch",
    branchNote: MYAYZIN_BRANCH,
    description:
      "15 bản nháp tiếng Miến từ nhánh myayzin-burmese-drafts để thiền sinh nghe đối chiếu và góp ý chỉnh sửa kiểu Word Suggestion.",
    sayadaws,
    totalFiles: MYAYZIN_DRAFT_FILES.length,
  };
}

/**
 * Parses `/burmese_editing[/lineage[/sayadaw[/discourse]]]` paths cleanly.
 */
export function parseBurmeseEditingRoute(
  rawRelPath: string
): BurmeseEditingRoute | null {
  const clean = rawRelPath.replace(/^\/+|\/+$/g, "");
  if (clean === "burmese_editing") {
    return { lineage: null, sayadaw: null, discourse: null };
  }
  if (!clean.startsWith("burmese_editing/")) {
    return null;
  }
  const parts = clean
    .slice("burmese_editing/".length)
    .split("/")
    .filter(Boolean)
    .map((p) => {
      try {
        return decodeURIComponent(p);
      } catch {
        return p;
      }
    });
  return {
    lineage: parts[0] ?? null,
    sayadaw: parts[1] ?? null,
    discourse: parts[2] ?? null,
  };
}

export function buildBurmeseEditingPath(route: Partial<BurmeseEditingRoute>): string {
  const parts: string[] = [BURMESE_EDITING_BASE_PATH];
  if (route.lineage) {
    parts.push(encodeURIComponent(route.lineage));
    if (route.sayadaw) {
      parts.push(encodeURIComponent(route.sayadaw));
      if (route.discourse) {
        parts.push(encodeURIComponent(route.discourse));
      }
    }
  }
  return parts.join("/");
}

/**
 * Builds the 3-level editing hierarchy (Lineage -> Sayadaw -> Discourse)
 * directly from the live `archive.json` + catalog discourses so UI names and URLs
 * always stay 100% in sync with `archive.json`.
 */
export function buildEditingHierarchy(
  allDiscourses: DiscourseRecord[],
  orderedLineages: Array<{
    id?: string;
    name: string;
    description?: { vi?: string; en?: string; my?: string };
  }> = [],
  orderedSayadaws: Array<{ id?: string; name: string }> = []
): EditingLineageNode[] {
  const lineageTotals = new Map<string, number>();
  const editableByLineage = new Map<string, Map<string, DiscourseRecord[]>>();

  const lineageOrder = new Map<string, number>();
  const lineageDesc = new Map<string, string>();
  const lineageDescs = new Map<string, { vi?: string; en?: string; my?: string }>();
  const canonicalLineageByNorm = new Map<string, string>();
  const normLineageKey = (name: string) =>
    name
      .trim()
      .toLowerCase()
      .replace(/\s+tradition$/i, "")
      .replace(/\s+/g, " ");

  orderedLineages.forEach((l, idx) => {
    const trimmed = l.name.trim();
    const key = trimmed.toLowerCase();
    lineageOrder.set(key, idx);
    canonicalLineageByNorm.set(key, trimmed);
    canonicalLineageByNorm.set(normLineageKey(trimmed), trimmed);
    const desc = l.description?.vi?.trim() || l.description?.en?.trim() || "";
    if (desc) lineageDesc.set(key, desc);
    if (l.description) lineageDescs.set(key, l.description);
  });

  const sayadawOrder = new Map<string, number>();
  const canonicalSayadawByNorm = new Map<string, string>();
  const normSayadawKey = (name: string) =>
    name
      .trim()
      .toLowerCase()
      .replace(/^(ven\.?|sayadaw|u)\s+/i, "")
      .replace(/\s+/g, " ");

  orderedSayadaws.forEach((s, idx) => {
    const trimmed = s.name.trim();
    const key = trimmed.toLowerCase();
    sayadawOrder.set(key, idx);
    canonicalSayadawByNorm.set(key, trimmed);
    const stripped = normSayadawKey(trimmed);
    if (stripped && !canonicalSayadawByNorm.has(stripped)) {
      canonicalSayadawByNorm.set(stripped, trimmed);
    }
  });

  for (const d of allDiscourses) {
    const rawLin = (d.lineage || "General").trim();
    const linLabel =
      canonicalLineageByNorm.get(rawLin.toLowerCase()) ??
      canonicalLineageByNorm.get(normLineageKey(rawLin)) ??
      rawLin;
    lineageTotals.set(linLabel, (lineageTotals.get(linLabel) ?? 0) + 1);
    if (!d.textFiles.burm) continue;
    const rawSay = (d.sayadaw || "Unknown").trim();
    const sayLabel =
      canonicalSayadawByNorm.get(rawSay.toLowerCase()) ??
      canonicalSayadawByNorm.get(normSayadawKey(rawSay)) ??
      rawSay;
    const sayMap = editableByLineage.get(linLabel) ?? new Map<string, DiscourseRecord[]>();
    const list = sayMap.get(sayLabel) ?? [];
    list.push(d);
    sayMap.set(sayLabel, list);
    editableByLineage.set(linLabel, sayMap);
  }

  const nodes: EditingLineageNode[] = [];
  for (const [linLabel, sayMap] of editableByLineage.entries()) {
    const linSlug = slugifyUrlPart(linLabel) || linLabel.toLowerCase();
    const sayadawNodes: EditingSayadawNode[] = [];

    for (const [sayLabel, records] of sayMap.entries()) {
      const saySlug = slugifyUrlPart(sayLabel) || sayLabel.toLowerCase();
      const sortedRecords = [...records].sort((a, b) =>
        (a.number || a.baseFilename).localeCompare(b.number || b.baseFilename, undefined, {
          numeric: true,
        })
      );
      const items: EditingDiscourseItem[] = sortedRecords.map((record) => {
        const slug =
          slugifyUrlPart(record.number || record.baseFilename || record.slugTitle) ||
          record.baseFilename;
        const primaryTitle =
          record.customTitle?.vi?.trim() ||
          record.customTitle?.en?.trim() ||
          record.customTitle?.my?.trim() ||
          (record.number && !isDatedTeacherNumber(record.number)
            ? `${record.number}. ${record.slugTitle}`
            : record.slugTitle);
        return {
          slug,
          label: primaryTitle,
          burmeseTitle: record.customTitle?.my?.trim() || null,
          numberBadge: formatDiscourseNumberLabel(record.number),
          hasBurmeseText: Boolean(record.textFiles.burm),
          hasBurmeseAudio: Boolean(record.audioFiles.burm),
          record,
        };
      });

      sayadawNodes.push({
        slug: saySlug,
        label: sayLabel,
        lineageSlug: linSlug,
        lineageLabel: linLabel,
        discourses: items,
        editableCount: items.length,
      });
    }

    sayadawNodes.sort((a, b) => {
      const oa = sayadawOrder.get(a.label.toLowerCase()) ?? 999;
      const ob = sayadawOrder.get(b.label.toLowerCase()) ?? 999;
      if (oa !== ob) return oa - ob;
      return a.label.localeCompare(b.label);
    });

    const editableCount = sayadawNodes.reduce((sum, s) => sum + s.editableCount, 0);
    nodes.push({
      slug: linSlug,
      label: linLabel,
      description:
        lineageDesc.get(linLabel.toLowerCase()) ||
        `Các bài pháp thoại tiếng Miến thuộc ${linLabel} sẵn sàng đối chiếu pháp âm và hiệu đính.`,
      descriptions: lineageDescs.get(linLabel.toLowerCase()),
      sayadaws: sayadawNodes,
      editableCount,
      totalCount: lineageTotals.get(linLabel) ?? editableCount,
    });
  }

  nodes.sort((a, b) => {
    // Keep Myay Zin Tradition easy to find at top if present, otherwise follow archive.json order
    const aIsMyayZin = a.slug === "myay-zin-tradition" ? 0 : 1;
    const bIsMyayZin = b.slug === "myay-zin-tradition" ? 0 : 1;
    if (aIsMyayZin !== bIsMyayZin) return aIsMyayZin - bIsMyayZin;
    const oa = lineageOrder.get(a.label.toLowerCase()) ?? 999;
    const ob = lineageOrder.get(b.label.toLowerCase()) ?? 999;
    if (oa !== ob) return oa - ob;
    return a.label.localeCompare(b.label);
  });

  return nodes;
}

const LEGACY_LINEAGE_ALIASES: Record<string, string> = {
  myayzin: "myay-zin-tradition",
};

const LEGACY_SAYADAW_ALIASES: Record<string, string> = {
  sayadaw_kelasa: "u-kelasa",
  "sayadaw-kelasa": "u-kelasa",
  sayadaw_u_panna_dipa: "pannadipa",
  "sayadaw-u-panna-dipa": "pannadipa",
};

/**
 * Resolves `/burmese_editing/<lineage>/<sayadaw>/<discourse>` against the live
 * archive.json hierarchy, accepting canonical slugs, display names, and legacy folder aliases.
 */
export function resolveEditingHierarchyRoute(
  hierarchy: EditingLineageNode[],
  route: BurmeseEditingRoute
): ResolvedEditingSelection {
  if (!route.lineage) {
    return { lineage: null, sayadaw: null, discourse: null };
  }

  const rawLin = route.lineage.trim().toLowerCase();
  const normLinSlug = LEGACY_LINEAGE_ALIASES[rawLin] ?? slugifyUrlPart(rawLin);
  const lineage =
    hierarchy.find(
      (l) =>
        l.slug.toLowerCase() === rawLin ||
        l.slug.toLowerCase() === normLinSlug ||
        l.label.toLowerCase() === rawLin
    ) ?? null;

  if (!lineage || !route.sayadaw) {
    return { lineage, sayadaw: null, discourse: null };
  }

  const rawSay = route.sayadaw.trim().toLowerCase();
  const normSaySlug = LEGACY_SAYADAW_ALIASES[rawSay] ?? slugifyUrlPart(rawSay);
  const sayadaw =
    lineage.sayadaws.find(
      (s) =>
        s.slug.toLowerCase() === rawSay ||
        s.slug.toLowerCase() === normSaySlug ||
        s.label.toLowerCase() === rawSay
    ) ?? null;

  if (!sayadaw || !route.discourse) {
    return { lineage, sayadaw, discourse: null };
  }

  const rawDisc = route.discourse.trim().toLowerCase();
  const normDiscSlug = slugifyUrlPart(rawDisc);
  const discourse =
    sayadaw.discourses.find((item) => {
      const burmFilename = item.record.textFiles.burm?.filename?.toLowerCase() ?? "";
      return (
        item.slug.toLowerCase() === rawDisc ||
        item.slug.toLowerCase() === normDiscSlug ||
        item.record.number.toLowerCase() === rawDisc ||
        item.record.baseFilename.toLowerCase() === rawDisc ||
        burmFilename === rawDisc ||
        item.label.toLowerCase() === rawDisc
      );
    }) ?? null;

  return { lineage, sayadaw, discourse };
}

function parseTimestampSeconds(ts: string): number | null {
  const m = ts.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
  if (!m) return null;
  if (m[3] !== undefined) {
    return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
  }
  return Number(m[1]) * 60 + Number(m[2]);
}

/**
 * Parses BOTH MyayZin draft format (`[P001] [Speaker 1] ...`) and standard
 * timestamped archive format (`[01:23] ...`) into editable segments.
 */
export function parseBurmeseDraftSegments(rawText: string): DraftSegment[] {
  const normalized = rawText.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n");
  const lines = normalized.split("\n");
  const segments: DraftSegment[] = [];

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed || /^<!--.*-->$/.test(trimmed)) continue;

    // 1. MyayZin draft format: [P001] [Speaker 1] body...
    const draftMatch = trimmed.match(/^\[(P\d+)\]\s*(?:\[([^\]]+)\]\s*)?(.*)$/);
    if (draftMatch) {
      const text = draftMatch[3].trim();
      if (!text) continue;
      const idx = segments.length;
      segments.push({
        id: `draft-${draftMatch[1]}-${idx}`,
        index: idx,
        paragraphTag: draftMatch[1],
        speakerTag: draftMatch[2]?.trim() ?? null,
        timestamp: null,
        seconds: null,
        originalText: text,
        text,
      });
      continue;
    }

    // 2. Standard archive format: [MM:SS] or [HH:MM:SS] body...
    const tsMatch = trimmed.match(/^\[(\d{1,2}:\d{2}(?::\d{2})?)\]\s*(.*)$/);
    if (tsMatch) {
      const text = tsMatch[2].trim();
      if (!text) continue;
      const idx = segments.length;
      segments.push({
        id: `ts-${tsMatch[1]}-${idx}`,
        index: idx,
        paragraphTag: null,
        speakerTag: null,
        timestamp: tsMatch[1],
        seconds: parseTimestampSeconds(tsMatch[1]),
        originalText: text,
        text,
      });
      continue;
    }

    // 3. Fallback plain paragraph
    const idx = segments.length;
    segments.push({
      id: `para-${idx}`,
      index: idx,
      paragraphTag: `P${String(idx + 1).padStart(3, "0")}`,
      speakerTag: null,
      timestamp: null,
      seconds: null,
      originalText: trimmed,
      text: trimmed,
    });
  }

  return segments;
}

export function getSegmentAnchorTag(seg: DraftSegment): string {
  if (seg.paragraphTag) return seg.paragraphTag;
  if (seg.timestamp) return seg.timestamp;
  return `P${String(seg.index + 1).padStart(3, "0")}`;
}

export function serializeBurmeseDraftSegments(segments: readonly DraftSegment[]): string {
  const lines: string[] = [];
  for (const seg of segments) {
    const body = seg.text.trim();
    if (!body) continue;
    if (seg.paragraphTag) {
      const speaker = seg.speakerTag ? ` [${seg.speakerTag}]` : "";
      lines.push(`[${seg.paragraphTag}]${speaker} ${body}`);
    } else if (seg.timestamp) {
      lines.push(`[${seg.timestamp}] ${body}`);
    } else {
      lines.push(body);
    }
  }
  return `${lines.join("\n\n")}\n`;
}

/**
 * Splits a segment's current text into ordered non-overlapping plain vs Track-Changes
 * suggestion runs so pending suggestions render inline like MS Word Suggesting mode.
 */
export function splitSegmentIntoRuns(
  text: string,
  suggestions: readonly TextSuggestion[]
): InlineTextRun[] {
  const pending = suggestions.filter(
    (s) =>
      s.status === "pending" &&
      s.wrongText.trim().length > 0 &&
      text.includes(s.wrongText)
  );
  if (pending.length === 0) {
    return [{ kind: "plain", text }];
  }

  interface MatchSpan {
    start: number;
    end: number;
    suggestion: TextSuggestion;
  }

  const spans: MatchSpan[] = [];
  for (const s of pending) {
    let searchFrom = 0;
    while (searchFrom < text.length) {
      const idx = text.indexOf(s.wrongText, searchFrom);
      if (idx < 0) break;
      const end = idx + s.wrongText.length;
      const overlaps = spans.some((sp) => idx < sp.end && end > sp.start);
      if (!overlaps) {
        spans.push({ start: idx, end, suggestion: s });
        break;
      }
      searchFrom = idx + 1;
    }
  }

  if (spans.length === 0) {
    return [{ kind: "plain", text }];
  }

  spans.sort((a, b) => a.start - b.start);
  const runs: InlineTextRun[] = [];
  let cursor = 0;
  for (const span of spans) {
    if (span.start > cursor) {
      runs.push({ kind: "plain", text: text.slice(cursor, span.start) });
    }
    runs.push({
      kind: "suggestion",
      text: text.slice(span.start, span.end),
      suggestion: span.suggestion,
    });
    cursor = span.end;
  }
  if (cursor < text.length) {
    runs.push({ kind: "plain", text: text.slice(cursor) });
  }
  return runs;
}

export function applySuggestionToText(
  segmentText: string,
  wrongText: string,
  rightText: string
): string {
  if (!wrongText || wrongText === rightText) return segmentText;
  const idx = segmentText.indexOf(wrongText);
  if (idx < 0) return segmentText;
  return (
    segmentText.slice(0, idx) + rightText + segmentText.slice(idx + wrongText.length)
  );
}

function buildShortSnippet(text: string, needle: string, radius = 32): string {
  const idx = text.indexOf(needle);
  if (idx < 0) return text.slice(0, 96);
  const start = Math.max(0, idx - radius);
  const end = Math.min(text.length, idx + needle.length + radius);
  return `${start > 0 ? "…" : ""}${text.slice(start, end).trim()}${end < text.length ? "…" : ""}`;
}

/**
 * Detects adjacent duplicated Burmese phrases caused by ASR call-and-response echoing
 * (e.g. `လက်မိုးအထက် လက်မိုးအထက်`, `ဤသို့ဆင်းရဲ ဤသို့ဆင်းရဲ`).
 */
export function detectRepeatedPhraseSuggestions(
  segments: readonly DraftSegment[],
  existingSuggestions: readonly TextSuggestion[] = [],
  maxItems = 18
): Array<{
  id: string;
  segmentIndex: number;
  anchorTag: string;
  wrongText: string;
  rightText: string;
  contextSnippet: string;
}> {
  const seenKey = new Set(
    existingSuggestions.map((s) => `${s.segmentIndex}::${s.wrongText}`)
  );
  const results: Array<{
    id: string;
    segmentIndex: number;
    anchorTag: string;
    wrongText: string;
    rightText: string;
    contextSnippet: string;
  }> = [];

  // Match an identical non-whitespace token (6+ chars, Burmese/Latin) repeated immediately
  const repeatRe = /([^\s၊။,.;:!?()]{6,})\s+\1(?=[\s၊။,.;:!?()]|$)/g;

  for (const seg of segments) {
    repeatRe.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = repeatRe.exec(seg.text)) !== null) {
      const fullWrong = m[0];
      const single = m[1];
      const key = `${seg.index}::${fullWrong}`;
      if (seenKey.has(key)) continue;
      seenKey.add(key);

      results.push({
        id: `repeat-${seg.index}-${m.index}`,
        segmentIndex: seg.index,
        anchorTag: getSegmentAnchorTag(seg),
        wrongText: fullWrong,
        rightText: single,
        contextSnippet: buildShortSnippet(seg.text, fullWrong),
      });

      if (results.length >= maxItems) return results;
    }
  }

  return results;
}

/**
 * Mines reusable exact-match rules from Accepted (or rule-promoted) suggestions
 * and finds every remaining unpatched match across all segments in the document.
 */
export function findAutoFixCandidates(
  segments: readonly DraftSegment[],
  suggestions: readonly TextSuggestion[]
): AutoFixCandidate[] {
  const rules = new Map<string, TextSuggestion>();
  for (const s of suggestions) {
    if (s.status !== "accepted" && !s.promoteToRule) continue;
    const wrong = s.wrongText.trim();
    const right = s.rightText.trim();
    if (!wrong || wrong === right) continue;
    if (wrong.length < 4) continue; // avoid risky short single-syllable global replacement
    if (!rules.has(wrong)) {
      rules.set(wrong, s);
    }
  }

  const candidates: AutoFixCandidate[] = [];
  for (const [wrong, ruleSug] of rules.entries()) {
    for (const seg of segments) {
      if (!seg.text.includes(wrong)) continue;
      // Skip the exact segment that already has a pending suggestion for this exact phrase
      const hasPendingSame = suggestions.some(
        (s) =>
          s.status === "pending" &&
          s.segmentIndex === seg.index &&
          s.wrongText === wrong
      );
      if (hasPendingSame) continue;

      candidates.push({
        id: `autofix-${ruleSug.id}-${seg.index}`,
        sourceSuggestionId: ruleSug.id,
        wrongText: wrong,
        rightText: ruleSug.rightText.trim(),
        errorType: ruleSug.errorType,
        segmentIndex: seg.index,
        anchorTag: getSegmentAnchorTag(seg),
        contextSnippet: buildShortSnippet(seg.text, wrong),
      });
    }
  }

  return candidates;
}

export function buildCorrectionJsonlLines(
  suggestions: readonly TextSuggestion[],
  meta: {
    lineage: string;
    sayadaw: string;
    filename: string;
    targetFilePath: string;
  }
): string {
  const eligible = suggestions.filter((s) => s.status !== "rejected");
  const dateStr = new Date().toISOString().slice(0, 10);
  const rows = eligible.map((s) => {
    const normalizedType: BurmeseErrorType =
      s.errorType === "asr_repetition" ? "spelling" : s.errorType;
    return JSON.stringify({
      id: s.id,
      date: dateStr,
      collection: "discourses",
      urlSlug: `${meta.lineage}/${meta.sayadaw}/${meta.filename}`,
      itemTitle: `${formatSayadawFolderLabel(meta.sayadaw)} — ${meta.filename}`,
      targetFilePath: meta.targetFilePath,
      kind: "segment",
      timestamp: s.anchorTag,
      before: s.wrongText,
      after: s.rightText,
      phraseChange: {
        misheard: s.wrongText,
        corrected: s.rightText,
      },
      errorType: normalizedType,
      note: s.comment,
      status: s.status === "accepted" ? "live" : "pending",
    });
  });
  return rows.join("\n");
}

export function buildDiffPreviewLines(
  segments: readonly DraftSegment[]
): Array<{ anchorTag: string; before: string; after: string }> {
  return segments
    .filter((s) => s.text.trim() !== s.originalText.trim())
    .map((s) => ({
      anchorTag: getSegmentAnchorTag(s),
      before: s.originalText,
      after: s.text,
    }));
}
