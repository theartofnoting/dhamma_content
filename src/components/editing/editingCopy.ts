import type { SiteLocale } from "../../data/i18n";
import type { EditingErrorCategory } from "../../shared/burmeseEditingPortal";

export interface EditingPortalCopy {
  // Top bar & Navigation
  backToLibrary: string;
  breadcrumbAria: string;
  portalName: string;
  languageSwitchAria: string;
  shareLink: string;
  linkCopied: string;
  closeNoticeAria: string;

  // 3-step cascading selector
  selectorAria: string;
  stepLineageLabel: string;
  stepLineageAria: string;
  allLineagesOption: (count: number) => string;
  stepSayadawLabel: string;
  stepSayadawAria: string;
  selectLineageFirst: string;
  selectSayadawOption: (count: number) => string;
  stepDiscourseLabel: string;
  stepDiscourseAria: string;
  selectSayadawFirst: string;
  selectDiscourseOption: (count: number) => string;
  unresolvedRouteNotice: string;

  // Level 1: Lineage Index
  heroTitle: string;
  heroSubtitle: string;
  openDemoBtn: string;
  emptyCatalog: string;
  sayadawCount: (count: number) => string;
  burmeseTalkCount: (count: number) => string;
  viewSayadawsCta: (count: number) => string;
  defaultLineageDesc: (lineageName: string) => string;

  // Level 2: Sayadaw List
  lineageBadge: (count: number) => string;
  level2Subtitle: string;
  burmeseTextCount: (count: number) => string;
  openTalkListCta: string;

  // Level 3: Discourse List
  sayadawBadge: (lineage: string, count: number) => string;
  level3Subtitle: string;
  demoReadyTag: string;
  audioAvailableTag: string;
  suggestionCount: (count: number) => string;
  openEditorCta: string;

  // Level 4: Workbench Header & Tabs
  segmentsCountLabel: (count: number, savedLocally: boolean) => string;
  restoreOriginalBtn: string;
  tabEditor: (count: number) => string;
  tabAutoFix: (count: number) => string;
  tabExport: (count: number) => string;
  loadingDraft: string;
  loadErrorNotice: string;

  // Guidance strip & Paragraph cards
  guidancePrefix: string;
  guidanceStrong: string;
  guidanceSuffix: string;
  hideTrackChanges: string;
  showTrackChanges: string;
  uncertainSpeaker: string;
  suggestEditBtn: string;

  // Inline Word-style Composer
  composerTitle: (anchor: string) => string;
  closeComposerAria: string;
  wrongTextLabel: string;
  wrongTextPlaceholder: string;
  rightTextLabel: string;
  rightTextPlaceholder: string;
  commentLabel: string;
  commentPlaceholder: string;
  categoryLabel: string;
  authorLabel: string;
  promoteRuleLabel: string;
  cancelBtn: string;
  submitSuggestionBtn: string;

  // Suggestion status & actions
  statusPending: string;
  statusAccepted: string;
  statusRejected: string;
  acceptBtn: string;
  rejectBtn: string;
  reopenBtn: string;
  deleteSuggestionAria: string;
  errorCategories: Record<EditingErrorCategory, string>;

  // Export Tab
  exportTxtTitle: string;
  exportTxtDesc: string;
  exportTxtBtn: string;
  exportJsonlTitle: string;
  exportJsonlDesc: string;
  copyJsonlBtn: string;
  copiedBtn: string;
  downloadJsonlBtn: string;
  emptyJsonlComment: string;
  exportDiffTitle: (count: number) => string;
  emptyDiffNotice: string;

  // Toasts & auto-generated notes
  toastSuggestionAdded: (anchor: string) => string;
  toastSuggestionAccepted: (anchor: string) => string;
  toastSuggestionRejected: (anchor: string) => string;
  toastSingleAutoFixed: (anchor: string) => string;
  toastBatchRuleApplied: (count: number) => string;
  toastRepeatsQueued: (count: number) => string;
  toastRepeatsCleaned: (count: number) => string;
  toastRestoredOriginal: string;
  toastCopyFailed: string;
  autoRuleComment: string;
  autoRepeatDetectComment: string;
  autoRepeatCleanComment: string;

  // Left Audio Rail
  audioRailTitle: string;
  audioSourceArchiveMyayZin: string;
  audioSourceLibrary: string;
  audioSourceCustom: string;
  audioScrubberAria: string;
  audioSkipBackAria: string;
  audioSkipForwardAria: string;
  audioPauseAria: string;
  audioPlayAria: string;
  audioSpeedLabel: string;
  audioMissingNotice: string;
  audioLoadLocalBtn: string;
  audioPasteLinkBtn: string;
  audioAttachBtn: string;
  audioPlayError: string;
  audioUrlInvalidError: string;
  audioStreamError: string;
  summaryTitle: string;
  summaryAll: string;
  summaryPending: string;
  summaryAccepted: string;
  summaryRejected: string;
  autoFixCardTitle: string;
  autoFixCardSummary: (ruleCount: number, repeatCount: number) => string;
  autoFixCardEmpty: string;
  autoFixCardBtn: string;

  // Auto-Fix Panel
  autoFixIntroTitle: string;
  autoFixIntroPrefix: string;
  autoFixIntroLayer1: string;
  autoFixIntroLayer2: string;
  autoFixIntroLayer3: string;
  pipelineSteps: Array<{ title: string; body: string }>;
  sectionATitle: (count: number) => string;
  sectionADesc: string;
  applyAllRulesBtn: (count: number) => string;
  sectionAEmpty: string;
  sectionBTitle: (count: number) => string;
  sectionBDesc: string;
  queueRepeatsBtn: string;
  cleanAllRepeatsBtn: string;
  sectionBEmpty: string;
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

