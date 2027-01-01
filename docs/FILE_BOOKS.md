# Đưa một quyển sách lên trang

Mỗi quyển sách là một thư mục. Đặt file đúng tên thì trang tự nhận sách, chương, thứ tự, bài đọc và âm thanh. Không cần sửa code hay `archive.json`.

Mọi tên trong ví dụ dưới đây là tên mẫu, không phải sách thật.

## 1. Cấu trúc

```text
public/assets/books/
└── sach-mau/                               ← mã sách, cũng là địa chỉ /books/sach-mau
    ├── book.json                           ← bắt buộc
    ├── audio.json                          ← chỉ khi âm thanh nằm ở trang khác
    └── chapters/
        ├── 00-loi-mo-dau/
        │   └── 001-loi-mo-dau_viet.txt
        ├── 01-ten-chuong-mot/
        │   ├── 001-tieu-de-thu-nhat_viet.txt
        │   ├── 001-tieu-de-thu-nhat_viet.mp3   ← thêm sau, cùng tên với file chữ
        │   ├── 002-tieu-de-thu-hai_viet.txt
        │   └── 002-tieu-de-thu-hai_eng.txt     ← chỉ khi thực sự có bản tiếng Anh
        └── 02-ten-chuong-hai/
            └── 001-tieu-de_viet.txt
```

## 2. Quy tắc đặt tên

| Phần | Mẫu | Ví dụ |
|---|---|---|
| Mã sách | `<ten-sach>` | `sach-mau` |
| Thư mục chương | `<NN>-<ten-chuong>` | `01-ten-chuong-mot` |
| File chữ | `<NNN>-<ten-bai>_<ngôn ngữ>.txt` | `001-tieu-de-thu-nhat_viet.txt` |
| File âm thanh | giống hệt file chữ, đổi đuôi thành `.mp3` hoặc `.m4a` | `001-tieu-de-thu-nhat_viet.mp3` |

- **Tên** chỉ dùng chữ thường không dấu `a-z`, số `0-9` và một dấu gạch ngang giữa các từ.
- **Số chương** có đúng 2 chữ số, bắt đầu từ `00` hoặc `01`, liên tục. Nên dùng `00` cho lời mở đầu, để `01` là Chương 1.
- **Số bài** có đúng 3 chữ số, bắt đầu từ `001` trong mỗi chương, liên tục.
- **Ngôn ngữ** là `viet`, `eng` hoặc `burm`.
- Trong một chương, mỗi bài có tên riêng. Trong một sách, mỗi chương có tên riêng.
- **Giữ tên ổn định sau khi đã đăng.** Đổi số thì địa chỉ và chỗ đang nghe vẫn còn. Đổi phần tên thì địa chỉ cũ mất.

## 3. File chữ

- Lưu dạng UTF-8.
- **Dòng đầu** là tiêu đề có dấu, tối đa 200 ký tự.
- **Từ dòng thứ hai** là nguyên văn. Trang giữ nguyên chữ và cách xuống dòng, không sửa hay rút gọn.
- Mỗi đoạn văn nằm trên một dòng; để một dòng trống giữa hai đoạn. Nếu chép từ PDF, hãy bỏ các chỗ xuống dòng giữa câu.

```text
Tiêu đề thứ nhất

Đoạn văn thứ nhất, nguyên văn.

Đoạn văn thứ hai, nguyên văn.
```

**Chương dài:** tách mỗi tiêu đề nhỏ trong sách gốc thành một bài, theo đúng thứ tự. Không tự đặt tiêu đề mà nguồn không có.

## 4. `book.json`

```json
{
  "title": { "vi": "Sách mẫu", "en": "Sample book" },
  "author": "Tên tác giả",
  "translator": "Tên người dịch",
  "originalTitle": "Tên nguyên tác",
  "source": "Nhà xuất bản, năm",
  "rights": { "vi": "Ghi rõ quyền sử dụng và ai cho phép." },
  "description": { "vi": "Một câu giới thiệu." },
  "chapters": {
    "loi-mo-dau": { "label": { "vi": "Lời mở đầu" } },
    "ten-chuong-mot": { "title": { "vi": "Tên chương một" } },
    "ten-chuong-hai": { "title": { "vi": "Tên chương hai" } }
  }
}
```

- **Bắt buộc:** `title`, `author`, `rights`, `chapters`.
- **Tùy chọn:** `translator`, `originalTitle`, `source`, `description`, `sayadawId` (mã thầy có sẵn trong `archive.json`).
- `title`, `rights`, `description` và tên chương có thể có `vi`, `en`, `my`; cần ít nhất `vi` hoặc `en`.
- `chapters` dùng tên chương **không kèm số**, và phải có đủ mọi chương.
  - `title`: chương có số. Trang tự ghi "Chương 1 · …" và đếm theo thứ tự.
  - `label`: phần không đánh số, như Lời mở đầu hay Lời kết. Phần này không chiếm số chương.

Không cần liệt kê từng bài.

## 5. Âm thanh

