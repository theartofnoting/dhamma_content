export type SiteLocale = "vi" | "en" | "my";

export interface UiDictionary {
  brand: string;
  pageTitle: string;
  pageDescription: string;
  navDiscourses: string;
  navLineage: string;
  navTips: string;
  navEvents: string;
  navForms: string;
  navAdmin: string;
  heroKicker: string;
  heroTitle: string;
  heroSubtitle: string;
  heroImageCaption: string;
  heroBrowseDiscourses: string;
  heroViewSchedule: string;
  discoursesUnit: string;
  audioReadyUnit: string;
  lineagesUnit: string;
  activitiesUnit: string;
  syncAssets: string;
  searchPlaceholder: string;
  allFilter: string;
  filterAllLineages: string;
  filterAllSayadaws: string;
  filterAllLanguages: string;
  filterHasViet: string;
  filterHasEng: string;
  filterHasBurm: string;
  filterHasAudio: string;
  clearFilters: string;
  allDiscoursesBack: string;
  prevDiscourse: string;
  nextDiscourse: string;
  relatedDiscoursesTitle: string;
  langBurm: string;
  langEng: string;
  langViet: string;
  modeParallel: string;
  audioBurm: string;
  audioEng: string;
  audioViet: string;
  audioComingSoon: string;
  originalRecording: string;
  originalRecordingNote: string;
  originalRecordingOpen: string;
  indexedReadingNotice: string;
  indexedReadingTextOnlyNotice: string;
  indexedReadingRangeNotice: string;
  indexedReadingExcerptNotice: string;
  audioSectionLabel: string;
  readingSectionLabel: string;
  fallbackLangNotice: string;
  loadingArchive: string;
  loadingTranscript: string;
  emptySearch: string;
  emptyCatalog: string;
  retry: string;
  segmentsUnit: string;
  playingNow: string;
  downloadAudio: string;
  transcriptComingSoon: string;
  sayadawLabel: string;
  lineageLabel: string;
  unknownSayadaw: string;
  booksLabel: string;
  audioLabel: string;
  articlesLabel: string;
  hideDetails: string;
  viewAllBySayadaw: string;
  noBooksYet: string;
  noTipsYet: string;
  lineageSectionSubtitle: string;
  tipsSectionSubtitle: string;
  eventsSectionSubtitle: string;
  formsSectionSubtitle: string;
  viewList: string;
  viewCalendar: string;
  eventTypeRetreat: string;
  eventTypeSitting: string;
  eventTypeTalk: string;
  eventTypeStudy: string;
  weekdaysShort: [string, string, string, string, string, string, string];
  downloadIcs: string;
  addToGoogleCal: string;
  registerNow: string;
  noEventsYet: string;
  openExternalForm: string;
  formNotConfigured: string;
  footerLicense: string;
  footerAdminLink: string;
  adminBannerSignedIn: string;
  adminBannerOpen: string;
  adminBannerPublish: string;
  adminBannerLogout: string;
  homeDirectoryTitle: string;
  homeDirectorySubtitle: string;
  homeLatestTitle: string;
  homeViewAllDiscourses: string;
  homeShortcutDiscoursesDesc: string;
  homeShortcutLineageDesc: string;
  homeShortcutTipsDesc: string;
  homeShortcutEventsDesc: string;
  homeShortcutFormsDesc: string;
  homeOpenSection: string;
  practiceGuidesUnit: string;
  allPracticeBack: string;
  relatedPracticeTitle: string;
  practiceNotesHeading: string;
  practiceEmptyCatalog: string;
  formsUnit: string;
  paginationPrev: string;
  paginationNext: string;
  paginationShowing: string;
  paginationPageOf: string;
  backToTop: string;
  practiceTabGuides: string;
  practiceTabVisuals: string;
  practiceTabPali: string;
  visualKindInfographic: string;
  visualKindComic: string;
  visualOpenViewer: string;
  visualSummaryLabel: string;
  visualEmptyGallery: string;
  visualDownloadImage: string;
  visualDownloadPdf: string;
  visualImageUnavailable: string;
  visualZoomIn: string;
  visualZoomOut: string;
  visualZoomReset: string;
  visualClose: string;
  visualPanelUnit: string;
  generalLineageLabel: string;
  viewPracticeBySayadaw: string;
  viewEventsByLineage: string;
  viewFormsByLineage: string;
  audioLoadError: string;
  audioOpenOnDrive: string;
  navFavorites: string;
  navUtilities: string;
  utilitiesSectionSubtitle: string;
  favoritesSectionSubtitle: string;
  favoritesEmptyTitle: string;
  favoritesEmptyDesc: string;
  favoritesBrowseCta: string;
  favoritesTabSaved: string;
  favoritesTabWithNotes: string;
  favoritesAllItems: string;
  favoriteAdd: string;
  favoriteRemove: string;
  shareButton: string;
  shareCopied: string;
  shareShared: string;
  personalNoteLabel: string;
  personalNotePlaceholder: string;
  personalNoteSaved: string;
  personalNoteClear: string;
  personalNoteHasNote: string;
  notesBackupExport: string;
  notesBackupImport: string;
  notesBackupImported: string;
  notesBackupInvalid: string;
  homeShortcutFavoritesDesc: string;
  homeShortcutUtilitiesDesc: string;
  favoritesSavedUnit: string;
  notesUnit: string;
  playlistPlayAll: string;
  playlistPrevTrack: string;
  playlistNextTrack: string;
  playlistPreferredLang: string;
  playlistMoveUp: string;
  playlistMoveDown: string;
  playlistAudioReadyUnit: string;
  playlistNoAudioHint: string;
  favoritesTabAudio: string;
  playFilteredContinuous: string;
  openCurrentDiscourseHint: string;
  themeToLight: string;
  themeToDark: string;
  sortLabel: string;
  sortNumberAsc: string;
  sortNumberDesc: string;
  sortDateDesc: string;
  sortDateAsc: string;
  sortTitleAsc: string;
  lineageComingSoon: string;
  navMyLibrary: string;
  navPrivacy: string;
  backToList: string;
  continueListening: string;
  pauseAudio: string;
  playAudio: string;
  rewindTen: string;
  forwardTen: string;
  playbackSpeed: string;
  closePlayer: string;
  seekPosition: string;
  playModeNext: string;
  playModeLoop: string;
  playModeStop: string;
  timestampReadingHint: string;
  timestampHint: string;
  timestampLocked: string;
  condensedNotice: string;
  noteDeleted: string;
  undo: string;
  notesOnlyHeading: string;
  searchLoading: string;
  sortRecommended: string;
  lineagesComingSoon: string;
  pastEvents: string;
  eventStatusOpen: string;
  eventStatusUpcoming: string;
  eventStatusEnded: string;
  eventOnlineLink: string;
  noFormsYet: string;
}

