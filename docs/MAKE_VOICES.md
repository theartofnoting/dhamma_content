# Tạo giọng đọc bằng WaveNet

Một luồng dùng chung cho **pháp thoại** và **sách**. Giọng Việt `vi-VN-Wavenet-A`, giọng Anh `en-US-Wavenet-J`. Luồng này không dịch; bản dịch đến từ kho [`dhamma-viet-tts-pipeline`](https://github.com/theartofnoting/dhamma-viet-tts-pipeline).

## Chuẩn bị một lần

Trong GitHub, vào **Settings → Secrets and variables → Actions**, thêm:

| Secret | Dùng cho |
|---|---|
| `GOOGLE_CLOUD_API_KEY` | Tạo giọng đọc. Khác với key Gemini; project phải bật Text-to-Speech API |
| `ARCHIVE_ACCESS_KEY`, `ARCHIVE_SECRET_KEY` | Tải audio lên Archive.org. Lấy ở https://archive.org/account/s3.php |

WaveNet miễn phí 4 triệu ký tự mỗi tháng, sau đó 4 USD cho 1 triệu ký tự, **tự động trừ tiền**. Nên đặt cảnh báo chi phí trong Google Cloud.

## Chạy trên GitHub

Vào **Actions → Make voices (WaveNet) → Run workflow**. Mỗi lần làm đủ ba bước:

1. **count**: xem bài nào còn thiếu và tốn bao nhiêu ký tự. Miễn phí.
2. **sample**: đọc thử vài đoạn. Nghe file `voice-sample` ở cuối trang lần chạy.
3. **publish**: làm thật và đưa lên trang.

| Ô | Điền gì |
|---|---|
| Talk number or book id | Số bài như `1.030`, hoặc mã sách như `purity-of-heart` |
| max_chars | Số ký tự tối đa cho một lần chạy. Sách dài thì chạy nhiều lần, lần sau làm tiếp |
| reviewed | Chỉ cho pháp thoại: đánh dấu khi bản dịch đã đối chiếu theo ADR-026 **và** bài không có đoạn tụng Pāli gốc |

Bài có đoạn tụng Pāli gốc thì không dùng luồng này. Đoạn tụng phải ghép từ băng gốc, không để máy đọc.

## File được đặt ở đâu

| Loại | Nơi lưu | Nơi ghi địa chỉ |
|---|---|---|
| Pháp thoại dưới 18 MB | GitHub | Không cần |
| Pháp thoại từ 18 MB | Archive.org, mục `vipassana-bhavana-discourses` | `archive.json` |
| Sách | Archive.org, mục `theartofnoting-<mã sách>` | `audio.json` của sách |

Bài đã có audio ở một trong các nơi trên thì được bỏ qua. Nếu lỗi giữa chừng, phần đã trả tiền được giữ lại; chạy lại là làm tiếp.

## Sửa cách đọc

| Cần sửa | Ở đâu |
|---|---|
| Từ Pāli có dấu | `training/pali_viet_tts_dictionary.csv`, rồi chạy `npm run dict:sync -- --check` |
| Từ Pāli, tiếng Miến không dấu | `EXTRA_VIET_PALI_READINGS` trong `src/server/cloudChirpTts.ts` |
| Từ Pāli có chữ r | `NEURAL2_VIET_PALI_R_IPA` và `NEURAL2_PALI_R_COMPOUND_SPLITS`, cùng file |
| Từ viết tắt như `v.v.` | `expandVietnameseAbbreviationsForTts()`, cùng file |

Sửa xong thì chạy lại **sample** để nghe.

## Chạy trên máy

```bash
npm run voices -- --target=purity-of-heart --lang=viet --dry-run
```

Thay `--dry-run` bằng `--sample` để nghe thử. Bỏ cả hai để làm thật; khi đó file nằm trên máy và bạn tự commit. Muốn thử giọng khác thì thêm `--voice=en-US-Chirp3-HD-Charon` cùng `--lang=eng`.

## File nào làm gì

- `.github/workflows/make-voices.yml`: nút bấm trên GitHub.
- `scripts/make-voices.ts`: lệnh chính.
- `src/server/voiceTargets.ts`: tìm bài chưa có audio.
- `src/server/cloudChirpTts.ts`: chuẩn bị chữ và gọi Google.
- `src/server/archiveOrgUpload.ts`: tải lên Archive.org.
