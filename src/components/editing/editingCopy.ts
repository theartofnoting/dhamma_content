import type { SiteLocale } from "../../data/i18n";
import type { EditingErrorCategory } from "../../shared/burmeseSuggestions";

export interface EditingPortalCopy {
  backToLibrary: string;
  breadcrumbAria: string;
  portalName: string;
  languageSwitchAria: string;
  shareLink: string;
  linkCopied: string;
  closeNoticeAria: string;
  unresolvedRouteNotice: string;
  heroTitle: string;
  emptyCatalog: string;
  burmeseTalkCount: (count: number) => string;
  level2Subtitle: string;
  sayadawBadge: (lineage: string, count: number) => string;
  loadingDraft: string;
  uncertainSpeaker: string;
  cancelBtn: string;
  errorCategories: Record<EditingErrorCategory, string>;
  audioScrubberAria: string;
  audioSkipBackAria: string;
  audioSkipForwardAria: string;
  audioPauseAria: string;
  audioPlayAria: string;
  audioSpeedLabel: string;
  audioLoadLocalBtn: string;
  audioPlayError: string;
  heroSubtitle: string;
  level3Subtitle: string;
  needsReviewTag: string;
  unsentTag: (c: number) => string;
  loadErrorNotice: string;
  retryBtn: string;
  signInBtn: string;
  signOutBtn: string;
  reviewerTag: string;
  errWebview: string;
  errSignIn: string;
  errUnverified: string;
  signInHint: string;
  unsentSignIn: (c: number) => string;
  unsentRetry: (c: number) => string;
  sendNowBtn: string;
  localNotice: string;
  shareFileBtn: (c: number) => string;
  importFileBtn: string;
  importDone: (c: number) => string;
  importFailed: string;
  saveFailed: string;
  guidance: string;
  fixSelectionBtn: string;
  selectionTooLong: string;
  editParagraphBtn: string;
  playFromHere: (a: string) => string;
  cleanView: string;
  filterAll: string;
  filterPending: string;
  filterConflict: string;
  filterMine: string;
  filterAccepted: string;
  filterEmpty: string;
  staleTitle: (c: number) => string;
  staleBody: string;
  composerPhraseTitle: string;
  composerParagraphTitle: string;
  composerEditTitle: string;
  noteToggle: string;
  noteLabel: string;
  typeLabel: string;
  nameLabel: string;
  sendBtn: (c: number) => string;
  sendDeleteBtn: string;
  saveEditBtn: string;
  saveDraftBtn: string;
  agreeInsteadBtn: string;
  sameElsewhere: (c: number) => string;
  dupNotice: (a: string) => string;
  dupMineNotice: string;
  dupAcceptedNotice: string;
  altNotice: string;
  altHint: string;
  ownNotice: string;
  editMineBtn: string;
  zawgyiWarning: string;
  tooLongWarning: string;
  deletedText: string;
  you: string;
  statusUnsent: string;
  statusPending: string;
  statusAccepted: string;
  statusRejected: string;
  statusSuperseded: string;
  statusWithdrawn: string;
  agreeBtn: (c: number) => string;
  agreeCount: (c: number) => string;
  otherWayBtn: string;
  editBtn: string;
  withdrawBtn: string;
  withdrawConfirm: string;
  deleteDraftBtn: string;
  keepBtn: string;
  acceptBtn: string;
  rejectBtn: string;
  reopenBtn: string;
  spotCount: (c: number) => string;
  listenAt: (a: string) => string;
  finishTitle: (c: number) => string;
  finishBody: string;
  finishBodyLocal: string;
  finishSendBtn: string;
  finishSent: string;
  downloadTxtBtn: string;
  downloadJsonlBtn: string;
  toastSent: (c: number) => string;
  toastAgreed: (c: number) => string;
  toastSaved: string;
  toastWithdrawn: string;
  toastUpdated: string;
  errChanged: string;
  errConflict: string;
  errQuota: string;
  errOffline: string;
  errUnknown: string;
  audioTitle: string;
  audioMissing: string;
  toastCopyFailed: string;
}