export const UI_DICTIONARY: Record<SiteLocale, UiDictionary> = {
  vi: {
    brand: "Vipassanā Bhāvanā",
    pageTitle: "Vipassanā Bhāvanā — Pháp Thoại, Dòng Thiền & Sổ Tay Thực Hành",
    pageDescription:
      "Đọc và nghe Pháp thoại Theravāda ba ngôn ngữ (Việt, Anh, Miến Điện), khám phá Dòng thiền, Sổ tay thực hành, Lịch các hoạt động và Biểu mẫu.",
    navDiscourses: "Pháp thoại",
    navLineage: "Dòng thiền",
    navTips: "Sổ tay thực hành",
    navEvents: "Lịch các hoạt động",
    navForms: "Biểu mẫu",
    navAdmin: "Quản trị",
    heroKicker: "Thư viện Pháp bảo · Theravāda Vipassanā",
    heroTitle: "Pháp Thoại & Sổ Tay Thực Hành Minh Sát",
    heroSubtitle:
      "Đọc và lắng nghe Pháp thoại đối chiếu tiếng Việt, tiếng Anh và tiếng Miến Điện, tra cứu Dòng thiền, Sổ tay thực hành và Lịch các hoạt động cộng đồng.",
    heroImageCaption:
      "Lối thiền hành ngập tràn nắng sớm dưới bầu trời trong xanh và tán cây xanh mát tại thiền viện Myanmar.",
    heroBrowseDiscourses: "Tìm kiếm pháp thoại",
    heroViewSchedule: "Lịch các hoạt động",
    discoursesUnit: "pháp thoại",
    audioReadyUnit: "pháp âm",
    lineagesUnit: "dòng thiền",
    activitiesUnit: "hoạt động",
    syncAssets: "Làm mới",
    searchPlaceholder: "Tìm tên bài, chủ đề, từ khóa Pāli, Thiền sư hoặc nội dung...",
    allFilter: "Tất cả",
    filterAllLineages: "Tất cả dòng thiền",
    filterAllSayadaws: "Tất cả Thiền sư",
    filterAllLanguages: "Tất cả ngôn ngữ",
    filterHasViet: "Có tiếng Việt",
    filterHasEng: "Có tiếng Anh",
    filterHasBurm: "Có tiếng Miến",
    filterHasAudio: "Có pháp âm",
    clearFilters: "Xóa bộ lọc",
    allDiscoursesBack: "Tất cả Pháp thoại",
    prevDiscourse: "Bài trước",
    nextDiscourse: "Bài tiếp",
    relatedDiscoursesTitle: "Pháp thoại liên quan",
    langBurm: "Miến Điện",
    langEng: "Tiếng Anh",
    langViet: "Tiếng Việt",
    modeParallel: "Đối chiếu",
    audioBurm: "Pháp âm Miến Điện",
    audioEng: "Pháp âm Tiếng Anh",
    audioViet: "Pháp âm Tiếng Việt",
    audioComingSoon: "Chưa có",
    originalRecording: "Bản ghi gốc",
    originalRecordingNote: "Âm thanh gốc nhiều ngôn ngữ, chưa tách riêng hoặc đồng bộ với phần chữ.",
    originalRecordingOpen: "Mở bản ghi gốc",
    indexedReadingNotice: "Bản chữ đã rà từ nguồn lập chỉ mục, có thể chưa đầy đủ; bản chữ ngôn ngữ còn lại chưa có.",
    indexedReadingTextOnlyNotice: "Bản chữ đã rà từ nguồn lập chỉ mục, có thể chưa đầy đủ; bản chữ các ngôn ngữ còn lại và bản nghe chưa được phát hành.",
    indexedReadingRangeNotice: "Khoảng trích đoạn theo dữ liệu nguồn (xấp xỉ): {start}–{end} / {duration}. Chưa có phần {before} đầu và {after} cuối; một số câu chưa rõ có thể đã được lược bỏ. Chưa đối chiếu toàn bộ âm thanh hoặc đồng bộ mốc với lời đọc.",
    indexedReadingExcerptNotice: "Đây là bản trích đoạn: những phần đáng kể chưa xác minh được đã được lược bỏ. Không phải bản chép lời đầy đủ.",
    audioSectionLabel: "Nghe pháp âm",
    readingSectionLabel: "Ngôn ngữ văn bản",
    fallbackLangNotice:
      "Bài này chưa có bản ghi theo ngôn ngữ bạn chọn — đang hiển thị ngôn ngữ hiện có.",
    loadingArchive: "Đang tải thư viện Pháp thoại...",
    loadingTranscript: "Đang tải văn bản...",
    emptySearch: "Không tìm thấy Pháp thoại phù hợp với bộ lọc hiện tại.",
    emptyCatalog: "Chưa có tệp Pháp thoại nào trong thư mục assets.",
    retry: "Thử lại",
    segmentsUnit: "đoạn",
    playingNow: "Đang phát",
    downloadAudio: "Tải về",
    transcriptComingSoon:
      "Văn bản cho bài Pháp thoại này đang được cập nhật. Bạn có thể lắng nghe pháp âm ở phía trên.",
    sayadawLabel: "Thiền sư",
    lineageLabel: "Dòng thiền",
    unknownSayadaw: "Không có thông tin",
    booksLabel: "Sách",
    audioLabel: "Pháp âm",
    articlesLabel: "Bài viết",
    hideDetails: "Thu gọn",
    viewAllBySayadaw: "Xem tất cả Pháp thoại",
    noBooksYet: "Chưa có sách đính kèm.",
    noTipsYet: "Các ghi chú thực hành Minh Sát đang được biên soạn và sẽ sớm cập nhật.",
    lineageSectionSubtitle:
      "Khám phá các dòng thiền Theravāda, hồ sơ các vị Thiền sư cùng sách, pháp âm và bài viết tương ứng.",
    tipsSectionSubtitle:
      "Những ghi chú ngắn gọn, thiết thực hỗ trợ hành giả giữ chánh niệm trong thiền ngồi, thiền đi và đời sống hằng ngày.",
    eventsSectionSubtitle:
      "Theo dõi khóa thiền, giờ hành thiền chung và pháp đàm; lưu nhắc hẹn trực tiếp vào lịch cá nhân.",
    formsSectionSubtitle:
      "Đăng ký khóa thiền, gửi câu hỏi hành thiền cho Thiền sư hoặc đăng ký hộ trì cộng đồng.",
    viewList: "Danh sách",
    viewCalendar: "Lịch tháng",
    eventTypeRetreat: "Khóa thiền",
    eventTypeSitting: "Thiền nhóm",
    eventTypeTalk: "Pháp thoại",
    eventTypeStudy: "Học Pháp",
    weekdaysShort: ["CN", "T2", "T3", "T4", "T5", "T6", "T7"],
    downloadIcs: "Tải nhắc hẹn (.ics)",
    addToGoogleCal: "Google Calendar",
    registerNow: "Đi tới Biểu mẫu",
    noEventsYet: "Chưa có hoạt động nào được lên lịch.",
    openExternalForm: "Mở biểu mẫu trong tab mới",
    formNotConfigured:
      "Biểu mẫu này chưa được gắn liên kết Google Form. Quản trị viên có thể cấu hình tại trang Quản trị.",
    footerLicense: "Pháp thí miễn phí · CC BY-NC-SA 4.0",
    footerAdminLink: "Trang Quản trị",
    adminBannerSignedIn: "Đã đăng nhập Quản trị",
    adminBannerOpen: "Mở Quản trị",
    adminBannerPublish: "Lưu lên GitHub",
    adminBannerLogout: "Đăng xuất",
    homeDirectoryTitle: "Khám phá Thư viện Pháp bảo",
    homeDirectorySubtitle:
      "Chọn trực tiếp từng chuyên mục độc lập để đọc Pháp thoại, tìm hiểu Dòng thiền, tra cứu Sổ tay thực hành hoặc theo dõi Lịch sinh hoạt.",
    homeLatestTitle: "Pháp thoại gần đây",
    homeViewAllDiscourses: "Xem tất cả Pháp thoại",
    homeShortcutDiscoursesDesc:
      "Đọc và nghe Pháp thoại ba ngôn ngữ Việt, Anh, Miến kèm đối chiếu từng đoạn.",
    homeShortcutLineageDesc:
      "Hồ sơ các dòng thiền Theravāda, vị Thiền sư cùng sách và pháp âm liên quan.",
    homeShortcutTipsDesc:
      "Hướng dẫn thực hành Minh Sát ba ngôn ngữ kèm pháp âm hướng dẫn thiền.",
    homeShortcutEventsDesc:
      "Khóa thiền, giờ hành thiền nhóm và pháp đàm kèm nhắc hẹn lịch cá nhân.",
    homeShortcutFormsDesc:
      "Đăng ký khóa thiền, gửi câu hỏi hành thiền và tham gia hộ trì cộng đồng.",
    homeOpenSection: "Mở mục",
    practiceGuidesUnit: "bài hướng dẫn",
    allPracticeBack: "Quay lại Sổ tay thực hành",
    relatedPracticeTitle: "Hướng dẫn thực hành liên quan",
    practiceNotesHeading: "Ghi chú thực hành nhanh",
    practiceEmptyCatalog:
      "Chưa có bài hướng dẫn thực hành nào trong thư mục assets/practice.",
    formsUnit: "biểu mẫu",
    paginationPrev: "Trước",
    paginationNext: "Sau",
    paginationShowing: "Hiển thị",
    paginationPageOf: "Trang",
    backToTop: "Lên đầu trang",
    practiceTabGuides: "Bài đọc & Pháp âm",
    practiceTabVisuals: "Minh họa & Truyện ngắn",
    practiceTabPali: "Từ vựng Pāli",
    visualKindInfographic: "Infographic",
    visualKindComic: "Truyện ngắn minh họa",
    visualOpenViewer: "Xem minh họa",
    visualSummaryLabel: "Tóm tắt trực quan",
    visualEmptyGallery:
      "Chưa có hình minh họa hoặc truyện ngắn nào phù hợp. Quản trị viên có thể thêm trực tiếp trong mục Quản trị → Sổ tay thực hành.",
    visualDownloadImage: "Tải ảnh",
    visualDownloadPdf: "Tải bản PDF",
    visualImageUnavailable: "Đang đồng bộ hình minh họa",
    visualZoomIn: "Phóng to",
    visualZoomOut: "Thu nhỏ",
    visualZoomReset: "Vừa màn hình",
    visualClose: "Đóng",
    visualPanelUnit: "khung",
    generalLineageLabel: "Chung · Mọi dòng thiền",
    viewPracticeBySayadaw: "Sổ tay thực hành",
    viewEventsByLineage: "Lịch hoạt động",
    viewFormsByLineage: "Biểu mẫu",
    audioLoadError: "Không thể phát trực tiếp pháp âm này từ trình duyệt.",
    audioOpenOnDrive: "Mở trên Google Drive",
    navFavorites: "Danh sách ưa thích",
    navUtilities: "Tiện ích khác",
    utilitiesSectionSubtitle:
      "Theo dõi Lịch các hoạt động cộng đồng và gửi Biểu mẫu đăng ký khóa thiền, câu hỏi hành thiền trong cùng một không gian.",
    favoritesSectionSubtitle:
      "Playlist các bài Pháp thoại bạn yêu thích — nghe liên tiếp theo thứ tự tự sắp xếp kèm ghi chú hành thiền cá nhân lưu ngay trên thiết bị.",
    favoritesEmptyTitle: "Danh sách ưa thích (Playlist) đang trống",
    favoritesEmptyDesc:
      "Nhấn vào biểu tượng trái tim ở bất kỳ bài Pháp thoại hoặc Sổ tay thực hành nào để thêm vào Playlist nghe liên tiếp và lưu ghi chú riêng.",
    favoritesBrowseCta: "Khám phá Pháp thoại",
    favoritesTabSaved: "Tất cả trong Playlist",
    favoritesTabWithNotes: "Có ghi chú",
    favoritesAllItems: "Danh sách ưa thích",
    favoriteAdd: "Thêm vào danh sách ưa thích",
    favoriteRemove: "Bỏ khỏi danh sách ưa thích",
    shareButton: "Chia sẻ",
    shareCopied: "Đã sao chép",
    shareShared: "Đã chia sẻ",
    personalNoteLabel: "Ghi chú của thiền sinh",
    personalNotePlaceholder:
      "Ghi lại điểm tâm đắc, đoạn pháp cần nghe lại hoặc kinh nghiệm hành thiền của bạn...",
    personalNoteSaved: "Đã lưu tự động",
    personalNoteClear: "Xóa ghi chú",
    personalNoteHasNote: "Có ghi chú",
    notesBackupExport: "Sao lưu (.json)",
    notesBackupImport: "Khôi phục (.json)",
    notesBackupImported: "Đã gộp Danh sách ưa thích và ghi chú thành công.",
    notesBackupInvalid: "Tệp sao lưu không hợp lệ. Vui lòng chọn đúng tệp .json đã xuất.",
    homeShortcutFavoritesDesc:
      "Playlist Pháp thoại yêu thích nghe liên tiếp kèm ghi chú hành thiền cá nhân.",
    homeShortcutUtilitiesDesc:
      "Lịch các hoạt động, khóa thiền, giờ hành thiền nhóm và các biểu mẫu đăng ký.",
    favoritesSavedUnit: "bài trong danh sách",
    notesUnit: "ghi chú",
    playlistPlayAll: "Phát danh sách",
    playlistPrevTrack: "Bài trước trong danh sách",
    playlistNextTrack: "Bài tiếp theo",
    playlistPreferredLang: "Ưu tiên pháp âm",
    playlistMoveUp: "Đưa lên trước",
    playlistMoveDown: "Đưa xuống sau",
    playlistAudioReadyUnit: "bài có pháp âm",
    playlistNoAudioHint: "Bài này chưa có pháp âm — chỉ đọc văn bản.",
    favoritesTabAudio: "Có pháp âm",
    playFilteredContinuous: "Phát liên tục",
    openCurrentDiscourseHint: "Mở bài pháp thoại đang phát",
    themeToLight: "Chuyển sang nền trắng",
    themeToDark: "Chuyển sang nền nâu",
    sortLabel: "Sắp xếp",
    sortNumberAsc: "Thứ tự bài (1 → 9)",
    sortNumberDesc: "Thứ tự bài (9 → 1)",
    sortDateDesc: "Ngày giảng mới nhất",
    sortDateAsc: "Ngày giảng cũ nhất",
    sortTitleAsc: "Tên bài (A → Z)",
    lineageComingSoon: "Đang cập nhật",
    navMyLibrary: "Của tôi",
    navPrivacy: "Quyền riêng tư",
    backToList: "Quay lại danh sách",
    continueListening: "Nghe tiếp",
    pauseAudio: "Tạm dừng",
    playAudio: "Phát",
    rewindTen: "Lùi 10 giây",
    forwardTen: "Tới 10 giây",
    playbackSpeed: "Tốc độ phát",
    closePlayer: "Đóng trình phát",
    seekPosition: "Vị trí đang nghe",
    playModeNext: "Hết bài: phát bài tiếp theo",
    playModeLoop: "Hết bài: phát tiếp và lặp lại cả danh sách",
    playModeStop: "Hết bài: dừng lại",
    timestampReadingHint: "Mốc đã căn theo giọng đọc của từng ngôn ngữ. Bấm để nghe đúng đoạn tương ứng.",
    timestampHint: "Mốc giờ theo bản giảng tiếng Miến. Bấm vào mốc để nghe bản gốc từ chỗ đó.",
    timestampLocked: "Mốc giờ theo bản giảng tiếng Miến, không khớp với bản đọc bạn đang nghe nên tạm khóa.",
    condensedNotice: "Văn bản này ngắn hơn nhiều so với bài giảng gốc, có thể là bản tóm lược.",
    noteDeleted: "Đã xóa ghi chú.",
    undo: "Hoàn tác",
    notesOnlyHeading: "Ghi chú ngoài danh sách phát",
    searchLoading: "Đang tải thêm nội dung để tìm",
    sortRecommended: "Theo Thiền sư, ưu tiên bài có tiếng Việt",
    lineagesComingSoon: "Dòng thiền sắp có bài",
    pastEvents: "Hoạt động đã qua",
    eventStatusOpen: "Đang nhận đăng ký",
    eventStatusUpcoming: "Sắp diễn ra",
    eventStatusEnded: "Đã kết thúc",
    eventOnlineLink: "Mở liên kết trực tuyến",
    noFormsYet: "Hiện chưa có biểu mẫu nào đang mở.",
  },
  en: {
    brand: "Vipassanā Bhāvanā",
    pageTitle: "Vipassanā Bhāvanā — Discourses, Lineage & Practice Tips",
    pageDescription:
      "Read and listen to Theravāda Dhamma discourses in Vietnamese, English, and Burmese alongside practice tips, meditation lineages, and community activities.",
    navDiscourses: "Discourses",
    navLineage: "Lineage",
    navTips: "Practice tips",
    navEvents: "Activities schedule",
    navForms: "Forms",
    navAdmin: "Admin",
    heroKicker: "Dhamma Archive · Theravāda Vipassanā",
    heroTitle: "Dhamma Discourses & Meditation Practice",
    heroSubtitle:
      "Read and listen to Theravāda discourses across Vietnamese, English, and Burmese, explore meditation lineages, practice tips, and upcoming community activities.",
    heroImageCaption:
      "A sunlit walking path bathed in bright morning light under clear skies and lush greenery at a Myanmar Theravāda monastery.",
    heroBrowseDiscourses: "Search Discourses",
    heroViewSchedule: "Activities Schedule",
    discoursesUnit: "discourses",
    audioReadyUnit: "recordings",
    lineagesUnit: "lineages",
    activitiesUnit: "activities",
    syncAssets: "Refresh",
    searchPlaceholder: "Search titles, topics, Pāli terms, Sayadaw, or passages...",
    allFilter: "All",
    filterAllLineages: "All lineages",
    filterAllSayadaws: "All Sayadaws",
    filterAllLanguages: "All languages",
    filterHasViet: "Vietnamese text",
    filterHasEng: "English text",
    filterHasBurm: "Burmese text",
    filterHasAudio: "Audio ready",
    clearFilters: "Clear filters",
    allDiscoursesBack: "All Discourses",
    prevDiscourse: "Previous",
    nextDiscourse: "Next",
    relatedDiscoursesTitle: "Related Discourses",
    langBurm: "Burmese",
    langEng: "English",
    langViet: "Vietnamese",
    modeParallel: "Parallel",
    audioBurm: "Burmese Audio",
    audioEng: "English Audio",
    audioViet: "Vietnamese Audio",
    audioComingSoon: "Forthcoming",
    originalRecording: "Original recording",
    originalRecordingNote: "Original multilingual audio, not separated by language or synchronized with the transcript.",
    originalRecordingOpen: "Open original recording",
    indexedReadingNotice: "Reading text reviewed against the indexed source; it may be incomplete. Text in the other language(s) is not yet available.",
    indexedReadingTextOnlyNotice: "Reading text reviewed against the indexed source; it may be incomplete. Other language texts and audio have not been published.",
    indexedReadingRangeNotice: "Approximate source-clip range: {start}–{end} / {duration}. The first {before} and last {after} are not covered; unclear passages may have been omitted. Full audio and spoken-word timing have not been verified.",
    indexedReadingExcerptNotice: "This is an excerpt: substantial unresolved portions have been omitted. It is not a complete transcript.",
    audioSectionLabel: "Listen by language",
    readingSectionLabel: "Transcript language",
    fallbackLangNotice:
      "This discourse does not yet have a transcript in your selected language — showing an available language.",
    loadingArchive: "Loading Dhamma archive...",
    loadingTranscript: "Loading transcript...",
    emptySearch: "No discourses match your current search or filters.",
    emptyCatalog: "No discourse files were found in public/assets.",
    retry: "Retry",
    segmentsUnit: "segments",
    playingNow: "Playing",
    downloadAudio: "Download",
    transcriptComingSoon:
      "Transcripts for this discourse are forthcoming. You can listen to the available recording above.",
    sayadawLabel: "Sayadaw",
    lineageLabel: "Lineage",
    unknownSayadaw: "Unknown",
    booksLabel: "Books",
    audioLabel: "Audio",
    articlesLabel: "Articles",
    hideDetails: "Hide",
    viewAllBySayadaw: "View all discourses",
    noBooksYet: "No books linked yet.",
    noTipsYet: "Vipassanā practice notes are being prepared and will appear here soon.",
    lineageSectionSubtitle:
      "Explore Theravāda meditation lineages, Sayadaw profiles, and direct links to their books, audio recordings, and articles.",
    tipsSectionSubtitle:
      "Concise, practical noting notes supporting sitting, walking, and daily-life mindfulness.",
    eventsSectionSubtitle:
      "Follow group sittings, retreats, and Dhamma talks; export reminders directly to your calendar.",
    formsSectionSubtitle:
      "Register for courses, submit practice questions for Sayadaws, or offer volunteer support.",
    viewList: "List",
    viewCalendar: "Month",
    eventTypeRetreat: "Retreat Course",
    eventTypeSitting: "Group Sitting",
    eventTypeTalk: "Dhamma Talk",
    eventTypeStudy: "Study Circle",
    weekdaysShort: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
    downloadIcs: "Download Reminder (.ics)",
    addToGoogleCal: "Google Calendar",
    registerNow: "Open Form",
    noEventsYet: "No activities scheduled yet.",
    openExternalForm: "Open form in new tab",
    formNotConfigured:
      "No Google Form link is attached to this tab yet. Sign in to the Admin page to embed one.",
    footerLicense: "Offered freely · CC BY-NC-SA 4.0",
    footerAdminLink: "Admin",
    adminBannerSignedIn: "Signed in as Admin",
    adminBannerOpen: "Open Admin",
    adminBannerPublish: "Publish to GitHub",
    adminBannerLogout: "Sign Out",
    homeDirectoryTitle: "Explore the Dhamma Library",
    homeDirectorySubtitle:
      "Open each dedicated section directly to read discourses, study meditation lineages, follow practice guides, or browse upcoming activities.",
    homeLatestTitle: "Recent Discourses",
    homeViewAllDiscourses: "View all Discourses",
    homeShortcutDiscoursesDesc:
      "Read and listen to Theravāda discourses across Vietnamese, English, and Burmese.",
    homeShortcutLineageDesc:
      "Profiles of Theravāda meditation lineages, Sayadaws, books, and recordings.",
    homeShortcutTipsDesc:
      "Trilingual Vipassanā practice instructions with guided English, Vietnamese, and Burmese audio.",
    homeShortcutEventsDesc:
      "Retreats, group sittings, and Dhamma talks with calendar reminder export.",
    homeShortcutFormsDesc:
      "Course registration, practice questions for Sayadaws, and community support forms.",
    homeOpenSection: "Open section",
    practiceGuidesUnit: "practice guides",
    allPracticeBack: "Back to Practice Tips",
    relatedPracticeTitle: "Related Practice Guides",
    practiceNotesHeading: "Quick Practice Notes",
    practiceEmptyCatalog:
      "No practice guide files were found in public/assets/practice.",
    formsUnit: "forms",
    paginationPrev: "Previous",
    paginationNext: "Next",
    paginationShowing: "Showing",
    paginationPageOf: "Page",
    backToTop: "Back to top",
    practiceTabGuides: "Text & Audio Guides",
    practiceTabVisuals: "Infographics & Comics",
    practiceTabPali: "Pāli Study",
    visualKindInfographic: "Infographic",
    visualKindComic: "Short Comic",
    visualOpenViewer: "View illustration",
    visualSummaryLabel: "Visual Summary",
    visualEmptyGallery:
      "No infographics or short comics match this filter yet. Admins can add visual guides under Admin → Practice Guides.",
    visualDownloadImage: "Download",
    visualDownloadPdf: "Download PDF",
    visualImageUnavailable: "Illustration syncing",
    visualZoomIn: "Zoom in",
    visualZoomOut: "Zoom out",
    visualZoomReset: "Fit to screen",
    visualClose: "Close",
    visualPanelUnit: "panels",
    generalLineageLabel: "General · All Lineages",
    viewPracticeBySayadaw: "Practice Guides",
    viewEventsByLineage: "Activities",
    viewFormsByLineage: "Forms",
    audioLoadError: "Unable to stream this audio directly in the browser.",
    audioOpenOnDrive: "Open on Google Drive",
    navFavorites: "Playlist",
    navUtilities: "Other utilities",
    utilitiesSectionSubtitle:
      "Access the community Activities Schedule and registration or practice-question Forms in one organized place.",
    favoritesSectionSubtitle:
      "Your personal Dhamma Playlist — listen continuously in your own order with side-by-side meditation notes stored privately on this device.",
    favoritesEmptyTitle: "Your Favorites Playlist is empty",
    favoritesEmptyDesc:
      "Tap the heart icon on any discourse or practice guide to add it to your listening playlist and keep personal study notes alongside it.",
    favoritesBrowseCta: "Browse Discourses",
    favoritesTabSaved: "All in playlist",
    favoritesTabWithNotes: "With notes",
    favoritesAllItems: "Favorites Playlist",
    favoriteAdd: "Add to playlist",
    favoriteRemove: "Remove from playlist",
    shareButton: "Share",
    shareCopied: "Link copied",
    shareShared: "Shared",
    personalNoteLabel: "Personal meditation note",
    personalNotePlaceholder:
      "Write key takeaways, timestamps to revisit, or practice reflections...",
    personalNoteSaved: "Saved locally",
    personalNoteClear: "Clear note",
    personalNoteHasNote: "Has note",
    notesBackupExport: "Export (.json)",
    notesBackupImport: "Import (.json)",
    notesBackupImported: "Playlist and personal notes merged successfully.",
    notesBackupInvalid: "Invalid backup file. Please choose a valid exported .json file.",
    homeShortcutFavoritesDesc:
      "Play your favorite Dhamma discourses continuously with personal reflection notes.",
    homeShortcutUtilitiesDesc:
      "Community activities calendar, retreats, group sittings, and registration forms.",
    favoritesSavedUnit: "in playlist",
    notesUnit: "notes",
    playlistPlayAll: "Play playlist",
    playlistPrevTrack: "Previous track",
    playlistNextTrack: "Next track",
    playlistPreferredLang: "Preferred audio",
    playlistMoveUp: "Move up",
    playlistMoveDown: "Move down",
    playlistAudioReadyUnit: "with audio",
    playlistNoAudioHint: "Text only — no audio recording yet.",
    favoritesTabAudio: "Audio ready",
    playFilteredContinuous: "Play all",
    openCurrentDiscourseHint: "Open currently playing discourse",
    themeToLight: "Switch to the white theme",
    themeToDark: "Switch to the brown theme",
    sortLabel: "Sort",
    sortNumberAsc: "Order (1 → 9)",
    sortNumberDesc: "Order (9 → 1)",
    sortDateDesc: "Newest date first",
    sortDateAsc: "Oldest date first",
    sortTitleAsc: "Title (A → Z)",
    lineageComingSoon: "Updating soon",
    navMyLibrary: "My library",
    navPrivacy: "Privacy",
    backToList: "Back to list",
    continueListening: "Continue listening",
    pauseAudio: "Pause",
    playAudio: "Play",
    rewindTen: "Back 10 seconds",
    forwardTen: "Forward 10 seconds",
    playbackSpeed: "Playback speed",
    closePlayer: "Close player",
    seekPosition: "Playback position",
    playModeNext: "When finished: play the next talk",
    playModeLoop: "When finished: continue and repeat the whole list",
    playModeStop: "When finished: stop",
    timestampReadingHint: "Verified reading times follow each language’s audio. Select one to hear the matching passage.",
    timestampHint: "Times follow the original Burmese recording. Select one to hear the original from there.",
    timestampLocked: "Times follow the original Burmese recording. They do not match the reading you are hearing, so they are locked for now.",
    condensedNotice: "This text is much shorter than the original talk and may be a condensed version.",
    noteDeleted: "Note deleted.",
    undo: "Undo",
    notesOnlyHeading: "Notes outside the playlist",
    searchLoading: "Loading more transcripts to search",
    sortRecommended: "By teacher, English texts first",
    lineagesComingSoon: "Lineages in preparation",
    pastEvents: "Past activities",
    eventStatusOpen: "Registration open",
    eventStatusUpcoming: "Upcoming",
    eventStatusEnded: "Ended",
    eventOnlineLink: "Open online session link",
    noFormsYet: "No forms are open right now.",
  },
  my: {
    brand: "Vipassanā Bhāvanā",
    pageTitle: "Vipassanā Bhāvanā — တရားတော်များ၊ တရားအစဉ်အလာနှင့် ရှုမှတ်နည်းများ",
    pageDescription:
      "မြန်မာ၊ အင်္ဂလိပ်နှင့် ဗီယက်နမ် ဘာသာစကားသုံးမျိုးဖြင့် ထေရဝါဒ တရားတော်များ၊ ရှုမှတ်နည်းများနှင့် လှုပ်ရှားမှု အစီအစဉ်များ။",
    navDiscourses: "တရားတော်များ",
    navLineage: "တရားအစဉ်အလာ",
    navTips: "ရှုမှတ်နည်းများ",
    navEvents: "လှုပ်ရှားမှု အစီအစဉ်",
    navForms: "ဖောင်များ",
    navAdmin: "စီမံခန့်ခွဲရန်",
    heroKicker: "ဓမ္မစာကြည့်တိုက် · ထေရဝါဒ ဝိပဿနာ",
    heroTitle: "တရားတော်များနှင့် ဝိပဿနာ ရှုမှတ်နည်းများ",
    heroSubtitle:
      "မြန်မာ၊ အင်္ဂလိပ်နှင့် ဗီယက်နမ် တရားတော်များကို ဖတ်ရှုနားဆင်ပြီး တရားအစဉ်အလာ၊ ရှုမှတ်နည်းများနှင့် လှုပ်ရှားမှု အစီအစဉ်များကို လေ့လာနိုင်ပါသည်။",
    heroImageCaption:
      "မြန်မာနိုင်ငံ ထေရဝါဒ တရားရိပ်သာရှိ နံနက်ခင်း နေရောင်ခြည် လွှမ်းခြုံနေသော စိမ်းလန်းအေးချမ်းသည့် စင်္ကြံလမ်း။",
    heroBrowseDiscourses: "တရားတော်များ ရှာဖွေရန်",
    heroViewSchedule: "လှုပ်ရှားမှု အစီအစဉ်",
    discoursesUnit: "တရားတော်",
    audioReadyUnit: "အသံတရား",
    lineagesUnit: "တရားအစဉ်အလာ",
    activitiesUnit: "အစီအစဉ်",
    syncAssets: "ပြန်လည်ရယူရန်",
    searchPlaceholder: "ခေါင်းစဉ်၊ ဆရာတော်၊ ပါဠိဝေါဟာရ သို့မဟုတ် စာသားရှာရန်...",
    allFilter: "အားလုံး",
    filterAllLineages: "တရားအစဉ်အလာ အားလုံး",
    filterAllSayadaws: "ဆရာတော် အားလုံး",
    filterAllLanguages: "ဘာသာစကား အားလုံး",
    filterHasViet: "ဗီယက်နမ် စာသား",
    filterHasEng: "အင်္ဂလိပ် စာသား",
    filterHasBurm: "မြန်မာ စာသား",
    filterHasAudio: "အသံဖိုင်ရှိသည်",
    clearFilters: "စစ်ထုတ်မှု ဖယ်ရှားရန်",
    allDiscoursesBack: "တရားတော်အားလုံး",
    prevDiscourse: "ယခင်တရား",
    nextDiscourse: "နောက်တရား",
    relatedDiscoursesTitle: "ဆက်စပ် တရားတော်များ",
    langBurm: "မြန်မာ",
    langEng: "အင်္ဂလိပ်",
    langViet: "ဗီယက်နမ်",
    modeParallel: "ယှဉ်တွဲဖတ်ရန်",
    audioBurm: "မြန်မာ အသံတရား",
    audioEng: "အင်္ဂလိပ် အသံတရား",
    audioViet: "ဗီယက်နမ် အသံတရား",
    audioComingSoon: "မရှိသေးပါ",
    originalRecording: "မူရင်းအသံဖိုင်",
    originalRecordingNote: "ဘာသာစကားအလိုက် မခွဲရသေးသော၊ စာသားနှင့် မချိန်ညှိရသေးသော မူရင်းအသံဖိုင်။",
    originalRecordingOpen: "မူရင်းအသံဖိုင် ဖွင့်ရန်",
    indexedReadingNotice: "အညွှန်းပါ မူရင်းမှ စစ်ဆေးထားသော စာသားဖြစ်ပြီး မပြည့်စုံနိုင်သေးပါ။ အခြားဘာသာစကားဖြင့် စာသား မရရှိသေးပါ။",
    indexedReadingTextOnlyNotice: "အညွှန်းပါ မူရင်းမှ စစ်ဆေးထားသော စာသားဖြစ်ပြီး မပြည့်စုံနိုင်သေးပါ။ အခြားဘာသာစကားဖြင့် စာသားနှင့် အသံဖိုင်ကို မထုတ်ပြန်ရသေးပါ။",
    indexedReadingRangeNotice: "မူရင်းအသံအပိုင်း၏ ခန့်မှန်းအချိန် - {start}–{end} / {duration}။ အစပိုင်း {before} နှင့် အဆုံးပိုင်း {after} မပါဝင်သေးပါ။ မရှင်းလင်းသော စာပိုဒ်များကို ချန်လှပ်ထားနိုင်ပါသည်။ အသံဖိုင်အပြည့်အစုံနှင့် စကားပြောချိန်များကို မစစ်ဆေးရသေးပါ။",
    indexedReadingExcerptNotice: "ဤစာသားသည် ကောက်နုတ်ချက်ဖြစ်ပါသည်။ မစစ်ဆေးအတည်ပြုနိုင်သေးသော အကြောင်းအရာ အများအပြားကို ချန်လှပ်ထားပါသည်။ စကားပြောစာသား အပြည့်အစုံ မဟုတ်ပါ။",
    audioSectionLabel: "ဘာသာစကားအလိုက် နားဆင်ရန်",
    readingSectionLabel: "ဖတ်ရှုမည့် ဘာသာစကား",
    fallbackLangNotice:
      "ရွေးချယ်ထားသော ဘာသာစကားဖြင့် စာသားမရှိသေးပါ — ရရှိနိုင်သော ဘာသာစကားကို ပြသထားပါသည်။",
    loadingArchive: "တရားတော်စာရင်း ရယူနေသည်...",
    loadingTranscript: "စာသားရယူနေသည်...",
    emptySearch: "ရှာဖွေမှုနှင့် ကိုက်ညီသော တရားတော် မတွေ့ပါ။",
    emptyCatalog: "public/assets တွင် တရားတော်ဖိုင်များ မတွေ့သေးပါ။",
    retry: "ပြန်လည်ကြိုးစားရန်",
    segmentsUnit: "အပိုင်း",
    playingNow: "ဖွင့်နေသည်",
    downloadAudio: "ဒေါင်းလုဒ်",
    transcriptComingSoon:
      "ဤတရားတော်အတွက် စာသားမှတ်တမ်း မတင်ရသေးပါ။ အထက်ပါ အသံတရားကို နားဆင်နိုင်ပါသည်။",
    sayadawLabel: "ဆရာတော်",
    lineageLabel: "တရားအစဉ်အလာ",
    unknownSayadaw: "အချက်အလက် မရှိပါ",
    booksLabel: "စာအုပ်",
    audioLabel: "အသံတရား",
    articlesLabel: "ဆောင်းပါး",
    hideDetails: "ပိတ်ရန်",
    viewAllBySayadaw: "တရားတော်အားလုံး ကြည့်ရန်",
    noBooksYet: "စာအုပ် မထည့်ရသေးပါ။",
    noTipsYet: "ဝိပဿနာ ရှုမှတ်နည်း လမ်းညွှန်များကို မကြာမီ ထည့်သွင်းဖော်ပြပါမည်။",
    lineageSectionSubtitle:
      "ထေရဝါဒ တရားအစဉ်အလာများ၊ ဆရာတော်များ၏ အတ္ထုပ္ပတ္တိနှင့် စာအုပ်၊ အသံတရား၊ ဆောင်းပါးများကို လေ့လာနိုင်ပါသည်။",
    tipsSectionSubtitle:
      "ထိုင်မှတ်ခြင်း၊ စင်္ကြံလျှောက်ခြင်းနှင့် နေ့စဉ်ဘဝတွင် သတိမြဲစေရန် လက်တွေ့ရှုမှတ်နည်း လမ်းညွှန်များ။",
    eventsSectionSubtitle:
      "တရားစခန်းနှင့် အဖွဲ့လိုက် တရားထိုင်ခြင်း အစီအစဉ်များကို ကြည့်ရှုပြီး ပြက္ခဒိန်တွင် သတိပေးချက် သိမ်းဆည်းနိုင်ပါသည်။",
    formsSectionSubtitle:
      "တရားစခန်း စာရင်းသွင်းရန်၊ ဆရာတော်ထံ မေးခွန်းပေးပို့ရန်နှင့် ဓမ္မဝေယျာဝစ္စ ကုသိုလ်ပါဝင်ရန် ဖောင်များ။",
    viewList: "စာရင်း",
    viewCalendar: "လအလိုက်ပြက္ခဒိန်",
    eventTypeRetreat: "တရားစခန်း",
    eventTypeSitting: "အဖွဲ့လိုက် တရားထိုင်ခြင်း",
    eventTypeTalk: "တရားဟောပွဲ",
    eventTypeStudy: "ဓမ္မလေ့လာရေး",
    weekdaysShort: ["နွေ", "လာ", "ဂါ", "ဟူး", "တေး", "ကြာ", "နေ"],
    downloadIcs: "သတိပေးချက် (.ics)",
    addToGoogleCal: "Google Calendar",
    registerNow: "ဖောင်ဖြည့်ရန်",
    noEventsYet: "လှုပ်ရှားမှု အစီအစဉ် မရှိသေးပါ။",
    openExternalForm: "ဖောင်ကို တဘ်အသစ်တွင် ဖွင့်ရန်",
    formNotConfigured:
      "ဤဖောင်တွင် Google Form လင့်ခ် မထည့်ရသေးပါ။ စီမံခန့်ခွဲမှု စာမျက်နှာမှ ထည့်သွင်းနိုင်ပါသည်။",
    footerLicense: "ဓမ္မဒါန · CC BY-NC-SA 4.0",
    footerAdminLink: "စီမံခန့်ခွဲရန်",
    adminBannerSignedIn: "စီမံခန့်ခွဲသူ ဝင်ရောက်ထားသည်",
    adminBannerOpen: "စီမံခန့်ခွဲရန်",
    adminBannerPublish: "GitHub သို့ တင်ရန်",
    adminBannerLogout: "ထွက်ရန်",
    homeDirectoryTitle: "ဓမ္မစာကြည့်တိုက် ကဏ္ဍများ",
    homeDirectorySubtitle:
      "တရားတော်များ၊ တရားအစဉ်အလာ၊ ရှုမှတ်နည်း လမ်းညွှန်များနှင့် လှုပ်ရှားမှု အစီအစဉ်များကို ကဏ္ဍအလိုက် တိုက်ရိုက်ဖွင့်လှစ် လေ့လာနိုင်ပါသည်။",
    homeLatestTitle: "မကြာသေးမီ တရားတော်များ",
    homeViewAllDiscourses: "တရားတော်အားလုံး ကြည့်ရန်",
    homeShortcutDiscoursesDesc:
      "မြန်မာ၊ အင်္ဂလိပ်နှင့် ဗီယက်နမ် ဘာသာစကားသုံးမျိုးဖြင့် တရားတော်များ ဖတ်ရှုနားဆင်ရန်။",
    homeShortcutLineageDesc:
      "ထေရဝါဒ တရားအစဉ်အလာများနှင့် ဆရာတော်ကြီးများ၏ အတ္ထုပ္ပတ္တိနှင့် စာအုပ်များ။",
    homeShortcutTipsDesc:
      "ဘာသာစကားသုံးမျိုးဖြင့် ဝိပဿနာ အလုပ်ပေးတရားနှင့် အသံလမ်းညွှန်များ။",
    homeShortcutEventsDesc:
      "တရားစခန်းနှင့် အဖွဲ့လိုက် တရားထိုင်ခြင်း အစီအစဉ်များနှင့် ပြက္ခဒိန်သတိပေးချက်။",
    homeShortcutFormsDesc:
      "တရားစခန်း စာရင်းသွင်းရန်နှင့် ဓမ္မမေးခွန်းများ ပေးပို့ရန် ဖောင်များ။",
    homeOpenSection: "ဖွင့်ရန်",
    practiceGuidesUnit: "ရှုမှတ်နည်း လမ်းညွှန်",
    allPracticeBack: "ရှုမှတ်နည်းများသို့ ပြန်သွားရန်",
    relatedPracticeTitle: "ဆက်စပ် ရှုမှတ်နည်း လမ်းညွှန်များ",
    practiceNotesHeading: "ရှုမှတ်နည်း မှတ်စုတိုများ",
    practiceEmptyCatalog:
      "public/assets/practice တွင် ရှုမှတ်နည်း လမ်းညွှန်ဖိုင်များ မတွေ့သေးပါ။",
    formsUnit: "ဖောင်",
    paginationPrev: "ယခင်",
    paginationNext: "နောက်",
    paginationShowing: "ပြသနေသည်",
    paginationPageOf: "စာမျက်နှာ",
    backToTop: "အပေါ်သို့",
    practiceTabGuides: "စာသားနှင့် အသံလမ်းညွှန်",
    practiceTabVisuals: "ပုံပြလမ်းညွှန်နှင့် ရုပ်ပြတို",
    practiceTabPali: "ပါဠိဝေါဟာရ",
    visualKindInfographic: "ပုံပြလမ်းညွှန်",
    visualKindComic: "ရုပ်ပြတို",
    visualOpenViewer: "ပုံကြည့်ရန်",
    visualSummaryLabel: "ပုံပြအကျဉ်းချုပ်",
    visualEmptyGallery:
      "ပုံပြလမ်းညွှန် သို့မဟုတ် ရုပ်ပြတို မရှိသေးပါ။ စီမံခန့်ခွဲမှု စာမျက်နှာမှ ထည့်သွင်းနိုင်ပါသည်။",
    visualDownloadImage: "ပုံသိမ်းရန်",
    visualDownloadPdf: "PDF ဒေါင်းလုဒ်",
    visualImageUnavailable: "ပုံရယူနေသည်",
    visualZoomIn: "ချဲ့ကြည့်ရန်",
    visualZoomOut: "ချုံ့ကြည့်ရန်",
    visualZoomReset: "ပုံမှန်အရွယ်",
    visualClose: "ပိတ်ရန်",
    visualPanelUnit: "ကွက်",
    generalLineageLabel: "အထွေထွေ · အစဉ်အလာအားလုံး",
    viewPracticeBySayadaw: "ရှုမှတ်နည်း",
    viewEventsByLineage: "အစီအစဉ်",
    viewFormsByLineage: "ဖောင်များ",
    audioLoadError: "ဤအသံဖိုင်ကို ဘရောက်ဆာမှ တိုက်ရိုက် ဖွင့်မရနိုင်ပါ။",
    audioOpenOnDrive: "Google Drive တွင် ဖွင့်ရန်",
    navFavorites: "နှစ်သက်ရာ စာရင်း",
    navUtilities: "အခြားအသုံးဝင်မှုများ",
    utilitiesSectionSubtitle:
      "လှုပ်ရှားမှု အစီအစဉ် ပြက္ခဒိန်နှင့် စာရင်းသွင်း ဖောင်များကို တစ်နေရာတည်းတွင် လွယ်ကူစွာ ကြည့်ရှုနိုင်ပါသည်။",
    favoritesSectionSubtitle:
      "သင်နှစ်သက်ရာ တရားတော်များကို ဆက်တိုက်နားဆင်နိုင်သော Playlist နှင့် ကိုယ်ပိုင်တရားမှတ်စုများကို ဤစက်ထဲတွင် သိမ်းဆည်းထားပါသည်။",
    favoritesEmptyTitle: "နှစ်သက်ရာ စာရင်း (Playlist) မရှိသေးပါ",
    favoritesEmptyDesc:
      "မည်သည့် တရားတော် သို့မဟုတ် ရှုမှတ်နည်းတွင်မဆို နှလုံးသားပုံကို နှိပ်၍ Playlist ထဲထည့်ပြီး မှတ်စုရေးနိုင်ပါသည်။",
    favoritesBrowseCta: "တရားတော်များ ကြည့်ရန်",
    favoritesTabSaved: "စာရင်းအားလုံး",
    favoritesTabWithNotes: "မှတ်စုရှိသော",
    favoritesAllItems: "နှစ်သက်ရာ စာရင်း",
    favoriteAdd: "Playlist ထဲထည့်ရန်",
    favoriteRemove: "Playlist မှ ဖယ်ရှားရန်",
    shareButton: "မျှဝေရန်",
    shareCopied: "လင့်ခ် ကူးယူပြီး",
    shareShared: "မျှဝေပြီး",
    personalNoteLabel: "ယောဂီ၏ ကိုယ်ပိုင်မှတ်စု",
    personalNotePlaceholder:
      "တရားတော်မှ မှတ်သားစရာများ သို့မဟုတ် ရှုမှတ်မှု အတွေ့အကြုံများကို ရေးသားနိုင်ပါသည်...",
    personalNoteSaved: "အလိုအလျောက် သိမ်းပြီး",
    personalNoteClear: "မှတ်စု ဖျက်ရန်",
    personalNoteHasNote: "မှတ်စုရှိသည်",
    notesBackupExport: "သိမ်းဆည်းရန် (.json)",
    notesBackupImport: "ပြန်ထည့်ရန် (.json)",
    notesBackupImported: "နှစ်သက်ရာ စာရင်းနှင့် မှတ်စုများကို ပေါင်းထည့်ပြီးပါပြီ။",
    notesBackupInvalid: "ဖိုင်ပုံစံ မမှန်ကန်ပါ။ မှန်ကန်သော .json ဖိုင်ကို ရွေးချယ်ပါ။",
    homeShortcutFavoritesDesc:
      "နှစ်သက်ရာ တရားတော်များကို Playlist အဖြစ် ဆက်တိုက်နားဆင်ပြီး မှတ်စုသိမ်းရန်။",
    homeShortcutUtilitiesDesc:
      "တရားစခန်း အစီအစဉ် ပြက္ခဒိန်နှင့် စာရင်းသွင်း ဖောင်များကို တစ်နေရာတည်းတွင် ကြည့်ရှုရန်။",
    favoritesSavedUnit: "ပုဒ်",
    notesUnit: "မှတ်စု",
    playlistPlayAll: "Playlist ဖွင့်ရန်",
    playlistPrevTrack: "ယခင်တရား",
    playlistNextTrack: "နောက်တရား",
    playlistPreferredLang: "ဦးစားပေး အသံ",
    playlistMoveUp: "အပေါ်သို့ ရွှေ့ရန်",
    playlistMoveDown: "အောက်သို့ ရွှေ့ရန်",
    playlistAudioReadyUnit: "အသံဖိုင်ရှိသည်",
    playlistNoAudioHint: "စာသားသာရှိသည် — အသံဖိုင် မရှိသေးပါ။",
    favoritesTabAudio: "အသံဖိုင်ရှိသော",
    playFilteredContinuous: "ဆက်တိုက်နားဆင်ရန်",
    openCurrentDiscourseHint: "ဖွင့်နေသော တရားတော်ကို ဖွင့်ကြည့်ရန်",
    themeToLight: "အလင်းပုံစံသို့ ပြောင်းရန်",
    themeToDark: "အမှောင်ပုံစံသို့ ပြောင်းရန်",
    sortLabel: "စီရန်",
    sortNumberAsc: "အစဉ်လိုက် (၁ → ၉)",
    sortNumberDesc: "အစဉ်လိုက် (၉ → ၁)",
    sortDateDesc: "နေ့စွဲအသစ်ဆုံး",
    sortDateAsc: "နေ့စွဲအဟောင်းဆုံး",
    sortTitleAsc: "ခေါင်းစဉ် (A → Z)",
    lineageComingSoon: "မကြာမီ ထည့်သွင်းမည်",
    navMyLibrary: "ကျွန်ုပ်၏စာရင်း",
    navPrivacy: "ကိုယ်ရေးအချက်အလက် မူဝါဒ",
    backToList: "စာရင်းသို့ ပြန်သွားရန်",
    continueListening: "ဆက်လက်နားထောင်ရန်",
    pauseAudio: "ခေတ္တရပ်ရန်",
    playAudio: "ဖွင့်ရန်",
    rewindTen: "၁၀ စက္ကန့် နောက်သို့",
    forwardTen: "၁၀ စက္ကန့် ရှေ့သို့",
    playbackSpeed: "ဖွင့်နှုန်း",
    closePlayer: "ပိတ်ရန်",
    seekPosition: "နားထောင်နေသည့်နေရာ",
    playModeNext: "ပြီးလျှင် နောက်တစ်ပုဒ် ဖွင့်မည်",
    playModeLoop: "ပြီးလျှင် စာရင်းတစ်ခုလုံး ပြန်ကျော့မည်",
    playModeStop: "ပြီးလျှင် ရပ်မည်",
    timestampReadingHint: "စစ်ဆေးပြီးသော အချိန်မှတ်များသည် ဘာသာစကားတစ်ခုချင်းစီ၏ အသံဖတ်ကြားချက်နှင့် ကိုက်ညီသည်။ နှိပ်၍ နားထောင်နိုင်သည်။",
    timestampHint: "အချိန်မှတ်များသည် မူရင်းမြန်မာအသံအတိုင်း ဖြစ်သည်။ နှိပ်၍ ထိုနေရာမှ နားထောင်နိုင်သည်။",
    timestampLocked: "အချိန်မှတ်များသည် မူရင်းမြန်မာအသံအတိုင်း ဖြစ်ပြီး ယခုနားထောင်နေသော အသံနှင့် မကိုက်ညီသဖြင့် ခေတ္တပိတ်ထားသည်။",
    condensedNotice: "ဤစာသားသည် မူရင်းတရားတော်ထက် များစွာတိုသဖြင့် အကျဉ်းချုပ် ဖြစ်နိုင်ပါသည်။",
    noteDeleted: "မှတ်စု ဖျက်ပြီးပါပြီ။",
    undo: "ပြန်ဖော်ရန်",
    notesOnlyHeading: "စာရင်းပြင်ပ မှတ်စုများ",
    searchLoading: "ရှာဖွေရန် စာသားများ ထပ်မံဖွင့်နေသည်",
    sortRecommended: "ဆရာတော်အလိုက်၊ မြန်မာစာ ဦးစွာ",
    lineagesComingSoon: "ပြင်ဆင်ဆဲ အစဉ်အလာများ",
    pastEvents: "ပြီးခဲ့သော လှုပ်ရှားမှုများ",
    eventStatusOpen: "စာရင်းသွင်းနိုင်ပါသည်",
    eventStatusUpcoming: "မကြာမီ",
    eventStatusEnded: "ပြီးဆုံးပါပြီ",
    eventOnlineLink: "အွန်လိုင်းလင့်ခ် ဖွင့်ရန်",
    noFormsYet: "လောလောဆယ် ဖွင့်ထားသော ဖောင် မရှိသေးပါ။",
  },
};