Chưa có âm thanh thì trang vẫn cho đọc, ghi rõ chưa có âm thanh và khóa nút nghe. Khi có, chọn **một** cách cho mỗi bài:

**Cách A: để trong GitHub.** Đặt file cạnh file chữ, cùng tên. Mỗi file phải dưới 100 MB.

**Cách B: để ở Archive.org** (nên dùng cho sách dài, vì cả trang chỉ có khoảng 950 MB). Tải lên với đúng thư mục và tên như trong `chapters/`, rồi tạo `audio.json`:

```json
{
  "baseUrl": "https://archive.org/download/ma-muc-tren-archive/",
  "files": [
    "01-ten-chuong-mot/001-tieu-de-thu-nhat_viet.mp3",
    "01-ten-chuong-mot/002-tieu-de-thu-hai_viet.mp3"
  ]
}
```

- `baseUrl` bắt đầu bằng `https://` và kết thúc bằng `/`. Không dùng Google Drive, vì trình phát của Drive không tự sang bài sau.
- Chỉ liệt kê file đã có thật. Audit không kiểm tra được file trên Archive.org có tồn tại hay không.

**Cách C: bản ghi âm đã có sẵn trên trang khác** và đặt tên theo kiểu của họ. Ghi địa chỉ đầy đủ của từng file:

```json
{
  "links": {
    "01-ten-chuong-mot/001-tieu-de-thu-nhat_eng.mp3": "https://vi-du.org/2005/ban-ghi-am.mp3"
  }
}
```

- Chỉ dùng khi trang đó cho phép chia sẻ. Trang của họ đổi địa chỉ thì bài sẽ mất tiếng.

## 6. Hình

Đặt hình cạnh file chữ, cùng số và tên bài, **không** kèm đuôi ngôn ngữ. Trang tự nhận và hiện hình ở đầu bài, cho mọi ngôn ngữ.

```text
001-tieu-de-thu-nhat_viet.txt
001-tieu-de-thu-nhat.jpg        ← một hình
002-tieu-de-thu-hai_viet.txt
002-tieu-de-thu-hai_01.jpg      ← nhiều hình: đánh số 2 chữ số theo thứ tự
002-tieu-de-thu-hai_02.png
```

- Dùng `.jpg`, `.jpeg`, `.png` hoặc `.webp`. Nên dưới 500 KB mỗi hình.
- Nhiều hình sẽ xếp thành một hàng ngang có thanh cuộn. Bấm vào hình để mở hình lớn.

## 7. Lời lưu ý trước khi đọc

Sách nào cần nhắc người đọc trước thì thêm trong trang Admin, mục **Book Warnings**: chọn sách, viết lời lưu ý, bấm **Save Warning**. Sửa hay gỡ cũng ở đó, không cần sửa code.

- Người đọc phải bấm đồng ý mới vào được sách, kể cả khi mở thẳng link của một bài.
- Mỗi máy chỉ hỏi một lần. Nếu lời lưu ý được sửa, trang sẽ hỏi lại.
- Lưu ở `bookWarnings` trong `public/content/archive.json`.

## 8. Kiểm tra trước khi đăng

```bash
npm run audit:site
```

Lệnh này báo lỗi và chặn việc đăng khi: tên sai mẫu, thiếu đuôi ngôn ngữ, trùng hoặc nhảy số, trùng tên, thiếu tiêu đề hay nội dung, file không phải UTF-8, hai file giống hệt nhau, âm thanh hay hình không khớp tên file chữ, hai hình trùng số, một bài có hai file âm thanh cùng ngôn ngữ, hoặc `book.json` thiếu thông tin.

### Kiểm tra chữ và bản dịch

```bash
npm run book:check
```

Lệnh này dò mọi sách bằng quy tắc cố định, không dùng AI nên không tốn tiền. Thêm `-- --book=<mã sách>` để chỉ dò một quyển.

- **Lỗi** (làm lệnh báo hỏng): đoạn còn nguyên tiếng Anh, ngắn hơn nửa bản gốc, lặp nguyên đoạn, danh sách dài dồn một dòng, ký tự hỏng, sót ký hiệu định dạng, chữ không phải Latin, từ sai trong `scripts/book-text-terms.json`.
- **Nên xem lại** (không làm hỏng): số đoạn lệch, thiếu số, lặp chữ, dấu `"` thay chữ lặp, đoạn dài bất thường.

GitHub tự chạy khi sách thay đổi. Muốn chạy tay: **Actions → Check Book Text → Run workflow**. Kết quả nằm ở trang tóm tắt của lần chạy.

Gặp một từ dịch sai thì thêm vào `scripts/book-text-terms.json`, lần sau mọi sách đều được dò:

```json
{ "viet": "từ sai", "eng": "từ tiếng Anh trong cùng đoạn (không bắt buộc)", "suggestion": "từ đúng" }
```

Quy tắc không hiểu nghĩa câu. Câu dịch sai ý mà đủ chữ, đủ số thì vẫn cần người đọc.

Sách xuất hiện ở `/books` sau lần triển khai kế tiếp của nhánh `main`.
