# Quy Chế Bảo Vệ Dữ Liệu & Nhật Ký Quyết Định Thiết Kế
# Safeguard Policy & Approved Design Decision Log

Tài liệu này là nguồn chuẩn bắt buộc cho dự án **Vipassana Bhavana** (`theartofnoting/dhamma_content`).
Mọi thay đổi trong tương lai **bắt buộc phải đọc và tuân thủ** các quy tắc bảo vệ dữ liệu và các quyết định thiết kế đã được chủ sở hữu thống nhất dưới đây.

---

## 1. Quy Chế Bảo Vệ Dữ Liệu (Non-Negotiable Safeguards)

1. **Tuyệt đối không tự ý xóa hoặc ghi đè tài nguyên dữ liệu người dùng**:
   - Không bao giờ xóa, đổi tên hoặc ghi đè các tệp trong `public/assets/discourses/**`, `public/assets/practice/**`, `public/assets/aistudio/**`, `public/content/archive.json`, `public/CNAME`, hoặc `.github/workflows/pages.yml` nếu không có yêu cầu và sự đồng ý rõ ràng từ chủ sở hữu.
2. **Bảo toàn tệp dung lượng lớn từ GitHub (`> 10 MB`)**:
   - Các bản ghi âm gốc (đặc biệt thư mục tiếng Miến `public/assets/discourses/audio/Aung Thu Kha/3_burmese/*.mp3` ~40–49 MB, các bản thu `001` tiếng Anh/Việt trong `3_eng/`, `3_viet/` ~11 MB, và các bản thu hướng dẫn thực hành `public/assets/practice/**/*.mp3` ~45–55 MB) được lưu trên nhánh `main` của GitHub repository.
   - Hệ thống khám phá danh mục (`server.ts` và `src/services/catalogClient.ts`) **luôn luôn phải hợp nhất (merge)** danh sách tệp cục bộ với cây thư mục trực tiếp từ GitHub repository để **không bao giờ làm rơi/ẩn** các tệp âm thanh lớn khi chạy ở môi trường chỉ đồng bộ tệp nhỏ.
   - Lưu ý khi đồng bộ ngược lên GitHub: Không bao giờ xóa hay ghi đè thư mục `public/assets/discourses/` hoặc `public/assets/practice/` từ bản sao thiếu tệp lớn.
3. **Không tự ý thay đổi cấu trúc trang hoặc thiết kế đã được thống nhất**:
   - Bất kỳ thay đổi nào liên quan đến bố cục trang, cấu trúc định tuyến URL, bảng màu chủ đạo, ngôn ngữ hiển thị, hoặc cấu trúc dữ liệu đều phải hỏi và nhận sự đồng ý của chủ sở hữu trước khi thực hiện.
   - Mọi quyết định mới được thống nhất phải được ghi bổ sung vào Mục 2 bên dưới kèm ngày cập nhật.
4. **Kiểm thử hồi quy bắt buộc trước khi hoàn tất**:
   - Luôn chạy bộ kiểm thử tự động (bao gồm kiểm thử nhận diện đủ 12 tệp âm thanh tiếng Miến + các tệp tiếng Anh/Việt `001–006`, phân tách chặt `assets/discourses/**` với `assets/practice/**`, phân trang, và loại trừ thư mục ảnh biên tập `aistudio`/`images`) trước khi bàn giao.
5. **Tối ưu & nhất quán kiến trúc dữ liệu xuyên suốt toàn bộ trang (`/learn`)**:
   - Mọi trường dữ liệu hoặc danh mục dùng chung (như Dòng thiền / Thiền sư, `practiceMeta`, `discourseMeta`) khi thêm mới hoặc chỉnh sửa phải được rà soát đồng bộ trên **toàn bộ chuỗi vận hành**: kiểu dữ liệu (`archive.ts`), bộ kiểm định (`validation.ts`), cả hai đường tải/lưu cục bộ & GitHub (`catalogClient.ts`, `githubAdmin.ts`), đồng bộ đổi tên (`AdminLineageTab.tsx`), tất cả các tab Quản trị và mọi trang hiển thị công khai — tuyệt đối không bỏ sót một nhánh nào.
