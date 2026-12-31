# Dịch một quyển sách Sphinx (Anh → Việt)

1. Lấy mã nguồn sách về máy, rồi nhập (liệt kê file `.rst` theo thứ tự đọc):

   ```bash
   pip install docutils==0.22
   python3 scripts/import-sphinx-book.py ../jodok-path jodok-path-to-nibbana front.rst path.rst practice.rst
   ```

2. Xem danh sách chữ bị bỏ mà lệnh in ra. Ghi nguồn và quyền sử dụng vào `<sách>/SOURCE.md`. Thêm thuật ngữ mới vào `training/en_viet_book_translation_guide.md`.
3. Push lên nhánh `claude/**` hoặc `translate/**`. Workflow **Translate Book Drafts** gửi mọi bài chưa có `_viet.txt` thành một Gemini batch job và tự commit bản dịch. Nếu lỗi, bấm **Re-run failed jobs**.
4. Muốn dịch lại một bài: xóa file `_viet.txt` của bài đó rồi push.
5. Đọc duyệt, xin phép, rồi chuyển sang `public/assets/books/` theo `docs/FILE_BOOKS.md`.

## Sách từ dhammatalks.org

```bash
python3 scripts/import-dhammatalks-book.py https://www.dhammatalks.org/books/<Ten_sach>/ <ma-sach>
```

Lệnh này lấy chữ, chia bài và giữ bìa. Đọc trang bản quyền (`00-front/002-copyright_eng.txt`) trước khi đăng.