export const EDITING_PORTAL_COPY: Record<SiteLocale, EditingPortalCopy> = {
  vi: {
    backToLibrary: "Thư viện",
    breadcrumbAria: "Đường dẫn chỉnh sửa",
    portalName: "Hiệu đính tiếng Miến",
    languageSwitchAria: "Ngôn ngữ giao diện",
    shareLink: "Chia sẻ link",
    linkCopied: "Đã sao chép link",
    closeNoticeAria: "Đóng thông báo",
    unresolvedRouteNotice:
      "Không tìm thấy đường dẫn khớp trong danh mục hiện tại — vui lòng chọn lại Dòng thiền, Thiền sư hoặc Pháp thoại bên dưới.",
    heroTitle: "Cổng hiệu đính tiếng Miến",
    emptyCatalog: "Chưa có bài Pháp thoại nào gắn bản văn tiếng Miến trong danh mục.",
    burmeseTalkCount: (c) => `${c} bài tiếng Miến`,
    level2Subtitle:
      "Chọn Thiền sư để mở danh sách bài tiếng Miến cần nghe và góp ý.",
    sayadawBadge: (lin, c) => `${lin} · ${c} bài tiếng Miến`,
    loadingDraft: "Đang tải bản thảo tiếng Miến...",
    uncertainSpeaker: "Chưa rõ người nói",
    cancelBtn: "Hủy",
    errorCategories: {
      spelling: "Chính tả Miến",
      pali_loanword: "Từ Pāli",
      homophone: "Nghe nhầm / đồng âm",
      asr_repetition: "Lặp câu / ASR",
      punctuation: "Dấu câu",
      missing_phrase: "Thiếu cụm từ",
    },
    audioScrubberAria: "Thanh tua pháp âm",
    audioSkipBackAria: "Tua lùi 5 giây",
    audioSkipForwardAria: "Tua tới 5 giây",
    audioPauseAria: "Tạm dừng",
    audioPlayAria: "Phát pháp âm",
    audioSpeedLabel: "Tốc độ nghe",
    audioLoadLocalBtn: "Chọn MP3 từ máy",
    audioPlayError: "Không phát được âm thanh từ nguồn này.",
    heroSubtitle: "Nghe pháp âm, thấy chỗ sai thì sửa. Người duyệt sẽ xem trước khi bản văn thay đổi.",
    level3Subtitle: "Chọn một bài để bắt đầu.",
    needsReviewTag: "Có góp ý chờ duyệt",
    unsentTag: (c) => `${c} góp ý chưa gửi`,
    loadErrorNotice: "Không tải được bản văn. Kiểm tra mạng rồi thử lại.",
    retryBtn: "Thử lại",
    signInBtn: "Đăng nhập Google",
    signOutBtn: "Đăng xuất",
    reviewerTag: "Người duyệt",
    errWebview: "Google không cho đăng nhập bên trong Zalo hoặc Messenger. Hãy mở trang này bằng Chrome hoặc Safari.",
    errSignIn: "Chưa đăng nhập được.",
    errUnverified: "Tài khoản này chưa xác minh email. Hãy dùng tài khoản Google khác.",
    signInHint: "Đăng nhập để xem góp ý của mọi người và gửi góp ý của bạn.",
    unsentSignIn: (c) => `${c} góp ý đang nằm trên máy này. Đăng nhập để gửi.`,
    unsentRetry: (c) => `${c} góp ý chưa gửi được.`,
    sendNowBtn: "Gửi ngay",
    localNotice: "Trang chưa bật gửi trực tuyến. Góp ý chỉ lưu trên máy này; khi xong, bấm Chia sẻ để gửi file cho người duyệt.",
    shareFileBtn: (c) => `Chia sẻ ${c} góp ý`,
    importFileBtn: "Mở file góp ý",
    importDone: (c) => c ? `Đã thêm ${c} góp ý từ file.` : "File này không có góp ý mới.",
    importFailed: "File này không phải góp ý của bài đang mở.",
    saveFailed: "Trình duyệt không cho lưu. Đừng đóng trang trước khi gửi xong.",
    guidance: "Bôi đen chỗ sai, hoặc bấm “Sửa đoạn” rồi gõ thẳng vào đoạn văn.",
    fixSelectionBtn: "Sửa chỗ này",
    selectionTooLong: "Chọn ngắn hơn, hoặc dùng “Sửa đoạn”",
    editParagraphBtn: "Sửa đoạn",
    playFromHere: (a) => `Nghe từ ${a}`,
    cleanView: "Xem bản sạch",
    filterAll: "Tất cả",
    filterPending: "Chờ duyệt",
    filterConflict: "Nhiều cách sửa",
    filterMine: "Của tôi",
    filterAccepted: "Đã duyệt",
    filterEmpty: "Không có góp ý nào ở mục này.",
    staleTitle: (c) => `${c} góp ý không còn khớp bản văn`,
    staleBody: "Bản văn ở những chỗ này đã được sửa sau khi góp ý được viết.",
    composerPhraseTitle: "Sửa thành",
    composerParagraphTitle: "Gõ thẳng vào đoạn văn",
    composerEditTitle: "Sửa góp ý của bạn",
    noteToggle: "Thêm ghi chú",
    noteLabel: "Ghi chú cho người duyệt",
    typeLabel: "Loại lỗi",
    nameLabel: "Tên hiển thị",
    sendBtn: (c) => c > 1 ? `Gửi ${c} chỗ sửa` : "Gửi góp ý",
    sendDeleteBtn: "Gửi: xóa cụm này",
    saveEditBtn: "Lưu thay đổi",
    saveDraftBtn: "Lưu góp ý",
    agreeInsteadBtn: "Đồng ý với góp ý này",
    sameElsewhere: (c) => `Sửa luôn ${c} chỗ giống hệt trong bài`,
    dupNotice: (a) => `${a} đã góp ý đúng như vậy. Bấm gửi sẽ tính là bạn đồng ý.`,
    dupMineNotice: "Bạn đã góp ý đúng như vậy rồi.",
    dupAcceptedNotice: "Chỗ này đã được duyệt sửa đúng như vậy.",
    altNotice: "Chỗ này đã có người góp ý:",
    altHint: "Nếu bạn có cách khác, cứ gửi. Người duyệt sẽ chọn một.",
    ownNotice: "Bạn đã có một góp ý ở chỗ này. Hãy sửa góp ý đó thay vì gửi thêm.",
    editMineBtn: "Sửa góp ý đó",
    zawgyiWarning: "Chữ này có vẻ gõ bằng Zawgyi. Hãy đổi bàn phím sang Unicode Myanmar.",
    tooLongWarning: "Có chỗ sửa quá dài. Hãy chia thành nhiều lần gửi nhỏ hơn.",
    deletedText: "(xóa)",
    you: "Bạn",
    statusUnsent: "Chưa gửi",
    statusPending: "Chờ duyệt",
    statusAccepted: "Đã duyệt",
    statusRejected: "Không dùng",
    statusSuperseded: "Đã chọn cách sửa khác",
    statusWithdrawn: "Đã rút lại",
    agreeBtn: (c) => c ? `Đồng ý · ${c}` : "Đồng ý",
    agreeCount: (c) => `${c} người đồng ý`,
    otherWayBtn: "Cách khác",
    editBtn: "Sửa",
    withdrawBtn: "Rút lại",
    withdrawConfirm: "Rút góp ý này?",
    deleteDraftBtn: "Xóa",
    keepBtn: "Giữ lại",
    acceptBtn: "Duyệt",
    rejectBtn: "Không dùng",
    reopenBtn: "Mở lại",
    spotCount: (c) => `${c} cách sửa`,
    listenAt: (a) => `Nghe tại ${a}`,
    finishTitle: (c) => `${c} chỗ sửa đã duyệt trong bài này`,
    finishBody: "Gửi sang trang quản trị để tạo Pull Request. Bản văn chỉ thay đổi sau khi Pull Request được gộp.",
    finishBodyLocal: "Tải bản văn đã áp dụng các chỗ sửa được duyệt.",
    finishSendBtn: "Gửi sang quản trị",
    finishSent: "Đã gửi. Mở trang quản trị, mục Hiệu đính, để tạo Pull Request.",
    downloadTxtBtn: "Tải .txt",
    downloadJsonlBtn: "Tải .jsonl",
    toastSent: (c) => `Đã gửi ${c} góp ý. Cảm ơn bạn.`,
    toastAgreed: (c) => `${c} chỗ đã có người góp ý giống vậy, được tính là đồng ý.`,
    toastSaved: "Đã lưu trên máy này.",
    toastWithdrawn: "Đã rút lại. Người khác có thể góp ý chỗ này.",
    toastUpdated: "Đã cập nhật.",
    errChanged: "Góp ý này vừa được sửa hoặc rút lại. Màn hình đã cập nhật, hãy xem lại.",
    errConflict: "Chỗ này đã duyệt một cách sửa khác. Mở lại cách sửa đó trước.",
    errQuota: "Hôm nay hệ thống miễn phí đã hết lượt. Góp ý vẫn lưu trên máy, mai bấm gửi lại.",
    errOffline: "Không có mạng. Góp ý chưa gửi vẫn lưu trên máy này.",
    errUnknown: "Chưa thực hiện được. Hãy thử lại.",
    audioTitle: "Pháp âm",
    audioMissing: "Bài này chưa có pháp âm.",
    toastCopyFailed: "Không sao chép được.",
  },
  en: {
    backToLibrary: "Library",
    breadcrumbAria: "Editing navigation",
    portalName: "Burmese Editing",
    languageSwitchAria: "Interface language",
    shareLink: "Share link",
    linkCopied: "Link copied",
    closeNoticeAria: "Dismiss notification",
    unresolvedRouteNotice:
      "This path was not found in the current archive — please pick a Lineage, Sayadaw, or Discourse below.",
    heroTitle: "Burmese Transcript Editing Portal",
    emptyCatalog: "No discourses with Burmese transcripts are available yet.",
    burmeseTalkCount: (c) => `${c} Burmese talks`,
    level2Subtitle:
      "Select a Sayadaw to browse Burmese transcripts ready for listening and review.",
    sayadawBadge: (lin, c) => `${lin} · ${c} Burmese talks`,
    loadingDraft: "Loading Burmese transcript...",
    uncertainSpeaker: "Uncertain speaker",
    cancelBtn: "Cancel",
    errorCategories: {
      spelling: "Burmese spelling",
      pali_loanword: "Pāli term",
      homophone: "Misheard / homophone",
      asr_repetition: "ASR repetition",
      punctuation: "Punctuation",
      missing_phrase: "Missing phrase",
    },
    audioScrubberAria: "Audio progress scrubber",
    audioSkipBackAria: "Rewind 5 seconds",
    audioSkipForwardAria: "Forward 5 seconds",
    audioPauseAria: "Pause",
    audioPlayAria: "Play audio",
    audioSpeedLabel: "Playback speed",
    audioLoadLocalBtn: "Load local audio",
    audioPlayError: "Could not play audio from this source.",
    heroSubtitle: "Listen, and fix what looks wrong. A reviewer checks every fix before the transcript changes.",
    level3Subtitle: "Choose a talk to start.",
    needsReviewTag: "Suggestions waiting",
    unsentTag: (c) => `${c} not sent yet`,
    loadErrorNotice: "Could not load the transcript. Check your connection and try again.",
    retryBtn: "Try again",
    signInBtn: "Sign in with Google",
    signOutBtn: "Sign out",
    reviewerTag: "Reviewer",
    errWebview: "Google does not allow sign-in inside apps like Messenger. Open this page in Chrome or Safari.",
    errSignIn: "Sign-in did not work.",
    errUnverified: "This account has no verified email. Please use another Google account.",
    signInHint: "Sign in to see everyone's suggestions and send yours.",
    unsentSignIn: (c) => `${c} suggestion${c === 1 ? " is" : "s are"} only on this device. Sign in to send.`,
    unsentRetry: (c) => `${c} suggestion${c === 1 ? "" : "s"} not sent yet.`,
    sendNowBtn: "Send now",
    localNotice: "Online sending is not enabled yet. Suggestions stay on this device; when done, press Share to send the file to a reviewer.",
    shareFileBtn: (c) => `Share ${c} suggestion${c === 1 ? "" : "s"}`,
    importFileBtn: "Open suggestion file",
    importDone: (c) => c ? `Added ${c} suggestion${c === 1 ? "" : "s"} from the file.` : "This file has nothing new.",
    importFailed: "This file does not belong to the open talk.",
    saveFailed: "This browser cannot save. Do not close the page before sending.",
    guidance: "Select the wrong words, or press “Edit paragraph” and type directly.",
    fixSelectionBtn: "Fix this",
    selectionTooLong: "Select less, or use “Edit paragraph”",
    editParagraphBtn: "Edit paragraph",
    playFromHere: (a) => `Play from ${a}`,
    cleanView: "Clean text",
    filterAll: "All",
    filterPending: "Waiting",
    filterConflict: "Several fixes",
    filterMine: "Mine",
    filterAccepted: "Approved",
    filterEmpty: "Nothing here.",
    staleTitle: (c) => `${c} suggestion${c === 1 ? "" : "s"} no longer match the text`,
    staleBody: "The transcript changed here after these were written.",
    composerPhraseTitle: "Change to",
    composerParagraphTitle: "Type directly in the paragraph",
    composerEditTitle: "Edit your suggestion",
    noteToggle: "Add a note",
    noteLabel: "Note for the reviewer",
    typeLabel: "Type of mistake",
    nameLabel: "Name shown",
    sendBtn: (c) => c > 1 ? `Send ${c} fixes` : "Send",
    sendDeleteBtn: "Send: delete this",
    saveEditBtn: "Save changes",
    saveDraftBtn: "Save suggestion",
    agreeInsteadBtn: "Agree with this one",
    sameElsewhere: (c) => `Also fix ${c} identical place${c === 1 ? "" : "s"} in this talk`,
    dupNotice: (a) => `${a} already suggested exactly this. Sending counts as agreeing.`,
    dupMineNotice: "You already suggested this.",
    dupAcceptedNotice: "This fix is already approved.",
    altNotice: "Someone already suggested a fix here:",
    altHint: "If yours is different, send it. The reviewer picks one.",
    ownNotice: "You already have a suggestion here. Edit that one instead of adding another.",
    editMineBtn: "Edit it",
    zawgyiWarning: "This looks like Zawgyi. Please switch to a Unicode Myanmar keyboard.",
    tooLongWarning: "One change is too long. Please send it in smaller parts.",
    deletedText: "(delete)",
    you: "You",
    statusUnsent: "Not sent",
    statusPending: "Waiting",
    statusAccepted: "Approved",
    statusRejected: "Not used",
    statusSuperseded: "Another fix was chosen",
    statusWithdrawn: "Withdrawn",
    agreeBtn: (c) => c ? `Agree · ${c}` : "Agree",
    agreeCount: (c) => `${c} agree${c === 1 ? "s" : ""}`,
    otherWayBtn: "Different fix",
    editBtn: "Edit",
    withdrawBtn: "Withdraw",
    withdrawConfirm: "Withdraw this?",
    deleteDraftBtn: "Delete",
    keepBtn: "Keep",
    acceptBtn: "Approve",
    rejectBtn: "Do not use",
    reopenBtn: "Reopen",
    spotCount: (c) => `${c} fixes`,
    listenAt: (a) => `Listen at ${a}`,
    finishTitle: (c) => `${c} approved fix${c === 1 ? "" : "es"} in this talk`,
    finishBody: "Send them to Admin to open a Pull Request. The transcript changes only after it is merged.",
    finishBodyLocal: "Download the transcript with approved fixes applied.",
    finishSendBtn: "Send to Admin",
    finishSent: "Sent. Open Admin → Proofread to create the Pull Request.",
    downloadTxtBtn: "Download .txt",
    downloadJsonlBtn: "Download .jsonl",
    toastSent: (c) => `Sent ${c} suggestion${c === 1 ? "" : "s"}. Thank you.`,
    toastAgreed: (c) => `${c} matched an existing suggestion and counted as agreement.`,
    toastSaved: "Saved on this device.",
    toastWithdrawn: "Withdrawn. Others can now suggest here.",
    toastUpdated: "Updated.",
    errChanged: "This was just edited or withdrawn. The page is up to date now; please look again.",
    errConflict: "Another fix is already approved here. Reopen that one first.",
    errQuota: "The free daily limit is used up. Your work is saved here; send it tomorrow.",
    errOffline: "No connection. Unsent suggestions stay saved on this device.",
    errUnknown: "That did not work. Please try again.",
    audioTitle: "Audio",
    audioMissing: "This talk has no audio yet.",
    toastCopyFailed: "Could not copy.",
  },
  my: {
    backToLibrary: "စာကြည့်တိုက်",
    breadcrumbAria: "တည်းဖြတ်မှု လမ်းကြောင်း",
    portalName: "မြန်မာစာ တည်းဖြတ်ရန်",
    languageSwitchAria: "မျက်နှာပြင် ဘာသာစကား",
    shareLink: "လင့်ခ်မျှဝေရန်",
    linkCopied: "လင့်ခ်ကူးယူပြီး",
    closeNoticeAria: "အသိပေးချက်ပိတ်ရန်",
    unresolvedRouteNotice:
      "လက်ရှိစာရင်းတွင် ဤလမ်းကြောင်းကို မတွေ့ပါ — အောက်မှ လမ်းစဉ်၊ ဆရာတော် သို့မဟုတ် တရားတော်ကို ပြန်ရွေးချယ်ပါ။",
    heroTitle: "မြန်မာစာသား တည်းဖြတ်ရေးစင်တာ",
    emptyCatalog: "မြန်မာစာသားပါရှိသော တရားတော်များ မရှိသေးပါ။",
    burmeseTalkCount: (c) => `မြန်မာတရားတော် ${c} ပုဒ်`,
    level2Subtitle:
      "နားထောင်စစ်ဆေးပြီး အကြံပြုတည်းဖြတ်လိုသော ဆရာတော်ကို ရွေးချယ်ပါ။",
    sayadawBadge: (lin, c) => `${lin} · မြန်မာတရားတော် ${c} ပုဒ်`,
    loadingDraft: "မြန်မာစာမူကို ဖွင့်နေပါသည်...",
    uncertainSpeaker: "ဟောကြားသူ မသေချာ",
    cancelBtn: "ပယ်ဖျက်ရန်",
    errorCategories: {
      spelling: "မြန်မာစာလုံးပေါင်း",
      pali_loanword: "ပါဠိဝေါဟာရ",
      homophone: "အသံတူ / နားကြားမှား",
      asr_repetition: "ASR စကားလုံးထပ်ခြင်း",
      punctuation: "ပုဒ်ဖြတ်ပုဒ်ရပ်",
      missing_phrase: "စကားစု ကျန်နေခြင်း",
    },
    audioScrubberAria: "အသံဖိုင် ရွှေ့ရန်ဘား",
    audioSkipBackAria: "၅ စက္ကန့် နောက်ပြန်ရစ်ရန်",
    audioSkipForwardAria: "၅ စက္ကန့် ရှေ့ကျော်ရန်",
    audioPauseAria: "ခေတ္တရပ်ရန်",
    audioPlayAria: "အသံဖွင့်ရန်",
    audioSpeedLabel: "ဖွင့်နှုန်း",
    audioLoadLocalBtn: "စက်ထဲမှ MP3 ရွေးရန်",
    audioPlayError: "ဤအရင်းအမြစ်မှ အသံဖွင့်၍မရပါ။",
    heroSubtitle: "နားထောင်ပြီး မှားနေသည်ကို ပြင်ပါ။ စာမူမပြောင်းမီ စိစစ်သူက အရင်ကြည့်ပါမည်။",
    level3Subtitle: "စတင်ရန် တရားတော်တစ်ပုဒ် ရွေးပါ။",
    needsReviewTag: "စိစစ်ရန် အကြံပြုချက်ရှိ",
    unsentTag: (c) => `မပို့ရသေး ${c} ခု`,
    loadErrorNotice: "စာမူကို ဖွင့်၍မရပါ။ အင်တာနက်ကို စစ်ပြီး ထပ်ကြိုးစားပါ။",
    retryBtn: "ထပ်ကြိုးစားရန်",
    signInBtn: "Google ဖြင့် ဝင်ရန်",
    signOutBtn: "ထွက်ရန်",
    reviewerTag: "စိစစ်သူ",
    errWebview: "Messenger ကဲ့သို့ app များအတွင်း Google ဖြင့် ဝင်၍မရပါ။ Chrome သို့မဟုတ် Safari ဖြင့် ဖွင့်ပါ။",
    errSignIn: "ဝင်၍မရပါ။",
    errUnverified: "ဤအကောင့်၏ အီးမေးလ်ကို အတည်မပြုရသေးပါ။ အခြား Google အကောင့် သုံးပါ။",
    signInHint: "အားလုံး၏ အကြံပြုချက်များကို ကြည့်ရန်နှင့် ပေးပို့ရန် ဝင်ပါ။",
    unsentSignIn: (c) => `အကြံပြုချက် ${c} ခု ဤစက်တွင်သာ ရှိသည်။ ပေးပို့ရန် ဝင်ပါ။`,
    unsentRetry: (c) => `အကြံပြုချက် ${c} ခု မပို့ရသေးပါ။`,
    sendNowBtn: "ယခု ပို့ရန်",
    localNotice: "အွန်လိုင်း ပေးပို့ခြင်း မဖွင့်ရသေးပါ။ အကြံပြုချက်များ ဤစက်တွင်သာ ရှိသည်။ ပြီးလျှင် မျှဝေရန်ကို နှိပ်၍ စိစစ်သူထံ ဖိုင်ပို့ပါ။",
    shareFileBtn: (c) => `အကြံပြုချက် ${c} ခု မျှဝေရန်`,
    importFileBtn: "အကြံပြုချက်ဖိုင် ဖွင့်ရန်",
    importDone: (c) => c ? `ဖိုင်မှ အကြံပြုချက် ${c} ခု ထည့်ပြီးပါပြီ။` : "ဤဖိုင်တွင် အသစ်မရှိပါ။",
    importFailed: "ဤဖိုင်သည် ဖွင့်ထားသော တရားတော်နှင့် မသက်ဆိုင်ပါ။",
    saveFailed: "ဤ browser တွင် သိမ်း၍မရပါ။ မပို့မီ စာမျက်နှာကို မပိတ်ပါနှင့်။",
    guidance: "မှားနေသည်ကို ရွေးပါ၊ သို့မဟုတ် “အပိုဒ်ပြင်ရန်” ကိုနှိပ်၍ တိုက်ရိုက် ရိုက်ပါ။",
    fixSelectionBtn: "ဤနေရာ ပြင်ရန်",
    selectionTooLong: "ပိုတိုအောင် ရွေးပါ၊ သို့မဟုတ် “အပိုဒ်ပြင်ရန်” သုံးပါ",
    editParagraphBtn: "အပိုဒ်ပြင်ရန်",
    playFromHere: (a) => `${a} မှ နားထောင်ရန်`,
    cleanView: "စာသားသန့် ကြည့်ရန်",
    filterAll: "အားလုံး",
    filterPending: "စိစစ်ဆဲ",
    filterConflict: "ပြင်နည်းများ ကွဲနေသည်",
    filterMine: "ကျွန်ုပ်၏",
    filterAccepted: "အတည်ပြုပြီး",
    filterEmpty: "ဤနေရာတွင် မရှိပါ။",
    staleTitle: (c) => `စာမူနှင့် မကိုက်ညီတော့သော အကြံပြုချက် ${c} ခု`,
    staleBody: "ဤအကြံပြုချက်များ ရေးပြီးနောက် စာမူ ပြောင်းသွားသည်။",
    composerPhraseTitle: "ပြင်ရန်",
    composerParagraphTitle: "အပိုဒ်ထဲ တိုက်ရိုက် ရိုက်ပါ",
    composerEditTitle: "သင့်အကြံပြုချက်ကို ပြင်ရန်",
    noteToggle: "မှတ်ချက် ထည့်ရန်",
    noteLabel: "စိစစ်သူအတွက် မှတ်ချက်",
    typeLabel: "အမှားအမျိုးအစား",
    nameLabel: "ပြသမည့် အမည်",
    sendBtn: (c) => c > 1 ? `ပြင်ဆင်ချက် ${c} ခု ပို့ရန်` : "ပို့ရန်",
    sendDeleteBtn: "ပို့ရန် - ဤစကားစု ဖျက်ရန်",
    saveEditBtn: "သိမ်းရန်",
    saveDraftBtn: "အကြံပြုချက် သိမ်းရန်",
    agreeInsteadBtn: "ဤအကြံပြုချက်ကို သဘောတူသည်",
    sameElsewhere: (c) => `ဤတရားတော်ရှိ တူညီသော နေရာ ${c} ခုကိုပါ ပြင်ရန်`,
    dupNotice: (a) => `${a} က ဤအတိုင်း အကြံပြုပြီးပါပြီ။ ပို့လျှင် သဘောတူသည်ဟု မှတ်ပါမည်။`,
    dupMineNotice: "ဤအတိုင်း သင် အကြံပြုပြီးပါပြီ။",
    dupAcceptedNotice: "ဤပြင်ဆင်ချက်ကို အတည်ပြုပြီးပါပြီ။",
    altNotice: "ဤနေရာတွင် အကြံပြုထားသူ ရှိပါသည် -",
    altHint: "သင့်အကြံ ကွဲပြားလျှင် ပို့နိုင်သည်။ စိစစ်သူက တစ်ခု ရွေးပါမည်။",
    ownNotice: "ဤနေရာတွင် သင့်အကြံပြုချက် ရှိပြီးသားပါ။ အသစ်မထည့်ဘဲ ၎င်းကို ပြင်ပါ။",
    editMineBtn: "၎င်းကို ပြင်ရန်",
    zawgyiWarning: "ဇော်ဂျီ ဖြင့် ရိုက်ထားပုံရသည်။ ယူနီကုဒ် မြန်မာကီးဘုတ်သို့ ပြောင်းပါ။",
    tooLongWarning: "ပြင်ဆင်ချက်တစ်ခု ရှည်လွန်းသည်။ အပိုင်းငယ်များ ခွဲပို့ပါ။",
    deletedText: "(ဖျက်ရန်)",
    you: "သင်",
    statusUnsent: "မပို့ရသေး",
    statusPending: "စိစစ်ဆဲ",
    statusAccepted: "အတည်ပြုပြီး",
    statusRejected: "မသုံးပါ",
    statusSuperseded: "အခြားပြင်နည်းကို ရွေးပြီး",
    statusWithdrawn: "ပြန်ရုပ်သိမ်းပြီး",
    agreeBtn: (c) => c ? `သဘောတူ · ${c}` : "သဘောတူ",
    agreeCount: (c) => `သဘောတူသူ ${c} ဦး`,
    otherWayBtn: "အခြားနည်း",
    editBtn: "ပြင်ရန်",
    withdrawBtn: "ပြန်ရုပ်သိမ်းရန်",
    withdrawConfirm: "ပြန်ရုပ်သိမ်းမည်လား။",
    deleteDraftBtn: "ဖျက်ရန်",
    keepBtn: "ထားရန်",
    acceptBtn: "အတည်ပြု",
    rejectBtn: "မသုံးပါ",
    reopenBtn: "ပြန်ဖွင့်ရန်",
    spotCount: (c) => `ပြင်နည်း ${c} မျိုး`,
    listenAt: (a) => `${a} တွင် နားထောင်ရန်`,
    finishTitle: (c) => `ဤတရားတော်တွင် အတည်ပြုပြီး ပြင်ဆင်ချက် ${c} ခု`,
    finishBody: "Pull Request ဖွင့်ရန် Admin သို့ ပို့ပါ။ ပေါင်းစည်းပြီးမှသာ စာမူ ပြောင်းပါမည်။",
    finishBodyLocal: "အတည်ပြုပြီး ပြင်ဆင်ချက်များပါသော စာမူကို ဒေါင်းလုဒ်ယူပါ။",
    finishSendBtn: "Admin သို့ ပို့ရန်",
    finishSent: "ပို့ပြီးပါပြီ။ Pull Request ဖွင့်ရန် Admin ကို ဖွင့်ပါ။",
    downloadTxtBtn: ".txt ဒေါင်းလုဒ်",
    downloadJsonlBtn: ".jsonl ဒေါင်းလုဒ်",
    toastSent: (c) => `အကြံပြုချက် ${c} ခု ပို့ပြီးပါပြီ။ ကျေးဇူးတင်ပါသည်။`,
    toastAgreed: (c) => `${c} ခုသည် ရှိပြီးသားနှင့် တူသဖြင့် သဘောတူသည်ဟု မှတ်ပါသည်။`,
    toastSaved: "ဤစက်တွင် သိမ်းပြီးပါပြီ။",
    toastWithdrawn: "ပြန်ရုပ်သိမ်းပြီးပါပြီ။ အခြားသူများ ဤနေရာကို အကြံပြုနိုင်ပါပြီ။",
    toastUpdated: "ပြင်ဆင်ပြီးပါပြီ။",
    errChanged: "ဤအကြံပြုချက်ကို ယခုလေးတင် ပြင် သို့မဟုတ် ရုပ်သိမ်းထားသည်။ ပြန်ကြည့်ပါ။",
    errConflict: "ဤနေရာတွင် အခြားပြင်နည်းကို အတည်ပြုပြီးပါပြီ။ ၎င်းကို အရင် ပြန်ဖွင့်ပါ။",
    errQuota: "ယနေ့အတွက် အခမဲ့ ကန့်သတ်ချက် ပြည့်သွားပါပြီ။ ဤစက်တွင် သိမ်းထားသည်၊ မနက်ဖြန် ပြန်ပို့ပါ။",
    errOffline: "အင်တာနက် မရှိပါ။ မပို့ရသေးသည်များ ဤစက်တွင် သိမ်းထားသည်။",
    errUnknown: "မအောင်မြင်ပါ။ ထပ်ကြိုးစားပါ။",
    audioTitle: "အသံဖိုင်",
    audioMissing: "ဤတရားတော်တွင် အသံဖိုင် မရှိသေးပါ။",
    toastCopyFailed: "ကူးယူ၍မရပါ။",
  },
};
