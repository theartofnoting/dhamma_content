import type { BurmeseErrorType } from "../../shared/burmeseProofread";

export type ProofreadUiLocale = "my" | "vi" | "en";

export interface ProofreadCopy {
  pageTitle: string;
  pageSubtitle: string;
  backToLibrary: string;
  loginHeading: string;
  loginBody: string;
  loginButton: string;
  loginChecking: string;
  deniedHeading: string;
  deniedBody: string;
  deniedInactive: string;
  deniedTryAnother: string;
  signedInAs: string;
  signOut: string;
  tabDiscourses: string;
  tabPractice: string;
  searchPlaceholder: string;
  noItems: string;
  loadingText: string;
  titleLabel: string;
  revertSegment: string;
  editedMarker: string;
  showReference: string;
  hideReference: string;
  referenceLabel: string;
  audioHeading: string;
  audioUnavailable: string;
  audioTip: string;
  replay5s: string;
  forward5s: string;
  speedLabel: string;
  playFromHere: string;
  playingNow: string;
  // Highlight-to-fix instant auto-live copy (ADR-009)
  highlightBannerTitle: string;
  highlightBannerBody: string;
  wrongWordLabel: string;
  rightWordLabel: string;
  rightWordPlaceholder: string;
  errorTypeLabel: string;
  errorTypes: Record<BurmeseErrorType, string>;
  optionalNoteLabel: string;
  optionalNotePlaceholder: string;
  applyLiveButton: string;
  applyingLive: string;
  cancelFix: string;
  liveSuccessBanner: string;
  editWholeSegment: string;
  closeWholeSegment: string;
  applySegmentFix: string;
  livePatchesHeading: string;
  livePatchesEmpty: string;
  undoLivePatch: string;
  livePatchUndone: string;
  scopeNotice: string;
}