    selectorAria: "Chọn dòng thiền, Thiền sư và Pháp thoại cần hiệu đính",
    stepLineageLabel: "1. Dòng thiền",
    stepLineageAria: "Chọn dòng thiền",
    allLineagesOption: (c) => `Tất cả dòng thiền (${c})`,
    stepSayadawLabel: "2. Thiền sư (Sayadaw)",
    stepSayadawAria: "Chọn Thiền sư",
    selectLineageFirst: "Chọn dòng thiền trước",
    selectSayadawOption: (c) => `Chọn Thiền sư (${c})`,
    stepDiscourseLabel: "3. Pháp thoại tiếng Miến",
    stepDiscourseAria: "Chọn Pháp thoại",
    selectSayadawFirst: "Chọn Thiền sư trước",
    selectDiscourseOption: (c) => `Chọn bài giảng (${c})`,
    unresolvedRouteNotice:
      "Không tìm thấy đường dẫn khớp trong danh mục hiện tại — vui lòng chọn lại Dòng thiền, Thiền sư hoặc Pháp thoại ở trên.",

    heroTitle: "Cổng hiệu đính tiếng Miến",
    heroSubtitle:
      "Chọn Dòng thiền, Thiền sư và Pháp thoại từ danh mục chung để nghe đối chiếu pháp âm bên trái và bôi đen góp ý sửa lỗi kiểu Word bên phải.",
    openDemoBtn: "Mở bài mẫu U Kelasa",
    emptyCatalog: "Chưa có bài Pháp thoại nào gắn bản văn tiếng Miến trong danh mục.",
    sayadawCount: (c) => `${c} Thiền sư`,
    burmeseTalkCount: (c) => `${c} bài tiếng Miến`,
    viewSayadawsCta: (c) => `Xem các vị Thiền sư (${c})`,
    defaultLineageDesc: (name) =>
      `Các bài pháp thoại tiếng Miến thuộc ${name} sẵn sàng đối chiếu pháp âm và hiệu đính.`,

    lineageBadge: (c) => `Dòng thiền · ${c} bài tiếng Miến`,
    level2Subtitle:
      "Chọn Thiền sư để mở danh sách bài tiếng Miến cần nghe và góp ý.",
    burmeseTextCount: (c) => `${c} bài có văn bản Miến`,
    openTalkListCta: "Mở danh sách bài",

    sayadawBadge: (lin, c) => `${lin} · ${c} bài tiếng Miến`,
    level3Subtitle:
      "Nhấp vào một bài để mở giao diện đối chiếu Audio (trái) & Suggestion kiểu Word (phải).",
    demoReadyTag: "· có sẵn demo",
    audioAvailableTag: "· có sẵn audio",
    suggestionCount: (c) => `${c} gợi ý`,
    openEditorCta: "Mở biên tập",

    segmentsCountLabel: (c, saved) =>
      saved ? `${c} đoạn (đã lưu cục bộ)` : `${c} đoạn`,
    restoreOriginalBtn: "Khôi phục bản gốc",
    tabEditor: (c) => `Bản thảo & Gợi ý (${c})`,
    tabAutoFix: (c) => `Tự động sửa (${c})`,
    tabExport: (c) => `Xuất JSONL / PR Diff (${c})`,
    loadingDraft: "Đang tải bản thảo tiếng Miến...",
    loadErrorNotice: "Không tải được văn bản tiếng Miến của bài này.",

    guidancePrefix: "Bôi đen cụm từ tiếng Miến bất kỳ để tạo ",
    guidanceStrong: "gợi ý sửa + bình luận",
    guidanceSuffix: " giống Word.",
    hideTrackChanges: "Ẩn gạch xóa (xem bản sạch)",
    showTrackChanges: "Hiện gạch xóa (Track Changes)",
    uncertainSpeaker: "Chưa rõ người nói",
    suggestEditBtn: "Gợi ý sửa",

    composerTitle: (anchor) => `Tạo gợi ý chỉnh sửa tại [${anchor}]`,
    closeComposerAria: "Đóng khung gợi ý",
    wrongTextLabel: "Từ / cụm từ bị sai",
    wrongTextPlaceholder: "Dán hoặc bôi đen từ bị sai...",
    rightTextLabel: "Đề xuất sửa thành",
    rightTextPlaceholder: "Nhập tiếng Miến chính xác...",
    commentLabel: "Bình luận / ghi chú cho Reviewer (như Word Comment)",
    commentPlaceholder:
      "Ví dụ: Sayadaw đọc từ Pāli này ở phút 01:12, bản ASR nghe nhầm âm đầu...",
    categoryLabel: "Phân loại lỗi",
    authorLabel: "Tên người góp ý",
    promoteRuleLabel: "Dùng làm quy tắc tự động sửa cho toàn bài",
    cancelBtn: "Hủy",
    submitSuggestionBtn: "Gửi gợi ý",

    statusPending: "Chờ duyệt",
    statusAccepted: "Đã áp dụng",
    statusRejected: "Đã bỏ qua",
    acceptBtn: "Áp dụng",
    rejectBtn: "Bỏ qua",
    reopenBtn: "Mở lại",
    deleteSuggestionAria: "Xóa gợi ý",
    errorCategories: {
      spelling: "Chính tả Miến",
      pali_loanword: "Từ Pāli",
      homophone: "Nghe nhầm / đồng âm",
      asr_repetition: "Lặp câu / ASR",
      punctuation: "Dấu câu",
      missing_phrase: "Thiếu cụm từ",
    },

    exportTxtTitle: "1. Tải bản thảo tiếng Miến đã sửa (.txt)",
    exportTxtDesc:
      "Giữ nguyên toàn bộ thẻ [P001] [Speaker ...] hoặc mốc thời gian [MM:SS].",
    exportTxtBtn: "Tải file *_burm.txt",
    exportJsonlTitle:
      "2. Dữ liệu huấn luyện Gemini (training/burmese_corrections.jsonl)",
    exportJsonlDesc:
      "Không chứa email/thông tin cá nhân — nạp trực tiếp vào prompt sửa tự động của repo.",
    copyJsonlBtn: "Sao chép JSONL",
    copiedBtn: "Đã sao chép",
    downloadJsonlBtn: "Tải .jsonl",
    emptyJsonlComment: "// Chưa có gợi ý nào để xuất JSONL.",
    exportDiffTitle: (c) =>
      `3. Bản xem trước Diff trước khi tạo Pull Request (${c} đoạn thay đổi)`,
    emptyDiffNotice:
      'Chưa có đoạn nào thay đổi so với bản gốc. Hãy nhấn “Áp dụng” ở một gợi ý hoặc chạy “Tự động sửa”.',