6. **Cân đối thị giác mặt trước & kiểm tra thực tế trên trình duyệt (`/learn`)**:
   - Mọi thiết kế mặt trước (Front-End) phải giữ tỷ lệ cân đối, hài hòa, thống nhất đường gióng trái–phải giữa phần đầu trang, thanh công cụ và nội dung đọc (không để khoảng trống hai bên quá lớn hay văn bản bị bó hẹp ở giữa).
   - Trước khi bàn giao bất kỳ thay đổi giao diện hay media nào, **bắt buộc** mở trang trực tiếp trên trình duyệt thật (cả desktop `1440px` và di động `390px`), kiểm tra ảnh hiển thị thành công (`naturalWidth > 0`, không biểu tượng ảnh lỗi), không tràn ngang và tự rà soát ảnh chụp màn hình.
7. **Bắt buộc hỏi rõ yêu cầu (`grill-me`) trước khi thay đổi cấu trúc/tính năng (`/learn`)**:
   - Trước khi thay đổi bố cục, thêm chức năng mới hoặc xử lý các yêu cầu còn nhiều phương án, luôn tiến hành hỏi ngắn gọn (`grill-me`) và trình bày kế hoạch để nhận xác nhận từ chủ sở hữu trước khi viết mã.

---

## 2. Nhật Ký Quyết Định Thiết Kế & Chức Năng Đã Được Chấp Nhận