export const PROOFREAD_COPY: Record<ProofreadUiLocale, ProofreadCopy> = {
  my: {
    pageTitle: "မြန်မာစာသား စစ်ဆေးပြင်ဆင်ရန်",
    pageSubtitle:
      "တရားတော်အသံဖိုင်ကို နားထောင်ရင်း မှားယွင်းနေသော စကားလုံးကို ဆွဲရွေး (Highlight) ၍ စကားလုံးအမှန် ထည့်သွင်းပြီး တိုက်ရိုက်ပြင်ဆင်နိုင်ပါသည်။",
    backToLibrary: "စာကြည့်တိုက်သို့ ပြန်သွားရန်",
    loginHeading: "ခွင့်ပြုထားသော စာတည်းများသာ ဝင်ရောက်နိုင်ပါသည်",
    loginBody:
      "မြန်မာစာသား ပြင်ဆင်ရန်အတွက် စီမံခန့်ခွဲသူမှ ခွင့်ပြုထားပြီးသော Google အကောင့်ဖြင့် ဝင်ရောက်ပါ။",
    loginButton: "ခွင့်ပြုထားသော Google အကောင့်ဖြင့် ဝင်ရောက်ရန်",
    loginChecking: "ဝင်ရောက်ခွင့် စစ်ဆေးနေပါသည်...",
    deniedHeading: "ဤအကောင့်အား ဝင်ရောက်ခွင့် မပြုထားသေးပါ",
    deniedBody:
      "လုံခြုံရေးအရ ခွင့်ပြုထားသော စာတည်းစာရင်းတွင် ပါဝင်သည့် Google အကောင့်များသာ ဝင်ရောက်နိုင်ပါသည်။ စီမံခန့်ခွဲသူထံ ဆက်သွယ်၍ ခွင့်ပြုချက် တောင်းခံပါ။",
    deniedInactive:
      "ဤအကောင့်၏ စာတည်းခွင့်ကို ယာယီပိတ်ထားပါသည်။ စီမံခန့်ခွဲသူထံ ဆက်သွယ်ပါ။",
    deniedTryAnother: "အခြား Google အကောင့်ဖြင့် ဝင်ရောက်ရန်",
    signedInAs: "ဝင်ရောက်ထားသူ",
    signOut: "ထွက်ရန်",
    tabDiscourses: "တရားတော်များ",
    tabPractice: "ရှုမှတ်နည်းလမ်းညွှန်",
    searchPlaceholder: "တရားတော်အမည် ရှာဖွေရန်...",
    noItems: "မြန်မာစာသားဖိုင် ရှိသော တရားတော် မတွေ့ပါ။",
    loadingText: "မြန်မာစာသားနှင့် အသံဖိုင် ဖွင့်နေပါသည်...",
    titleLabel: "မြန်မာခေါင်းစဉ်",
    revertSegment: "မူလအတိုင်းပြန်ထားရန်",
    editedMarker: "တိုက်ရိုက်ပြင်ပြီး",
    showReference: "အင်္ဂလိပ် / ဗီယက်နမ် ကိုးကားကြည့်ရန်",
    hideReference: "ကိုးကားစာသား ပိတ်ရန်",
    referenceLabel: "ကိုးကားစာသား (ဖတ်ရန်သာ)",
    audioHeading: "မြန်မာတရားတော် အသံဖိုင် (တိုက်ဆိုင်နားထောင်ရန်)",
    audioUnavailable: "ဤတရားတော်အတွက် မြန်မာအသံဖိုင် မရှိသေးပါ။",
    audioTip:
      "စာပိုဒ်ဘေးရှိ အချိန် [MM:SS] ကို နှိပ်၍ ထိုနေရာမှ တိုက်ရိုက်နားထောင်နိုင်ပါသည်။",
    replay5s: "-၅ စက္ကန့်",
    forward5s: "+၅ စက္ကန့်",
    speedLabel: "အမြန်နှုန်း",
    playFromHere: "ဤအပိုဒ်မှ နားထောင်ရန်",
    playingNow: "ဖွင့်နေသည်",
    highlightBannerTitle: "စကားလုံးအမှားကို ဆွဲရွေး (Highlight) ၍ ချက်ချင်းပြင်ပါ",
    highlightBannerBody:
      "အောက်ပါ စာပိုဒ်များအတွင်း မှားနေသော မြန်မာစကားလုံးကို ဆွဲရွေးပြီး အမှန်ကိုရိုက်ထည့်ပါ။ တင်လိုက်သည်နှင့် ဝက်ဘ်ဆိုက်ပေါ်တွင် ချက်ချင်း အတည်ဖြစ်သွားပါမည်။",
    wrongWordLabel: "မှားနေသော စကားလုံး",
    rightWordLabel: "မှန်ကန်သော စကားလုံး",
    rightWordPlaceholder: "မှန်ကန်သော မြန်မာစာလုံးပေါင်း ရိုက်ထည့်ပါ...",
    errorTypeLabel: "အမှားအမျိုးအစား",
    errorTypes: {
      spelling: "စာလုံးပေါင်း",
      pali_loanword: "ပါဠိဝေါဟာရ",
      homophone: "အသံတူစကားလုံး",
      punctuation: "ပုဒ်ဖြတ်",
      missing_phrase: "ကျန်ခဲ့သောစကား",
    },
    optionalNoteLabel: "မှတ်ချက် (မဖြစ်မနေ မလိုပါ)",
    optionalNotePlaceholder: "ဥပမာ - ပါဠိစာလုံးပေါင်း ပြင်ဆင်ပြီး",
    applyLiveButton: "တိုက်ရိုက်ပြင်မည် (ချက်ချင်းတင်မည်)",
    applyingLive: "သိမ်းဆည်းနေပါသည်...",
    cancelFix: "ပယ်ဖျက်ရန်",
    liveSuccessBanner:
      "ပြင်ဆင်ချက်ကို ဝက်ဘ်ဆိုက်ပေါ်တွင် ချက်ချင်း တင်ပြီးပါပြီ။",
    editWholeSegment: "စာပိုဒ်တစ်ခုလုံး ပြင်ရန်",
    closeWholeSegment: "ပိတ်ရန်",
    applySegmentFix: "ဤစာပိုဒ်ကို တိုက်ရိုက်သိမ်းမည်",
    livePatchesHeading: "ဤတရားတော်တွင် တိုက်ရိုက်ပြင်ထားချက်များ",
    livePatchesEmpty:
      "ဤတရားတော်အတွက် ပြင်ဆင်ထားချက် မရှိသေးပါ။ စကားလုံးတစ်ခုကို ဆွဲရွေး၍ စတင်ပြင်ဆင်နိုင်ပါသည်။",
    undoLivePatch: "ပြန်ဖျက်ရန်",
    livePatchUndone: "ပြင်ဆင်ချက်ကို မူလအတိုင်း ပြန်ထားပြီးပါပြီ။",
    scopeNotice: "မြန်မာစာသား (*_burm.txt) ကိုသာ တိုက်ရိုက်ပြင်ဆင်နိုင်ပါသည်။",
  },
  vi: {
    pageTitle: "Hiệu đính nhanh văn bản tiếng Miến",
    pageSubtitle:
      "Nghe đối chiếu pháp âm tiếng Miến, bôi đen từ bị sai chính tả, nhập từ đúng và bấm Áp dụng — sửa đến đâu cập nhật trực tiếp lên trang đến đó.",
    backToLibrary: "Quay lại thư viện",
    loginHeading: "Chỉ dành cho biên tập viên được cấp quyền",
    loginBody:
      "Vui lòng đăng nhập bằng tài khoản Google đã được chủ sở hữu thêm vào danh sách hiệu đính tiếng Miến.",
    loginButton: "Đăng nhập bằng Google được cấp quyền",
    loginChecking: "Đang kiểm tra quyền truy cập...",
    deniedHeading: "Tài khoản này chưa được cấp quyền hiệu đính",
    deniedBody:
      "Vì lý do bảo mật, hệ thống đã tự động đăng xuất tài khoản chưa có trong danh sách cho phép. Vui lòng liên hệ quản trị viên để được cấp quyền.",
    deniedInactive:
      "Quyền hiệu đính của tài khoản này hiện đang tạm khóa. Vui lòng liên hệ quản trị viên.",
    deniedTryAnother: "Thử đăng nhập bằng tài khoản Google khác",
    signedInAs: "Đã đăng nhập",
    signOut: "Đăng xuất",
    tabDiscourses: "Pháp thoại",
    tabPractice: "Sổ tay thực hành",
    searchPlaceholder: "Tìm tên bài hoặc số thứ tự...",
    noItems: "Chưa có bài nào có tệp văn bản tiếng Miến.",
    loadingText: "Đang tải văn bản tiếng Miến và pháp âm...",
    titleLabel: "Tiêu đề tiếng Miến",
    revertSegment: "Hoàn tác",
    editedMarker: "Đã cập nhật trực tiếp",
    showReference: "Hiện đối chiếu Anh / Việt (chỉ đọc)",
    hideReference: "Ẩn bản đối chiếu",
    referenceLabel: "Đối chiếu (chỉ đọc)",
    audioHeading: "Pháp âm tiếng Miến đối chiếu",
    audioUnavailable: "Bài này chưa có tệp pháp âm tiếng Miến.",
    audioTip: "Bấm mốc [MM:SS] bên trái mỗi đoạn để nghe đúng câu đang sửa.",
    replay5s: "-5 giây",
    forward5s: "+5 giây",
    speedLabel: "Tốc độ",
    playFromHere: "Nghe từ đoạn này",
    playingNow: "Đang phát",
    highlightBannerTitle: "Bôi đen từ sai → Nhập từ đúng → Lên trang ngay",
    highlightBannerBody:
      "Chỉ cần kéo chuột bôi đen từ tiếng Miến bị sai trong bài, gõ lại từ đúng rồi bấm Áp dụng. Không cần chờ duyệt PR — bản sửa hiển thị trực tiếp ngay cho mọi thiền sinh và tự động lưu mẫu lỗi để cải thiện AI.",
    wrongWordLabel: "Từ đang bị sai (đã bôi đen)",
    rightWordLabel: "Từ đúng thay thế",
    rightWordPlaceholder: "Nhập từ tiếng Miến đúng...",
    errorTypeLabel: "Loại lỗi (tùy chọn)",
    errorTypes: {
      spelling: "Chính tả Miến",
      pali_loanword: "Từ Pāli",
      homophone: "Nghe nhầm đồng âm",
      punctuation: "Dấu câu",
      missing_phrase: "Thiếu cụm từ",
    },
    optionalNoteLabel: "Ghi chú ngắn (tùy chọn)",
    optionalNotePlaceholder: "VD: Sửa chính tả từ Pāli...",
    applyLiveButton: "Áp dụng ngay (lên trực tiếp)",
    applyingLive: "Đang cập nhật...",
    cancelFix: "Đóng",
    liveSuccessBanner:
      "Đã cập nhật trực tiếp lên trang đọc! Bạn có thể bấm Hoàn tác ở cột phải nếu cần.",
    editWholeSegment: "Sửa cả đoạn",
    closeWholeSegment: "Đóng",
    applySegmentFix: "Lưu đoạn này lên trực tiếp",
    livePatchesHeading: "Các từ đã sửa trực tiếp trong bài này",
    livePatchesEmpty:
      "Chưa có từ nào được sửa trong bài này. Bôi đen bất kỳ từ sai nào bên trái để bắt đầu.",
    undoLivePatch: "Hoàn tác",
    livePatchUndone: "Đã hoàn tác bản sửa và khôi phục chữ gốc.",
    scopeNotice:
      "Phạm vi tối thiểu: chỉ cập nhật trực tiếp tệp tiếng Miến (*_burm.txt).",
  },
  en: {
    pageTitle: "Burmese Highlight-to-Fix Proofreading",
    pageSubtitle:
      "Listen to the Burmese recording, highlight any misspelled word, type the correction, and apply — changes go live immediately.",
    backToLibrary: "Back to library",
    loginHeading: "Authorized Editors Only",
    loginBody:
      "Sign in with a Google account explicitly authorized by the archive owner to proofread Burmese transcripts.",
    loginButton: "Sign in with Authorized Google Account",
    loginChecking: "Verifying editor authorization...",
    deniedHeading: "This account is not authorized",
    deniedBody:
      "For security, unauthorized accounts are signed out automatically. Please ask the archive owner to add your Google account to the proofreader allowlist.",
    deniedInactive:
      "Editor access for this account is currently paused. Please contact the archive owner.",
    deniedTryAnother: "Try another Google account",
    signedInAs: "Signed in",
    signOut: "Sign out",
    tabDiscourses: "Discourses",
    tabPractice: "Practice Guides",
    searchPlaceholder: "Search discourse or practice guide...",
    noItems: "No items with a Burmese transcript were found.",
    loadingText: "Loading Burmese text and audio...",
    titleLabel: "Burmese Title",
    revertSegment: "Undo",
    editedMarker: "Live updated",
    showReference: "Show EN / VI reference (read-only)",
    hideReference: "Hide reference",
    referenceLabel: "Reference (read-only)",
    audioHeading: "Burmese Audio Double-Check",
    audioUnavailable: "No Burmese audio recording is attached to this item.",
    audioTip:
      "Click any [MM:SS] timestamp on the left to hear that exact spoken passage.",
    replay5s: "-5s",
    forward5s: "+5s",
    speedLabel: "Speed",
    playFromHere: "Listen from here",
    playingNow: "Playing",
    highlightBannerTitle: "Highlight a wrong word → Type the right one → Live immediately",
    highlightBannerBody:
      "Simply highlight any misspelled Burmese word or phrase below, type the right spelling, and click Apply Now. Your fix publishes live instantly without waiting for PR review and quietly teaches our Burmese transcription model.",
    wrongWordLabel: "Highlighted wrong word",
    rightWordLabel: "Correct Burmese text",
    rightWordPlaceholder: "Type the corrected Burmese word...",
    errorTypeLabel: "Error category (optional)",
    errorTypes: {
      spelling: "Burmese spelling",
      pali_loanword: "Pāli term",
      homophone: "Misheard homophone",
      punctuation: "Punctuation",
      missing_phrase: "Missing phrase",
    },
    optionalNoteLabel: "Short note (optional)",
    optionalNotePlaceholder: "e.g., Corrected Pāli spelling",
    applyLiveButton: "Apply Now (Go Live)",
    applyingLive: "Publishing live...",
    cancelFix: "Cancel",
    liveSuccessBanner:
      "Published live immediately! You can undo any fix anytime from the right panel.",
    editWholeSegment: "Edit full paragraph",
    closeWholeSegment: "Close",
    applySegmentFix: "Publish paragraph live",
    livePatchesHeading: "Live Fixes Applied to This Talk",
    livePatchesEmpty:
      "No live fixes on this talk yet. Highlight any misspelled word on the left to start.",
    undoLivePatch: "Undo",
    livePatchUndone: "Reverted fix and restored previous Burmese text.",
    scopeNotice:
      "Least-privilege scope: live fixes apply strictly to Burmese (*_burm.txt) files.",
  },
};

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return "0:00";
  const total = Math.floor(seconds);
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${mins}:${String(secs).padStart(2, "0")}`;
}
