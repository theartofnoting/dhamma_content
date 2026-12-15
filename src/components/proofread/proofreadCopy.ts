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
  submitHeading: string;
  changesCount: (n: number) => string;
  noChangesYet: string;
  noteLabel: string;
  notePlaceholder: string;
  submitButton: string;
  submitting: string;
  submitSuccess: string;
  resetAll: string;
  mySubmissionsHeading: string;
  noSubmissionsYet: string;
  statusPending: string;
  statusPrCreated: string;
  statusRejected: string;
  viewPr: string;
  scopeNotice: string;
}

export const PROOFREAD_COPY: Record<ProofreadUiLocale, ProofreadCopy> = {
  my: {
    pageTitle: "မြန်မာစာသား စစ်ဆေးပြင်ဆင်ရန်",
    pageSubtitle:
      "တရားတော်အသံဖိုင်ကို နားထောင်ရင်း မြန်မာစာလုံးပေါင်းနှင့် စာသားအမှားများကို အပိုဒ်လိုက် တိုက်ရိုက်ပြင်ဆင် ပေးပို့နိုင်ပါသည်။",
    backToLibrary: "စာကြည့်တိုက်သို့ ပြန်သွားရန်",
    loginHeading: "ခွင့်ပြုထားသော စာတည်းများသာ ဝင်ရောက်နိုင်ပါသည်",
    loginBody:
      "မြန်မာစာသား ပြင်ဆင်ရန်အတွက် စီမံခန့်ခွဲသူမှ ခွင့်ပြုထားပြီးသော Gmail အကောင့်ဖြင့် ဝင်ရောက်ပါ။",
    loginButton: "ခွင့်ပြုထားသော Google အကောင့်ဖြင့် ဝင်ရောက်ရန်",
    loginChecking: "ဝင်ရောက်ခွင့် စစ်ဆေးနေပါသည်...",
    deniedHeading: "ဤအကောင့်အား ဝင်ရောက်ခွင့် မပြုထားသေးပါ",
    deniedBody:
      "လုံခြုံရေးအရ ခွင့်ပြုထားသော စာတည်းစာရင်းတွင် ပါဝင်သည့် Gmail များသာ ဝင်ရောက်နိုင်ပါသည်။ စီမံခန့်ခွဲသူထံ ဆက်သွယ်၍ ခွင့်ပြုချက် တောင်းခံပါ။",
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
    editedMarker: "ပြင်ဆင်ပြီး",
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
    submitHeading: "ပြင်ဆင်ချက် ပေးပို့ရန်",
    changesCount: (n) => `ပြင်ဆင်ထားသော အပိုဒ် ${n} ခု`,
    noChangesYet: "ပြင်ဆင်ထားချက် မရှိသေးပါ",
    noteLabel: "မှတ်ချက် (မဖြစ်မနေ မလိုပါ)",
    notePlaceholder: "ဥပမာ - ပါဠိစာလုံးပေါင်းနှင့် ပုဒ်ဖြတ်များ ပြင်ဆင်ပြီးပါပြီ",
    submitButton: "စစ်ဆေးအတည်ပြုရန် ပေးပို့မည်",
    submitting: "ပေးပို့နေပါသည်...",
    submitSuccess:
      "ပြင်ဆင်ချက်ကို အောင်မြင်စွာ ပေးပို့ပြီးပါပြီ။ စီမံခန့်ခွဲသူမှ စစ်ဆေးပြီး GitHub Pull Request ဖြင့် အတည်ပြုပေးပါမည်။",
    resetAll: "အားလုံးမူလအတိုင်း",
    mySubmissionsHeading: "မိမိပေးပို့ထားသော ပြင်ဆင်ချက်များ",
    noSubmissionsYet: "ပေးပို့ထားသော ပြင်ဆင်ချက် မရှိသေးပါ။",
    statusPending: "စစ်ဆေးရန် စောင့်ဆိုင်းနေသည်",
    statusPrCreated: "GitHub PR ဖွင့်ပြီး",
    statusRejected: "ပြန်လည်ပြင်ဆင်ရန်",
    viewPr: "PR ကြည့်ရန်",
    scopeNotice: "မြန်မာစာသား (*_burm.txt) ကိုသာ ပြင်ဆင်ပေးပို့နိုင်ပါသည်။",
  },
  vi: {
    pageTitle: "Hiệu đính văn bản tiếng Miến Điện",
    pageSubtitle:
      "Nghe đối chiếu trực tiếp pháp âm tiếng Miến và sửa lỗi chính tả từng đoạn văn bản cho Pháp thoại & Sổ tay thực hành.",
    backToLibrary: "Quay lại thư viện",
    loginHeading: "Chỉ dành cho biên tập viên được cấp quyền",
    loginBody:
      "Vui lòng đăng nhập bằng tài khoản Gmail đã được chủ sở hữu thêm vào danh sách hiệu đính tiếng Miến.",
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
    editedMarker: "Đã sửa",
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
    submitHeading: "Gửi bản đề xuất sửa chữ",
    changesCount: (n) => `${n} đoạn đã chỉnh sửa`,
    noChangesYet: "Chưa có thay đổi nào",
    noteLabel: "Ghi chú ngắn (tùy chọn)",
    notePlaceholder: "VD: Đã sửa chính tả một số từ Pāli và dấu câu...",
    submitButton: "Gửi bản sửa để duyệt",
    submitting: "Đang gửi...",
    submitSuccess:
      "Đã gửi bản hiệu đính an toàn! Chủ sở hữu sẽ xem đối chiếu diff và tạo GitHub Pull Request.",
    resetAll: "Hoàn tác tất cả",
    mySubmissionsHeading: "Các bản bạn đã gửi",
    noSubmissionsYet: "Bạn chưa gửi bản hiệu đính nào.",
    statusPending: "Đang chờ duyệt",
    statusPrCreated: "Đã tạo GitHub PR",
    statusRejected: "Cần xem lại",
    viewPr: "Xem PR",
    scopeNotice:
      "Phạm vi tối thiểu: chỉ đề xuất sửa tệp tiếng Miến (*_burm.txt).",
  },
  en: {
    pageTitle: "Burmese Text Proofreading",
    pageSubtitle:
      "Listen to the original Burmese audio while double-checking and fixing spelling errors paragraph by paragraph.",
    backToLibrary: "Back to library",
    loginHeading: "Authorized Editors Only",
    loginBody:
      "Sign in with a Google account explicitly authorized by the archive owner to proofread Burmese transcripts.",
    loginButton: "Sign in with Authorized Google Account",
    loginChecking: "Verifying editor authorization...",
    deniedHeading: "This account is not authorized",
    deniedBody:
      "For security, unauthorized accounts are signed out automatically. Please ask the archive owner to add your Gmail to the proofreader allowlist.",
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
    revertSegment: "Revert",
    editedMarker: "Edited",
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
    submitHeading: "Submit Burmese Corrections",
    changesCount: (n) => `${n} modified segment${n === 1 ? "" : "s"}`,
    noChangesYet: "No changes yet",
    noteLabel: "Optional note for owner",
    notePlaceholder: "e.g., Fixed Pali spelling and punctuation in paragraphs 3–8",
    submitButton: "Submit Corrections for Review",
    submitting: "Submitting...",
    submitSuccess:
      "Corrections submitted safely. The owner will review the diff and open a GitHub Pull Request.",
    resetAll: "Reset all",
    mySubmissionsHeading: "Your Submitted Proposals",
    noSubmissionsYet: "No submissions yet.",
    statusPending: "Pending review",
    statusPrCreated: "GitHub PR opened",
    statusRejected: "Declined",
    viewPr: "Open PR",
    scopeNotice:
      "Least-privilege scope: edits apply strictly to Burmese (*_burm.txt) files.",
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