    toastSuggestionAdded: (anchor) => `Đã gắn gợi ý chỉnh sửa tại [${anchor}].`,
    toastSuggestionAccepted: (anchor) => `Đã áp dụng gợi ý tại [${anchor}].`,
    toastSuggestionRejected: (anchor) => `Đã bỏ qua gợi ý tại [${anchor}].`,
    toastSingleAutoFixed: (anchor) => `Đã tự động sửa tại [${anchor}].`,
    toastBatchRuleApplied: (c) => `Đã tự động sửa ${c} vị trí khớp quy tắc.`,
    toastRepeatsQueued: (c) => `Đã tạo ${c} gợi ý xóa lặp để Yogi duyệt lại.`,
    toastRepeatsCleaned: (c) => `Đã tự động dọn ${c} cụm lặp ASR.`,
    toastRestoredOriginal: "Đã khôi phục bản gốc ban đầu.",
    toastCopyFailed: "Không sao chép tự động được — hãy chọn và copy thủ công.",
    autoRuleComment: "Áp dụng tự động từ quy tắc đồng thuận đã duyệt.",
    autoRepeatDetectComment: "Phát hiện tự động cụm từ lặp đôi liên tiếp do ASR.",
    autoRepeatCleanComment: "Tự động xóa cụm từ lặp đôi do ASR.",

    audioRailTitle: "Pháp âm đối chiếu",
    audioSourceArchiveMyayZin: "Archive.org · Pháp âm MyayZin",
    audioSourceLibrary: "Pháp âm gốc từ thư viện",
    audioSourceCustom: "Nguồn âm thanh tùy chỉnh",
    audioScrubberAria: "Thanh tua pháp âm",
    audioSkipBackAria: "Tua lùi 5 giây",
    audioSkipForwardAria: "Tua tới 5 giây",
    audioPauseAria: "Tạm dừng",
    audioPlayAria: "Phát pháp âm",
    audioSpeedLabel: "Tốc độ nghe",
    audioMissingNotice:
      "Bản nháp này chưa gắn sẵn file audio trên Archive.org. Bạn có thể chọn file MP3/WAV từ máy để nghe đối chiếu ngay.",
    audioLoadLocalBtn: "Chọn MP3 từ máy",
    audioPasteLinkBtn: "Dán link",
    audioAttachBtn: "Gắn",
    audioPlayError: "Không phát được âm thanh từ nguồn này.",
    audioUrlInvalidError:
      "Vui lòng nhập đường dẫn âm thanh bắt đầu bằng https://",
    audioStreamError:
      "Không thể phát trực tiếp URL âm thanh này. Hãy kiểm tra liên kết hoặc chọn file MP3 từ máy.",
    summaryTitle: "Tổng hợp gợi ý chỉnh sửa",
    summaryAll: "Tất cả",
    summaryPending: "Chờ duyệt",
    summaryAccepted: "Đã áp dụng",
    summaryRejected: "Bỏ qua",
    autoFixCardTitle: "Đề xuất sửa tự động",
    autoFixCardSummary: (rules, repeats) =>
      `Phát hiện ${rules} chỗ khớp quy tắc đã duyệt và ${repeats} cụm từ bị lặp do ASR.`,
    autoFixCardEmpty:
      "Mở bảng Auto-Fix để xem quy trình tự động sửa từ góp ý của Yogi.",
    autoFixCardBtn: "Mở công cụ Auto-Fix",