| # | Hạng mục | Quyết định đã được thống nhất | Trạng thái |
|---|---|---|---|
| 01 | **Đường dẫn URL bài Pháp thoại** | Dùng định dạng ngắn gọn, chuẩn hóa theo dòng thiền và số bài: `#discourse/<lineage>/<number>` (ví dụ `#discourse/aung-thu-kha/3-001`), đồng thời vẫn hỗ trợ tương thích ngược với URL cũ. | Đã chấp nhận & khóa |
| 02 | **Không hardcode nội dung & metadata** | Toàn bộ tiêu đề bài, số thứ tự, ngày tháng, tên Thiền sư, Dòng thiền, từ khóa được đọc động từ tệp văn bản/âm thanh và `public/content/archive.json`, có thể chỉnh sửa đầy đủ trong trang Quản trị (Admin). | Đã chấp nhận & khóa |
| 03 | **Giao diện & Bảng màu chủ đạo** | Tập trung hoàn thiện duy nhất chủ đề **Sương Trúc** sáng thoáng, thanh tịnh (`#FFFFFF`, `#F4F8F6`, điểm nhấn xanh rừng dịu `#1B6452`), **không hiển thị thanh chuyển đổi giao diện**. | Đã chấp nhận & khóa |
| 04 | **Điều hướng & Chống lỗi click chết** | Bấm vào tiêu đề `Vipassana Bhavana` luôn quay về đầu Trang chủ; mọi nút/thẻ/ảnh đều phải có đích đến rõ ràng, không để nút vô nghĩa hay click không phản hồi. | Đã chấp nhận & khóa |
| 05 | **Nút tìm kiếm ở phần Mở đầu (Hero)** | Nút hành động chính trong thanh tìm kiếm Hero mang nhãn rõ nghĩa **"Tìm kiếm pháp thoại"** (tiếng Anh: *"Search Discourses"*). | Đã chấp nhận & khóa |
| 06 | **Thanh lọc bài Pháp thoại** | Chỉ hiển thị các bộ lọc tình trạng dữ liệu có thật kèm số lượng chính xác (`Tất cả`, `Có tiếng Việt`, `Có tiếng Anh`, `Có tiếng Miến`, `Có pháp âm`) và các từ khóa do Quản trị viên gắn chủ động; loại bỏ hoàn toàn nhãn lặp cứng `Ovada Katha`. | Đã chấp nhận & khóa |
| 07 | **Tương tác thẻ Thiền sư (Dòng thiền)** | Bấm vào ảnh hoặc tên Thiền sư sẽ lọc và chuyển thẳng tới danh sách Pháp thoại của vị Thiền sư đó (hoặc mở rộng mục Sách · Pháp âm · Bài viết tại chỗ nếu chưa có bài Pháp thoại). | Đã chấp nhận & khóa |
| 08 | **Hình ảnh phần Mở đầu (Hero)** | Sử dụng ảnh thực tế thiền viện tại Myanmar do chủ sở hữu cung cấp (`public/assets/aistudio/939650762_122154095133110394_851284189023134808_n_34067edc.jpg` — lối đi rợp bóng cọ bên mặt hồ tĩnh lặng), thay thế ảnh tạo sinh. | Đã chấp nhận & khóa |
| 09 | **Hình minh họa thẻ Thiền sư (Dòng thiền)** | Sử dụng hình ảnh tối giản, nhiều khoảng trống, nhẹ nhàng và trang nghiêm hài hòa với tông Sương Trúc (hoa sen trắng trên mặt nước phẳng, nhánh lá Bồ đề trên nền trời sương sáng, đỉnh tháp trắng Myanmar xa mờ trong sương sớm). Không dùng hình bình bát/y đặt chính diện trên ghế hay bố cục rối mắt. | Đã chấp nhận & khóa |
| 10 | **Bảo toàn trọn vẹn Pháp âm 3 ngôn ngữ** | Hiển thị đầy đủ toàn bộ pháp âm từ kho lưu trữ: 12 bài tiếng Miến (`3_burmese`), các bài tiếng Anh (`3_eng`, gồm cả `001`), và các bài tiếng Việt (`3_viet`, gồm cả `001`), tự động hợp nhất từ tệp cục bộ + GitHub. | Đã chấp nhận & khóa |
| 11 | **Cấu trúc Đa trang / Đa Tab chuyên sâu & Trang chủ gọn** | Tách 5 mục (`#discourses`, `#lineage`, `#tips`, `#events`, `#forms`) thành các trang độc lập mở ngay từ đầu trang thay vì xếp chồng dọc trên một trang dài. Trang chủ (`/`) chỉ hiển thị Hero + 5 lối tắt vào từng chuyên mục + 4 bài Pháp thoại gần đây. | Đã chấp nhận & khóa |
| 12 | **Phân trang gọn & Nút cuộn lên đầu trang** | Phân trang danh sách dài ở Pháp thoại và Sổ tay thực hành (`10` bài/trang, tự về trang `1` khi lọc/tìm) kèm nút **Lên đầu trang** nổi gọn (tự nâng lên trên thanh phát âm thanh khi đang nghe). | Đã chấp nhận & khóa |
| 13 | **Phân tách thư mục `assets/discourses/` và `assets/practice/`** | Toàn bộ nội dung Pháp thoại đọc từ `public/assets/discourses/**` (và đường dẫn cũ tương thích ngược); toàn bộ nội dung Sổ tay thực hành đọc độc lập từ `public/assets/practice/**` với đường dẫn đọc riêng `#practice/<lineage>/<number>` và không bao giờ trộn lẫn sang Pháp thoại. | Đã chấp nhận & khóa |
| 14 | **Trang đọc 3 ngôn ngữ & Quản trị đầy đủ cho Sổ tay thực hành** | Mỗi bài Sổ tay thực hành có trang đọc/nghe giống Pháp thoại hỗ trợ đầy đủ 3 ngôn ngữ **Việt · Anh · Miến** (đọc đơn + đối chiếu song song + nghe pháp âm + tua theo mốc `[MM:SS]`). Trang Quản trị (Admin) cho phép tùy chỉnh tiêu đề, metadata (`archive.practiceMeta`), văn bản `.txt` và tải lên file âm thanh hướng dẫn Anh/Việt/Miến trực tiếp vào `public/assets/practice/`. | Đã chấp nhận & khóa |
| 15 | **Danh mục Dòng thiền & Thiền sư dùng chung toàn hệ thống** | `archive.lineages` và `archive.sayadaws` là danh mục chuẩn duy nhất (`lineageId`, `sayadawId`) liên kết xuyên suốt cả 5 chuyên mục: **Pháp thoại**, **Sổ tay thực hành & Ghi chú ngắn**, **Minh họa & Truyện ngắn**, **Lịch hoạt động** và **Biểu mẫu đăng ký**. Trang Quản trị dùng bộ chọn liên kết Dòng thiền → Thiền sư thống nhất; đổi tên tự động cập nhật đồng bộ toàn bộ dữ liệu liên kết; mọi trang công khai đều lọc được theo Dòng thiền & Thiền sư. | Đã chấp nhận & khóa |
| 16 | **Hệ thống Infographic & Truyện ngắn thanh tịnh (Kết hợp cả 2 cách)** | Hỗ trợ đồng thời: (1) dải tóm tắt minh họa gắn kín đáo ngay trong trang đọc Pháp thoại / Sổ tay khi có liên kết, và (2) tab con **Minh họa & Truyện ngắn** trong Sổ tay thực hành (`#tips`) dạng lưới thoáng 2–3 cột kèm trình xem toàn màn hình hỗ trợ phóng to (`100%/150%/200%`), vuốt/lật từng khung truyện, chuyển ảnh theo ngôn ngữ và tải về. Quản trị viên tải ảnh trực tiếp vào `public/assets/practice/visuals/`. | Đã chấp nhận & khóa |
| 17 | **Nút phụ cạnh thanh tìm kiếm phần Mở đầu (Hero)** | Đổi nút phụ bên phải thanh tìm kiếm trên Trang chủ từ *Lịch các hoạt động* sang **Sổ tay thực hành** (`#tips`) để người đọc truy cập nhanh tài liệu hướng dẫn hành thiền. | Đã chấp nhận & khóa |
| 18 | **Tự động dự phòng ảnh & PDF Minh họa (`Local → GitHub Raw`)** | Toàn bộ ảnh minh họa, truyện tranh và tệp PDF tải lên `public/assets/practice/visuals/` sử dụng thành phần `<VisualImage>` 2 tầng: thử tệp cục bộ trước, tự động chuyển sang `raw.githubusercontent.com/.../public/assets/practice/visuals/...` nếu bản build tĩnh chưa kịp cập nhật, và hiển thị khung thay thế trang nhã nếu thiếu nguồn — loại bỏ hoàn toàn biểu tượng ảnh bị vỡ. | Đã chấp nhận & khóa |
| 19 | **Khung đọc 1 ngôn ngữ cân đối (`900px` đồng trục)** | Trang đọc Pháp thoại và Sổ tay thực hành khi ở chế độ 1 ngôn ngữ được canh đều trong một khung biên tập gọn `max-w-[900px]` cho cả thanh điều hướng, tiêu đề, thanh pháp âm, dải tóm tắt minh họa và cột văn bản — hết khoảng trống thừa hai bên và hết cảm giác chữ bị bó hẹp; tự mở rộng mượt lên `1200px` / `1380px` khi bật chế độ Đối chiếu 2–3 ngôn ngữ. | Đã chấp nhận & khóa |
| 20 | **Tải truyện tranh PDF 1 bước (Tự tách trang WebP + Giữ nút tải PDF)** | Quản trị viên chỉ cần chọn 1 tệp `.pdf` trong mục *Infographics & Short Comics*; trình duyệt tự động tách từng trang (tối đa 40 trang) thành ảnh `.webp` nhẹ để người đọc vuốt mượt trong mục **Minh họa & Truyện ngắn** và có thể gắn vào bài đọc, đồng thời giữ tùy chọn tải bản `.pdf` gốc (`≤ 15 MB`) ngay trên thẻ thư viện và trình xem toàn màn hình. | Đã chấp nhận & khóa |

