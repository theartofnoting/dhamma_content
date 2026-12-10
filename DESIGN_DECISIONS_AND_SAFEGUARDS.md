# Quy Chế Bảo Vệ Dữ Liệu & Nhật Ký Quyết Định Thiết Kế
# Safeguard Policy & Approved Design Decision Log

Tài liệu này là nguồn chuẩn bắt buộc cho dự án **Vipassana Bhavana** (`theartofnoting/dhamma_content`).
Mọi thay đổi trong tương lai **bắt buộc phải đọc và tuân thủ** các quy tắc bảo vệ dữ liệu và các quyết định thiết kế đã được chủ sở hữu thống nhất dưới đây.

---

## 1. Quy Chế Bảo Vệ Dữ Liệu (Non-Negotiable Safeguards)

1. **Tuyệt đối không tự ý xóa hoặc ghi đè tài nguyên dữ liệu người dùng**:
   - Không bao giờ xóa, đổi tên hoặc ghi đè các tệp trong `public/assets/discourses/audio/**`, `public/assets/discourses/text/**`, `public/assets/aistudio/**`, hoặc `public/content/archive.json` nếu không có yêu cầu và sự đồng ý rõ ràng từ chủ sở hữu.
2. **Bảo toàn tệp dung lượng lớn từ GitHub (`> 10 MB`)**:
   - Các bản ghi âm gốc (đặc biệt thư mục tiếng Miến `public/assets/discourses/audio/Aung Thu Kha/3_burmese/*.mp3` ~40–49 MB và các bản thu `001` tiếng Anh/Việt trong `3_eng/`, `3_viet/` ~11 MB) được lưu trên nhánh `main` của GitHub repository.
   - Hệ thống khám phá danh mục (`server.ts` và `src/services/catalogClient.ts`) **luôn luôn phải hợp nhất (merge)** danh sách tệp cục bộ với cây thư mục trực tiếp từ GitHub repository để **không bao giờ làm rơi/ẩn** các tệp âm thanh lớn khi chạy ở môi trường chỉ đồng bộ tệp nhỏ.
   - Lưu ý khi đồng bộ ngược lên GitHub: Không bao giờ xóa hay ghi đè thư mục `public/assets/discourses/audio/` từ bản sao thiếu tệp lớn.
3. **Không tự ý thay đổi cấu trúc trang hoặc thiết kế đã được thống nhất**:
   - Bất kỳ thay đổi nào liên quan đến bố cục trang, cấu trúc định tuyến URL, bảng màu chủ đạo, ngôn ngữ hiển thị, hoặc cấu trúc dữ liệu đều phải hỏi và nhận sự đồng ý của chủ sở hữu trước khi thực hiện.
   - Mọi quyết định mới được thống nhất phải được ghi bổ sung vào Mục 2 bên dưới kèm ngày cập nhật.
4. **Kiểm thử hồi quy bắt buộc trước khi hoàn tất**:
   - Luôn chạy bộ kiểm thử tự động (bao gồm kiểm thử nhận diện đủ 12 tệp âm thanh tiếng Miến + các tệp tiếng Anh/Việt `001–006` và loại trừ thư mục ảnh biên tập `aistudio`/`images`) trước khi bàn giao.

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
