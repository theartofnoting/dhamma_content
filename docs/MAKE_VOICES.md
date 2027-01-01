# Tạo giọng đọc

Một luồng dùng chung cho **pháp thoại** và **sách**. Luồng này không dịch; bản dịch đến từ kho [`dhamma-viet-tts-pipeline`](https://github.com/theartofnoting/dhamma-viet-tts-pipeline).

| | Tiếng Việt | Tiếng Anh |
|---|---|---|
| Giọng | Thái Sơn hoặc Thục Đoan (miền Nam) | `en-US-Wavenet-J` |
| Công cụ | VieNeu-TTS, chạy ngay trên máy của GitHub | Google Cloud WaveNet |
| Chi phí | Miễn phí, không cần key | Miễn phí trong 4 triệu ký tự mỗi tháng; luồng tự dừng ở 3,5 triệu |

## Chuẩn bị một lần

Trong GitHub, vào **Settings → Secrets and variables → Actions → Secrets**, thêm:

| Secret | Dùng cho |
|---|---|
| `ARCHIVE_ACCESS_KEY`, `ARCHIVE_SECRET_KEY` | Tải audio lên Archive.org. Miễn phí, lấy ở https://archive.org/account/s3.php |
| `GOOGLE_CLOUD_API_KEY` | Chỉ cần cho tiếng Anh. Khác với key Gemini; project phải bật Text-to-Speech API |

Bộ đếm chỉ tính ký tự do luồng này gửi. Nếu bạn dùng WaveNet ở chỗ khác, hãy đặt cảnh báo chi phí trong Google Cloud.

## Bật tự chạy mỗi đêm

Luồng ban đêm **đang tắt**. Để bật: vào **Settings → Secrets and variables → Actions → Variables**, thêm `VOICES_NIGHTLY` với giá trị `on`. Để tắt: xóa biến đó.

Khi bật, mỗi đêm lúc khoảng 01:17 giờ Việt Nam, luồng đọc tiếng Việt cho những bài **sách** còn thiếu, làm tối đa 5 giờ rồi đưa lên trang. Đêm sau làm tiếp. Hết bài thì nó tự nghỉ. Pháp thoại và tiếng Anh không tự chạy.

## Chạy bằng tay

Vào **Actions → Make voices → Run workflow**. Nên làm theo thứ tự:

1. **count**: xem bài nào còn thiếu.
2. **sample**: đọc thử vài đoạn. Nghe file `voice-sample` ở cuối trang lần chạy.
3. **publish**: làm thật và đưa lên trang.

| Ô | Điền gì |
|---|---|
| target | Số bài như `1.030`, mã sách như `purity-of-heart`, hoặc `all-books` |
| voice | Chỉ cho sample: thử giọng khác, ví dụ `Thục Đoan` |
| max_chars | Chỉ cho tiếng Anh: số ký tự tối đa một lần chạy |
| reviewed | Chỉ cho pháp thoại: đánh dấu khi bản dịch đã đối chiếu theo ADR-026 **và** bài không có đoạn tụng Pāli gốc |

Bài có đoạn tụng Pāli gốc thì không dùng luồng này. Đoạn tụng phải ghép từ băng gốc, không để máy đọc.

## Chọn giọng cho từng quyển sách

Sửa `training/voices.json`. Quyển nào không ghi thì dùng giọng `default`:

```json
"viet": {
  "default": "Thái Sơn",
  "books": { "purity-of-heart": "Thục Đoan" }
}
```

Chọn **trước** khi làm quyển đó. Bài đã có audio sẽ không được làm lại bằng giọng mới.

## File được đặt ở đâu

| Loại | Nơi lưu | Nơi ghi địa chỉ |
|---|---|---|
| Pháp thoại dưới 18 MB | GitHub | Không cần |
| Pháp thoại từ 18 MB | Archive.org, mục `vipassana-bhavana-discourses` | `archive.json` |
| Sách | Archive.org, mục `theartofnoting-<mã sách>` | `audio.json` của sách |

Bài đã có audio ở một trong các nơi trên thì được bỏ qua. Nếu lỗi giữa chừng, phần đã làm được giữ lại; chạy lại là làm tiếp.

## Sửa cách đọc

| Cần sửa | Ở đâu |
|---|---|
| Từ Pāli có dấu | `training/pali_viet_tts_dictionary.csv`, rồi chạy `npm run dict:sync -- --check` |
| Từ Pāli, tiếng Miến không dấu | `EXTRA_VIET_PALI_READINGS` trong `src/server/cloudChirpTts.ts` |
| Từ viết tắt như `v.v.` | `expandVietnameseAbbreviationsForTts()`, cùng file |

Sửa xong thì chạy lại **sample** để nghe.

## Chạy trên máy

Cần Python 3.13 và ffmpeg.

```bash
pip install -r scripts/vieneu_requirements.txt
```

```bash
npm run voices -- --target=purity-of-heart --lang=viet --sample
```

Bỏ `--sample` để làm thật; khi đó file nằm trên máy và bạn tự commit.

## File nào làm gì

- `.github/workflows/make-voices.yml`: nút bấm và lịch ban đêm trên GitHub.
- `training/voices.json`: chọn giọng.
- `scripts/make-voices.ts`: lệnh chính.
- `src/server/voiceTargets.ts`: tìm bài chưa có audio.
- `src/server/vieneuTts.ts` và `scripts/vieneu_worker.py`: giọng Việt.
- `src/server/cloudChirpTts.ts`: từ điển Pāli và giọng Anh.
- `src/server/voiceSettings.ts`: đọc cài đặt giọng, đếm ký tự WaveNet.
- `src/server/archiveOrgUpload.ts`: tải lên Archive.org.