    autoFixIntroTitle:
      "Cơ chế sửa tự động an toàn (không làm hỏng văn bản Miến)",
    autoFixIntroPrefix: "Thay vì cho AI sửa đè mù quáng, nên kết hợp 3 lớp: ",
    autoFixIntroLayer1: "Sửa quy tắc chính xác",
    autoFixIntroLayer2: "Dọn cụm lặp ASR",
    autoFixIntroLayer3: "Gemini học từ JSONL & tạo PR",
    pipelineSteps: [
      {
        title: "1. Yogi bôi đen & góp ý",
        body: "Nghe đối chiếu, bôi đen cụm từ sai, gõ từ đúng và để lại ghi chú kiểu Word Suggestion.",
      },
      {
        title: "2. Đồng thuận & nhân rộng",
        body: "Khi từ sửa được duyệt (hoặc >= 2 yogi đồng ý), hệ thống biến thành quy tắc chính xác để quét toàn bộ bài.",
      },
      {
        title: "3. Gemini batch pass (AI)",
        body: "Xuất training/burmese_corrections.jsonl nạp ngược cho Gemini rà soát ngữ cảnh & đồng âm trên các bài tiếng Miến.",
      },
      {
        title: "4. Gộp 1 Pull Request",
        body: "Duyệt bảng Diff [P001] trước/sau rồi tạo 1 PR tự động về nhánh chỉnh sửa — an toàn tuyệt đối.",
      },
    ],
    sectionATitle: (c) => `A. Áp dụng tự động từ quy tắc đã duyệt (${c})`,
    sectionADesc:
      "Quét toàn bộ bài để tìm các đoạn khác chứa cùng lỗi mà Yogi đã sửa và duyệt.",
    applyAllRulesBtn: (c) => `Tự động áp dụng tất cả (${c})`,
    sectionAEmpty:
      "Hiện chưa còn vị trí nào khớp quy tắc đã duyệt trong bài này. Hãy duyệt thêm gợi ý (Áp dụng) ở tab Bản thảo & Gợi ý để hệ thống học quy tắc mới.",
    sectionBTitle: (c) => `B. Dò tự động cụm từ lặp đôi do ASR (${c})`,
    sectionBDesc:
      "Các bài tụng lặp lại câu thường bị ASR ghi nhân đôi liên tiếp.",
    queueRepeatsBtn: "Đưa vào gợi ý chờ duyệt",
    cleanAllRepeatsBtn: "Xóa lặp tất cả",
    sectionBEmpty:
      "Không còn cụm từ nào lặp đôi liên tiếp trong bản nháp hiện tại.",
  },

  en: {
    backToLibrary: "Library",
    breadcrumbAria: "Editing navigation",
    portalName: "Burmese Editing",
    languageSwitchAria: "Interface language",
    shareLink: "Share link",
    linkCopied: "Link copied",
    closeNoticeAria: "Dismiss notification",

    selectorAria: "Select lineage, Sayadaw, and Burmese discourse to proofread",
    stepLineageLabel: "1. Lineage",
    stepLineageAria: "Select lineage",
    allLineagesOption: (c) => `All lineages (${c})`,
    stepSayadawLabel: "2. Sayadaw",
    stepSayadawAria: "Select Sayadaw",
    selectLineageFirst: "Select a lineage first",
    selectSayadawOption: (c) => `Select Sayadaw (${c})`,
    stepDiscourseLabel: "3. Burmese Discourse",
    stepDiscourseAria: "Select discourse",
    selectSayadawFirst: "Select a Sayadaw first",
    selectDiscourseOption: (c) => `Select discourse (${c})`,
    unresolvedRouteNotice:
      "This path was not found in the current archive — please pick a Lineage, Sayadaw, or Discourse above.",

    heroTitle: "Burmese Transcript Editing Portal",
    heroSubtitle:
      "Choose a Lineage, Sayadaw, and Discourse from the shared archive to listen on the left and highlight Word-style corrections with comments on the right.",
    openDemoBtn: "Open U Kelasa Sample",
    emptyCatalog: "No discourses with Burmese transcripts are available yet.",
    sayadawCount: (c) => `${c} Sayadaw${c === 1 ? "" : "s"}`,
    burmeseTalkCount: (c) => `${c} Burmese talks`,
    viewSayadawsCta: (c) => `View Sayadaws (${c})`,
    defaultLineageDesc: (name) =>
      `Burmese discourses from ${name} ready for audio comparison and proofreading.`,

    lineageBadge: (c) => `Lineage · ${c} Burmese talks`,
    level2Subtitle:
      "Select a Sayadaw to browse Burmese transcripts ready for listening and review.",
    burmeseTextCount: (c) => `${c} Burmese transcripts`,
    openTalkListCta: "Open discourse list",

    sayadawBadge: (lin, c) => `${lin} · ${c} Burmese talks`,
    level3Subtitle:
      "Click a discourse to open the split Audio player (left) & Word-style Suggestion editor (right).",
    demoReadyTag: "· sample ready",
    audioAvailableTag: "· audio available",
    suggestionCount: (c) => `${c} suggestion${c === 1 ? "" : "s"}`,
    openEditorCta: "Open editor",

    segmentsCountLabel: (c, saved) =>
      saved ? `${c} segments (saved locally)` : `${c} segments`,
    restoreOriginalBtn: "Restore original",
    tabEditor: (c) => `Draft & Suggestions (${c})`,
    tabAutoFix: (c) => `Auto-Fix (${c})`,
    tabExport: (c) => `Export JSONL / PR Diff (${c})`,
    loadingDraft: "Loading Burmese transcript...",
    loadErrorNotice: "Could not load the Burmese transcript for this discourse.",

    guidancePrefix: "Highlight any Burmese phrase to add a ",
    guidanceStrong: "correction + comment",
    guidanceSuffix: " just like Word.",
    hideTrackChanges: "Hide strikethroughs (clean view)",
    showTrackChanges: "Show Track Changes",
    uncertainSpeaker: "Uncertain speaker",
    suggestEditBtn: "Suggest edit",

    composerTitle: (anchor) => `Add edit suggestion at [${anchor}]`,
    closeComposerAria: "Close suggestion composer",
    wrongTextLabel: "Original / misheard Burmese text",
    wrongTextPlaceholder: "Highlight or paste the misheard text...",
    rightTextLabel: "Suggested Burmese correction",
    rightTextPlaceholder: "Type the accurate Burmese wording...",
    commentLabel: "Comment / note for reviewers (Word-style comment)",
    commentPlaceholder:
      "Example: Sayadaw pronounced this Pāli term around 01:12; ASR misheard the initial consonant...",
    categoryLabel: "Error type",
    authorLabel: "Reviewer name",
    promoteRuleLabel: "Promote as an auto-fix rule across this talk",
    cancelBtn: "Cancel",
    submitSuggestionBtn: "Submit suggestion",

    statusPending: "Pending",
    statusAccepted: "Accepted",
    statusRejected: "Dismissed",
    acceptBtn: "Accept",
    rejectBtn: "Dismiss",
    reopenBtn: "Reopen",
    deleteSuggestionAria: "Delete suggestion",
    errorCategories: {
      spelling: "Burmese spelling",
      pali_loanword: "Pāli term",
      homophone: "Misheard / homophone",
      asr_repetition: "ASR repetition",
      punctuation: "Punctuation",
      missing_phrase: "Missing phrase",
    },

    exportTxtTitle: "1. Download edited Burmese transcript (.txt)",
    exportTxtDesc:
      "Preserves every [P001] [Speaker ...] tag or [MM:SS] timestamp verbatim.",
    exportTxtBtn: "Download *_burm.txt",
    exportJsonlTitle:
      "2. Gemini training dataset (training/burmese_corrections.jsonl)",
    exportJsonlDesc:
      "Contains no email or personal data — ready to feed into the repository auto-correction prompt.",
    copyJsonlBtn: "Copy JSONL",
    copiedBtn: "Copied",
    downloadJsonlBtn: "Download .jsonl",
    emptyJsonlComment: "// No suggestions yet to export as JSONL.",
    exportDiffTitle: (c) =>
      `3. Pull Request Diff preview (${c} modified segment${c === 1 ? "" : "s"})`,
    emptyDiffNotice:
      'No segments differ from the original yet. Click “Accept” on a suggestion or run “Auto-Fix”.',

    toastSuggestionAdded: (anchor) => `Added suggestion at [${anchor}].`,
    toastSuggestionAccepted: (anchor) => `Accepted suggestion at [${anchor}].`,
    toastSuggestionRejected: (anchor) => `Dismissed suggestion at [${anchor}].`,
    toastSingleAutoFixed: (anchor) => `Auto-fixed segment [${anchor}].`,
    toastBatchRuleApplied: (c) => `Auto-fixed ${c} rule match${c === 1 ? "" : "es"}.`,
    toastRepeatsQueued: (c) =>
      `Created ${c} pending repetition suggestions for review.`,
    toastRepeatsCleaned: (c) => `Cleaned ${c} ASR duplicate phrases.`,
    toastRestoredOriginal: "Restored original Burmese draft.",
    toastCopyFailed: "Could not copy automatically — please copy manually.",
    autoRuleComment: "Auto-applied from an accepted consensus rule.",
    autoRepeatDetectComment:
      "Auto-detected adjacent duplicated Burmese phrase from ASR.",
    autoRepeatCleanComment: "Auto-cleaned adjacent ASR repetition.",

    audioRailTitle: "Reference Audio",
    audioSourceArchiveMyayZin: "Archive.org · MyayZin Audio",
    audioSourceLibrary: "Original archive audio",
    audioSourceCustom: "Custom audio source",
    audioScrubberAria: "Audio progress scrubber",
    audioSkipBackAria: "Rewind 5 seconds",
    audioSkipForwardAria: "Forward 5 seconds",
    audioPauseAria: "Pause",
    audioPlayAria: "Play audio",
    audioSpeedLabel: "Playback speed",
    audioMissingNotice:
      "No Archive.org audio is linked to this draft yet. Load a local MP3/WAV file to listen while editing.",
    audioLoadLocalBtn: "Load local audio",
    audioPasteLinkBtn: "Paste link",
    audioAttachBtn: "Attach",
    audioPlayError: "Could not play audio from this source.",
    audioUrlInvalidError: "Please enter an audio URL starting with https://",
    audioStreamError:
      "Unable to stream this audio URL directly. Check the link or choose a local MP3 file.",
    summaryTitle: "Suggestion Summary",
    summaryAll: "All",
    summaryPending: "Pending",
    summaryAccepted: "Accepted",
    summaryRejected: "Dismissed",
    autoFixCardTitle: "Auto-Fix Opportunities",
    autoFixCardSummary: (rules, repeats) =>
      `Detected ${rules} accepted-rule match${rules === 1 ? "" : "es"} and ${repeats} ASR duplicate phrase${repeats === 1 ? "" : "s"}.`,
    autoFixCardEmpty:
      "Open the Auto-Fix panel to review the safe automation workflow.",
    autoFixCardBtn: "Open Auto-Fix",

    autoFixIntroTitle:
      "Safe Auto-Fix Pipeline (without corrupting Burmese text)",
    autoFixIntroPrefix:
      "Instead of letting AI blindly overwrite transcripts, combine 3 safe layers: ",
    autoFixIntroLayer1: "Exact rule propagation",
    autoFixIntroLayer2: "ASR repetition cleanup",
    autoFixIntroLayer3: "Gemini JSONL batch pass & PR",
    pipelineSteps: [
      {
        title: "1. Yogi highlights & comments",
        body: "Listen alongside the transcript, highlight misheard Burmese phrases, type corrections, and add Word-style notes.",
      },
      {
        title: "2. Consensus & rule propagation",
        body: "Once a correction is accepted (or confirmed by reviewers), it becomes an exact rule to scan the rest of the talk.",
      },
      {
        title: "3. Gemini batch pass (AI)",
        body: "Export training/burmese_corrections.jsonl so Gemini learns context & homophone patterns across Burmese talks.",
      },
      {
        title: "4. Single Pull Request review",
        body: "Inspect the [P001] before/after diff table and merge everything cleanly in one PR.",
      },
    ],
    sectionATitle: (c) => `A. Auto-apply accepted exact rules (${c})`,
    sectionADesc:
      "Scans the entire talk for other segments containing the same misheard phrase already accepted by reviewers.",
    applyAllRulesBtn: (c) => `Auto-apply all (${c})`,
    sectionAEmpty:
      "No remaining rule matches in this talk. Accept more suggestions in the Draft & Suggestions tab to mine new rules.",
    sectionBTitle: (c) => `B. Auto-detect adjacent ASR repetitions (${c})`,
    sectionBDesc:
      "Call-and-response chanting passages are often duplicated back-to-back by ASR.",
    queueRepeatsBtn: "Queue as pending suggestions",
    cleanAllRepeatsBtn: "Clean all duplicates",
    sectionBEmpty: "No adjacent duplicated phrases remain in this draft.",
  },

  my: {
    backToLibrary: "စာကြည့်တိုက်",
    breadcrumbAria: "တည်းဖြတ်မှု လမ်းကြောင်း",
    portalName: "မြန်မာစာ တည်းဖြတ်ရန်",
    languageSwitchAria: "မျက်နှာပြင် ဘာသာစကား",
    shareLink: "လင့်ခ်မျှဝေရန်",
    linkCopied: "လင့်ခ်ကူးယူပြီး",
    closeNoticeAria: "အသိပေးချက်ပိတ်ရန်",

    selectorAria: "တည်းဖြတ်ရန် သာသနာ့လမ်းစဉ်၊ ဆရာတော် နှင့် တရားတော် ရွေးချယ်ရန်",
    stepLineageLabel: "၁။ သာသနာ့လမ်းစဉ်",
    stepLineageAria: "သာသနာ့လမ်းစဉ် ရွေးချယ်ရန်",
    allLineagesOption: (c) => `လမ်းစဉ်အားလုံး (${c})`,
    stepSayadawLabel: "၂။ ဆရာတော် (Sayadaw)",
    stepSayadawAria: "ဆရာတော် ရွေးချယ်ရန်",
    selectLineageFirst: "လမ်းစဉ်အရင်ရွေးပါ",
    selectSayadawOption: (c) => `ဆရာတော် ရွေးချယ်ရန် (${c})`,
    stepDiscourseLabel: "၃။ မြန်မာတရားတော်",
    stepDiscourseAria: "တရားတော် ရွေးချယ်ရန်",
    selectSayadawFirst: "ဆရာတော်အရင်ရွေးပါ",
    selectDiscourseOption: (c) => `တရားတော် ရွေးချယ်ရန် (${c})`,
    unresolvedRouteNotice:
      "လက်ရှိစာရင်းတွင် ဤလမ်းကြောင်းကို မတွေ့ပါ — အထက်မှ လမ်းစဉ်၊ ဆရာတော် သို့မဟုတ် တရားတော်ကို ပြန်ရွေးချယ်ပါ။",

    heroTitle: "မြန်မာစာသား တည်းဖြတ်ရေးစင်တာ",
    heroSubtitle:
      "ဘယ်ဘက်တွင် တရားတော်အသံဖိုင်ကို နားထောင်ပြီး ညာဘက်တွင် Word ကဲ့သို့ အမှားများကို ရွေးချယ်မှတ်ချက်ပေးနိုင်ရန် လမ်းစဉ်၊ ဆရာတော်နှင့် တရားတော်ကို ရွေးချယ်ပါ။",
    openDemoBtn: "U Kelasa နမူနာဖွင့်ရန်",
    emptyCatalog: "မြန်မာစာသားပါရှိသော တရားတော်များ မရှိသေးပါ။",
    sayadawCount: (c) => `ဆရာတော် ${c} ပါး`,
    burmeseTalkCount: (c) => `မြန်မာတရားတော် ${c} ပုဒ်`,
    viewSayadawsCta: (c) => `ဆရာတော်များ ကြည့်ရန် (${c})`,
    defaultLineageDesc: (name) =>
      `${name} မှ မြန်မာတရားတော်များကို အသံဖိုင်နှင့် တိုက်ဆိုင်စစ်ဆေး တည်းဖြတ်နိုင်ပါသည်။`,

    lineageBadge: (c) => `သာသနာ့လမ်းစဉ် · မြန်မာတရားတော် ${c} ပုဒ်`,
    level2Subtitle:
      "နားထောင်စစ်ဆေးပြီး အကြံပြုတည်းဖြတ်လိုသော ဆရာတော်ကို ရွေးချယ်ပါ။",
    burmeseTextCount: (c) => `မြန်မာစာသား ${c} ပုဒ်`,
    openTalkListCta: "တရားတော်စာရင်း ဖွင့်ရန်",

    sayadawBadge: (lin, c) => `${lin} · မြန်မာတရားတော် ${c} ပုဒ်`,
    level3Subtitle:
      "ဘယ်ဘက်အသံဖိုင်နှင့် ညာဘက် Word ပုံစံ တည်းဖြတ်ရန် တရားတော်တစ်ပုဒ်ကို နှိပ်ပါ။",
    demoReadyTag: "· နမူနာအဆင်သင့်",
    audioAvailableTag: "· အသံဖိုင်ပါရှိ",
    suggestionCount: (c) => `အကြံပြုချက် ${c} ခု`,
    openEditorCta: "တည်းဖြတ်ရန် ဖွင့်ပါ",

    segmentsCountLabel: (c, saved) =>
      saved ? `အပိုဒ် ${c} ပိုဒ် (စက်ထဲသိမ်းပြီး)` : `အပိုဒ် ${c} ပိုဒ်`,
    restoreOriginalBtn: "မူရင်းအတိုင်း ပြန်ထားရန်",
    tabEditor: (c) => `စာမူနှင့် အကြံပြုချက် (${c})`,
    tabAutoFix: (c) => `အလိုအလျောက် ပြင်ဆင်ရန် (${c})`,
    tabExport: (c) => `JSONL / PR Diff ထုတ်ရန် (${c})`,
    loadingDraft: "မြန်မာစာမူကို ဖွင့်နေပါသည်...",
    loadErrorNotice: "ဤတရားတော်၏ မြန်မာစာသားကို ဖွင့်၍မရပါ။",

    guidancePrefix: "Word ကဲ့သို့ ",
    guidanceStrong: "ပြင်ဆင်ချက်နှင့် မှတ်ချက်",
    guidanceSuffix: " ထည့်ရန် မြန်မာစကားစုတစ်ခုကို ဆွဲရွေးပါ။",
    hideTrackChanges: "မျဉ်းခြစ်များ ဖျောက်ရန် (စာသားသန့်)",
    showTrackChanges: "ပြင်ဆင်ချက်များ ပြရန် (Track Changes)",
    uncertainSpeaker: "ဟောကြားသူ မသေချာ",
    suggestEditBtn: "ပြင်ဆင်ရန် အကြံပြု",

    composerTitle: (anchor) => `[${anchor}] တွင် ပြင်ဆင်ချက် အကြံပြုရန်`,
    closeComposerAria: "အကြံပြုအကွက် ပိတ်ရန်",
    wrongTextLabel: "မှားနေသော မြန်မာစကားစု",
    wrongTextPlaceholder: "မှားနေသောစကားစုကို ရွေးပါ သို့မဟုတ် ကူးထည့်ပါ...",
    rightTextLabel: "အမှန်ပြင်ဆင်ရန် စကားစု",
    rightTextPlaceholder: "မှန်ကန်သော မြန်မာစာသားကို ရိုက်ထည့်ပါ...",
    commentLabel: "စိစစ်သူအတွက် မှတ်ချက် (Word Comment ကဲ့သို့)",
    commentPlaceholder:
      "ဥပမာ - ၀၁:၁၂ တွင် ဆရာတော်ဟောသော ပါဠိဝေါဟာရကို ASR က အသံမှားဖမ်းထားသည်...",
    categoryLabel: "အမှားအမျိုးအစား",
    authorLabel: "အကြံပြုသူ အမည်",
    promoteRuleLabel: "ဤတရားတော်တစ်ပုဒ်လုံးအတွက် အလိုအလျောက် စည်းမျဉ်းအဖြစ် သုံးရန်",
    cancelBtn: "ပယ်ဖျက်ရန်",
    submitSuggestionBtn: "အကြံပြုချက် ပေးပို့ရန်",

    statusPending: "စိစစ်ရန်ကျန်",
    statusAccepted: "အတည်ပြုပြီး",
    statusRejected: "ကျော်သွားပြီး",
    acceptBtn: "အတည်ပြု",
    rejectBtn: "ကျော်ရန်",
    reopenBtn: "ပြန်ဖွင့်ရန်",
    deleteSuggestionAria: "အကြံပြုချက် ဖျက်ရန်",
    errorCategories: {
      spelling: "မြန်မာစာလုံးပေါင်း",
      pali_loanword: "ပါဠိဝေါဟာရ",
      homophone: "အသံတူ / နားကြားမှား",
      asr_repetition: "ASR စကားလုံးထပ်ခြင်း",
      punctuation: "ပုဒ်ဖြတ်ပုဒ်ရပ်",
      missing_phrase: "စကားစု ကျန်နေခြင်း",
    },

    exportTxtTitle: "၁။ ပြင်ဆင်ပြီး မြန်မာစာမူ ဒေါင်းလုဒ်ရယူရန် (.txt)",
    exportTxtDesc:
      "[P001] [Speaker ...] သို့မဟုတ် [MM:SS] အချိန်မှတ်တမ်းအားလုံးကို မူလအတိုင်း ထိန်းသိမ်းထားသည်။",
    exportTxtBtn: "*_burm.txt ဒေါင်းလုဒ်",
    exportJsonlTitle:
      "၂။ Gemini လေ့ကျင့်ရေးဒေတာ (training/burmese_corrections.jsonl)",
    exportJsonlDesc:
      "အီးမေးလ်နှင့် ကိုယ်ရေးအချက်အလက် မပါဝင်ပါ — အလိုအလျောက်ပြင်ဆင်မှု prompt ထဲသို့ တိုက်ရိုက်ထည့်သွင်းနိုင်သည်။",
    copyJsonlBtn: "JSONL ကူးယူရန်",
    copiedBtn: "ကူးယူပြီး",
    downloadJsonlBtn: ".jsonl ဒေါင်းလုဒ်",
    emptyJsonlComment: "// JSONL ထုတ်ရန် အကြံပြုချက် မရှိသေးပါ။",
    exportDiffTitle: (c) =>
      `၃။ Pull Request မတင်မီ Diff ကြိုတင်ကြည့်ရှုရန် (ပြောင်းလဲထားသော အပိုဒ် ${c} ပိုဒ်)`,
    emptyDiffNotice:
      "မူရင်းစာသားနှင့် ကွဲလွဲချက် မရှိသေးပါ။ အကြံပြုချက်တစ်ခုကို “အတည်ပြု” နှိပ်ပါ သို့မဟုတ် “အလိုအလျောက် ပြင်ဆင်ရန်” ကို သုံးပါ။",

    toastSuggestionAdded: (anchor) => `[${anchor}] တွင် အကြံပြုချက် ထည့်သွင်းပြီးပါပြီ။`,
    toastSuggestionAccepted: (anchor) => `[${anchor}] မှ အကြံပြုချက်ကို အတည်ပြုပြီးပါပြီ။`,
    toastSuggestionRejected: (anchor) => `[${anchor}] မှ အကြံပြုချက်ကို ကျော်သွားပြီးပါပြီ။`,
    toastSingleAutoFixed: (anchor) => `[${anchor}] ကို အလိုအလျောက် ပြင်ဆင်ပြီးပါပြီ။`,
    toastBatchRuleApplied: (c) => `စည်းမျဉ်းနှင့်ကိုက်ညီသော နေရာ ${c} ခုကို အလိုအလျောက် ပြင်ဆင်ပြီးပါပြီ။`,
    toastRepeatsQueued: (c) => `ပြန်လည်စိစစ်ရန် ထပ်နေသောစကားစု အကြံပြုချက် ${c} ခု ဖန်တီးပြီးပါပြီ။`,
    toastRepeatsCleaned: (c) => `ASR ထပ်နေသော စကားစု ${c} ခုကို ရှင်းလင်းပြီးပါပြီ။`,
    toastRestoredOriginal: "မူရင်း မြန်မာစာမူအတိုင်း ပြန်လည်ထားရှိပြီးပါပြီ။",
    toastCopyFailed: "အလိုအလျောက် ကူးယူ၍မရပါ — ကိုယ်တိုင်ရွေးချယ်ကူးယူပါ။",
    autoRuleComment: "အတည်ပြုပြီး စည်းမျဉ်းမှ အလိုအလျောက် ပြင်ဆင်ထားသည်။",
    autoRepeatDetectComment: "ASR ကြောင့် ဆက်တိုက်ထပ်နေသော မြန်မာစကားစုကို အလိုအလျောက် တွေ့ရှိသည်။",
    autoRepeatCleanComment: "ASR ကြောင့် ထပ်နေသော စကားစုကို အလိုအလျောက် ရှင်းလင်းထားသည်။",

    audioRailTitle: "တိုက်ဆိုင်နားထောင်ရန် အသံဖိုင်",
    audioSourceArchiveMyayZin: "Archive.org · MyayZin အသံဖိုင်",
    audioSourceLibrary: "စာကြည့်တိုက် မူရင်းအသံဖိုင်",
    audioSourceCustom: "ကိုယ်ပိုင် အသံဖိုင်လင့်ခ်",
    audioScrubberAria: "အသံဖိုင် ရွှေ့ရန်ဘား",
    audioSkipBackAria: "၅ စက္ကန့် နောက်ပြန်ရစ်ရန်",
    audioSkipForwardAria: "၅ စက္ကန့် ရှေ့ကျော်ရန်",
    audioPauseAria: "ခေတ္တရပ်ရန်",
    audioPlayAria: "အသံဖွင့်ရန်",
    audioSpeedLabel: "ဖွင့်နှုန်း",
    audioMissingNotice:
      "ဤစာမူတွင် Archive.org အသံဖိုင် မချိတ်ဆက်ရသေးပါ။ တိုက်ဆိုင်နားထောင်ရန် စက်ထဲမှ MP3/WAV ဖိုင်ကို ရွေးဖွင့်နိုင်ပါသည်။",
    audioLoadLocalBtn: "စက်ထဲမှ MP3 ရွေးရန်",
    audioPasteLinkBtn: "လင့်ခ်ထည့်ရန်",
    audioAttachBtn: "ချိတ်ဆက်",
    audioPlayError: "ဤအရင်းအမြစ်မှ အသံဖွင့်၍မရပါ။",
    audioUrlInvalidError: "https:// ဖြင့်စသော အသံဖိုင်လင့်ခ်ကို ထည့်သွင်းပါ။",
    audioStreamError:
      "ဤအသံဖိုင်လင့်ခ်ကို တိုက်ရိုက်ဖွင့်၍မရပါ။ လင့်ခ်ကိုစစ်ဆေးပါ သို့မဟုတ် စက်ထဲမှ MP3 ဖိုင်ကို ရွေးပါ။",
    summaryTitle: "ပြင်ဆင်ချက် အနှစ်ချုပ်",
    summaryAll: "အားလုံး",
    summaryPending: "စိစစ်ရန်ကျန်",
    summaryAccepted: "အတည်ပြုပြီး",
    summaryRejected: "ကျော်သွားပြီး",
    autoFixCardTitle: "အလိုအလျောက် ပြင်ဆင်နိုင်ချက်များ",
    autoFixCardSummary: (rules, repeats) =>
      `အတည်ပြုပြီးစည်းမျဉ်းနှင့် ကိုက်ညီမှု ${rules} ခုနှင့် ASR ထပ်နေသော စကားစု ${repeats} ခု တွေ့ရှိသည်။`,
    autoFixCardEmpty:
      "ယောဂီများ၏ အကြံပြုချက်မှတစ်ဆင့် လုံခြုံစွာ အလိုအလျောက်ပြင်ဆင်ပုံကို Auto-Fix တွင် ကြည့်ရှုပါ။",
    autoFixCardBtn: "Auto-Fix ဖွင့်ရန်",

    autoFixIntroTitle:
      "မြန်မာစာသား မပျက်စီးဘဲ လုံခြုံစွာ အလိုအလျောက်ပြင်ဆင်ခြင်း",
    autoFixIntroPrefix:
      "AI ဖြင့် တိုက်ရိုက်ပြင်ခိုင်းမည့်အစား လုံခြုံသော အဆင့် ၃ ဆင့်ကို ပေါင်းစပ်အသုံးပြုပါသည် - ",
    autoFixIntroLayer1: "တိကျသော စည်းမျဉ်းဖြင့်ပြင်ခြင်း",
    autoFixIntroLayer2: "ASR ထပ်နေသော စကားစု ရှင်းလင်းခြင်း",
    autoFixIntroLayer3: "JSONL မှတစ်ဆင့် Gemini စစ်ဆေးပြီး PR တင်ခြင်း",
    pipelineSteps: [
      {
        title: "၁။ ယောဂီများ ရွေးချယ်မှတ်ချက်ပေးခြင်း",
        body: "အသံဖိုင်နားထောင်ပြီး မှားနေသော မြန်မာစကားစုကို ဆွဲရွေးကာ အမှန်နှင့် Word ပုံစံမှတ်ချက် ထည့်ပါ။",
      },
      {
        title: "၂။ အတည်ပြုပြီး တစ်ပုဒ်လုံးသို့ ဖြန့်ဝေခြင်း",
        body: "ပြင်ဆင်ချက်ကို အတည်ပြုပြီးသည်နှင့် တရားတော်တစ်ပုဒ်လုံးရှိ အလားတူအမှားများကို အလိုအလျောက် ရှာဖွေပြင်ဆင်ပေးသည်။",
      },
      {
        title: "၃။ Gemini စုပေါင်းစစ်ဆေးခြင်း (AI)",
        body: "training/burmese_corrections.jsonl ထုတ်ယူပြီး အခြားမြန်မာတရားတော်များတွင် အသံတူအမှားများကို Gemini ဖြင့် စစ်ဆေးနိုင်သည်။",
      },
      {
        title: "၄။ Pull Request တစ်ခုတည်းဖြင့် ပေါင်းစည်းခြင်း",
        body: "[P001] ရှေ့/နောက် Diff ဇယားကို စစ်ဆေးပြီးမှ PR တစ်ခုတည်းဖြင့် လုံခြုံစွာ ပေါင်းစည်းနိုင်သည်။",
      },
    ],
    sectionATitle: (c) => `က။ အတည်ပြုပြီး စည်းမျဉ်းများဖြင့် အလိုအလျောက်ပြင်ရန် (${c})`,
    sectionADesc:
      "ယောဂီများ အတည်ပြုထားပြီးသော အမှားမျိုး ကျန်အပိုဒ်များတွင် ပါဝင်မှုရှိမရှိ တစ်ပုဒ်လုံး စစ်ဆေးသည်။",
    applyAllRulesBtn: (c) => `အားလုံး အလိုအလျောက်ပြင်ရန် (${c})`,
    sectionAEmpty:
      "ဤတရားတော်တွင် အတည်ပြုပြီးစည်းမျဉ်းနှင့် ကိုက်ညီသောနေရာ မကျန်တော့ပါ။ စည်းမျဉ်းအသစ်များရရှိရန် စာမူတက်ဘ်တွင် အကြံပြုချက်များ ထပ်မံအတည်ပြုပါ။",
    sectionBTitle: (c) => `ခ။ ASR ကြောင့် ထပ်နေသော စကားစုများ ရှာဖွေရန် (${c})`,
    sectionBDesc:
      "တိုင်ပေးလိုက်ဆိုသော အပိုဒ်များတွင် ASR သည် စကားစုများကို ဆက်တိုက်နှစ်ခါ ထပ်ရေးမိတတ်သည်။",
    queueRepeatsBtn: "စိစစ်ရန် အကြံပြုချက်အဖြစ် ထည့်ရန်",
    cleanAllRepeatsBtn: "ထပ်နေသမျှ ရှင်းလင်းရန်",
    sectionBEmpty: "လက်ရှိစာမူတွင် ဆက်တိုက်ထပ်နေသော စကားစုများ မကျန်တော့ပါ။",
  },
};
