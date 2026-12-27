# Aung Thu Kha — nguồn 06, bài 186–192 (review)

Bản chép/biên dịch từ chỉ mục NotebookLM, **chưa phải bản phát hành website hoặc TTS**. Luồng Anh–Việt đã đối chiếu mã đoạn; không có ký tự Miến trong hai bản dịch. Các đoạn thiếu hoặc lời khó nghe vẫn được giữ trạng thái chưa rõ. Bản Miến là bản chép nền trước khi khôi phục những đoạn xen, không coi như đã đầy đủ. Các tệp lưu nguyên byte bản đã rà để người dùng tiếp tục kiểm tra. Các bản này không được đưa vào bộ quét public/assets trước khi xác minh và chốt nội dung. Số 186–192 là số gốc của nguồn audio, không phải số thứ tự đoán mới.

Không phát sinh audio, TTS, thay đổi catalog hoặc ghi đè nội dung đang công khai.

## Quy tắc đánh số nguồn (quay về cách cũ 27/12 10:21)

Mã web theo số nhóm + số gốc, ví dụ Folder 06 bài (186) = 6.186, 225_... = 6.225. Không thêm mã đứng riêng 186 hoặc suy ra 6.001. Mã gốc vẫn lưu làm nguồn đối chiếu; các TXT review hiện có dùng tên nguồn để bảo toàn bằng chứng, không phải tên phát hành. Khi phát hành phải dùng canonical_stem và đồng bộ ba bản chữ + audio. 50 bản ghi trùng tuyệt đối giữa 01 và 06 chỉ đưa vào một hàng đợi (06); không phát hành thêm alias 1.186–1.235. Mã và tên 60 bài đã đăng giữ nguyên. Không xóa file khi chưa được duyệt. [source_numbering.json](source_numbering.json), [duplicate_audit_01_06.json](duplicate_audit_01_06.json) là dữ liệu kiểm tra; ngăn trùng theo mã băm và nội dung chứ không chỉ ID.

## Đối chiếu Folder 01 và 06

Bài 186–235 (50/51) có cùng kích thước byte và SHA-256 trong hai thư mục; chỉ xử lý một lần theo mã nguồn. Bài 236 không có cùng số hoặc cùng kích thước trong Folder 01. Xem `duplicate_comparison.json`. Không xóa nguồn hoặc tạo bản phát hành trùng.

Bài 192 gồm 51 mốc P và 5 mốc G. G01/G02 chưa truy xuất được, G03 chỉ khôi phục một phần, G04/G05 khôi phục từ chỉ mục, chưa nghe đối chiếu audio. 56/56 mốc đồng bộ ba bản, không xem là bản hoàn chỉnh để công bố hoặc TTS.
