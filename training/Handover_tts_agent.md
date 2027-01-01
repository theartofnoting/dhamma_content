# Handover Tài Liệu Cho Agent Dịch Thuật & TTS (`Handover_tts_agent.md`)

> **Ngày bàn giao:** 2026-12-17  
> **Dự án:** Vipassana Bhavana — Theravāda Dhamma Archive (`https://theartofnoting.com`)  
> **Repository chính:** `theartofnoting/dhamma_content` (branch `main`, deploy tĩnh 100% lên GitHub Pages)  
> **Pipeline TTS phụ trợ (Colab/CIT):** `theartofnoting/dhamma-viet-tts-pipeline`  
> **Mục tiêu tài liệu:** Giúp agent tiếp theo (Claude Code, Codex, Antigravity, Gemini CLI, Colab hoặc AI Studio) nắm toàn bộ ngữ cảnh, quy tắc ngôn ngữ Pāli/Miến/Việt, hiện trạng từng series và danh sách ưu tiên để tiếp tục công việc dịch thuật & TTS ngay lập tức mà không lặp việc hoặc làm hỏng chuẩn dự án.

---

## 1. Các Nguyên Tắc Bắt Buộc (Hard Rules — Đọc Trước Khi Chạy Bất Kỳ Lệnh Nào)

1. **Đọc `CONTEXT.md` trước tiên:** Mọi quy tắc kiến trúc và ràng buộc dự án nằm trong `CONTEXT.md`.
2. **Chi phí AI lúc chạy web = $0 (Zero Runtime AI Cost):**
   - Toàn bộ TTS và dịch thuật chỉ được chạy **offline** (CLI cục bộ, Colab GPU hoặc NotebookLM), xuất ra file tĩnh (`64 kbps mono 24 kHz .mp3` cho pháp thoại, `.wav` cho thẻ Pāli) rồi commit vào GitHub.
   - Tuyệt đối không tạo route `/api/*` gọi TTS/LLM theo lượt truy cập của người dùng web.
3. **Không bao giờ ghi đè audio đã hoàn chỉnh** trừ khi người dùng yêu cầu sửa lỗi phát âm hoặc bản dịch cụ thể.
4. **Cấm rò rỉ Gmail cá nhân (ADR-009):** Không bao giờ ghi địa chỉ email cá nhân của maintainer hay Sayadaw vào bất kỳ file nào trong repo (`training/`, `src/`, `public/`, tests, commit message).
5. **Giới hạn dung lượng GitHub (`< 750 MB` cảnh báo, `< 950 MB` CI fail):**
   - File ghi âm tiếng Miến gốc (40–60 MB/bài) của Folder 01, 02, 04 **giữ trên Google Drive** và phát qua `externalAudioUrls.burm` trong `public/content/archive.json` — **không commit vào GitHub**.
   - Audio EN/VI luôn nén chuẩn **`64 kbps` mono `24 kHz` MP3** (~0.48 MB/phút).
6. **Cảnh báo quan trọng khi chạy trong AI Studio Sandbox:**
   - Khi tạo file nhị phân `.mp3` dung lượng lớn (`> 3–5 MB`) trong AI Studio container, nếu phiên bị sleep/snapshot trước khi push sạch, file có thể bị cắt cụt thành `.tmp.mp3` hoặc mất khi reload container (đã từng xảy ra với `4.004` — hai file `.tmp.mp3` lỗi đã được dọn ở bản local này, cần commit để xóa sạch trên GitHub).
   - **Khuyến nghị:** Với bài dài (`> 10 phút` / `> 5 MB`), ưu tiên chạy agent cục bộ (CLI trên máy có `git push` trực tiếp) hoặc Colab GPU rồi push thẳng lên `theartofnoting/dhamma_content`.

---

## 2. Bản Đồ Kho Tri Thức & Single Source of Truth (SSOT)

| File | Vai trò | Lưu ý bắt buộc |
|---|---|---|
| `CONTEXT.md` | Hiến pháp dự án & checklist kiểm thử | Đọc đầu tiên trước mọi chỉnh sửa |
| `training/gemini_burmese_correction_guide.md` | Quy tắc sửa ASR tiếng Miến, chuẩn dịch Việt Theravāda (Mục 2) & quy tắc phát âm Pāli/Miến (Mục 3) | **Bắt buộc nhúng vào mọi prompt dịch & TTS** |
| `training/burmese_corrections.jsonl` | 35 cặp sửa lỗi chính tả tiếng Miến/Pāli đã kiểm chứng | Khi thêm lỗi mới → chạy `npm run dict:sync -- --write-guide` |
| `training/pali_viet_tts_dictionary.csv` | **991 mục phiên âm Pāli → tiếng Việt** (phủ 100% 47 file `*_viet.txt`) | Được `src/server/geminiTts.ts` tự động nạp khi chạy TTS tiếng Việt; tương thích CIT Voice Studio / Colab / NotebookLM |
| `src/data/paliExtracted.json` | **SSOT** của thẻ học Pāli trích xuất (**101 thuật ngữ**, cộng 44 thẻ lõi ở `src/data/paliGlossary.ts` = **145 flashcards**) | Chỉ sửa file này, sau đó chạy `npm run dict:sync` để đồng bộ sang `training/extracted_pali_terms.json` |
| `training/extracted_pali_terms.json` | Bản gương tự động của `src/data/paliExtracted.json` | Không sửa tay — tự cập nhật qua `npm run dict:sync` |
| `src/server/geminiTts.ts` | Động cơ Gemini TTS resumable (`generateDiscourseAudioResumable`), tự động chèn gợi ý Pāli từ `PALI_GLOSSARY` + CSV + `paliExtracted.json` và tự bỏ qua model hết quota ngày | Luôn dùng hàm này khi chạy Gemini TTS |
| `public/content/archive.json` | Metadata tiêu đề, mô tả, từ khóa, link Drive tiếng Miến (`externalAudioUrls.burm`) | Đăng ký bài mới tại đây nếu thêm từ Google Drive |
| `training/drive_pipeline_state.json` | Tiến độ Folder 01 (`1.001`–`1.010`) | Cập nhật ngay sau mỗi bài hoàn thành |
| `training/drive_folder_02_state.json` | Tiến độ Folder 02 (`2.001`–`2.012`) | Cập nhật ngay sau mỗi bài hoàn thành |
| `talks/notebooklm_dhamma_translation_playbook.md` (repo `dhamma-viet-tts-pipeline`) | Quy trình dùng NotebookLM dịch bài mới | Dùng khi phiên âm/dịch bài mới từ Drive |
| `training/notebooklm_audio_overview_prompt.md` | Prompt chuẩn tạo Audio Overview trên NotebookLM với phát âm Pāli chuẩn | Luôn tích đúng 3 nguồn khi dùng NotebookLM |

---

## 3. Hiện Trạng Chính Xác Từng Series (Kiểm Chứng Từ Disk & GitHub `main`)

Tất cả văn bản nằm ở `public/assets/discourses/text/Aung Thu Kha/`.  
Tất cả audio EN/VI đặt theo quy ước `public/assets/discourses/audio/Aung Thu Kha/<series>_{eng,viet}/<stem>_{eng,viet}.mp3` (module `src/shared/catalog.ts` tự động nhận diện mọi thư mục dạng `<số>_eng`, `<số>_viet` như `1_eng`, `2_eng`, `3_eng`, `4_eng`).

### Tổng quan 4 Series (46 bài pháp thoại đã có đủ 3 bản văn bản `burm` / `eng` / `viet`)

| Series | Tên bộ bài | Nguồn Drive | Văn bản 3 ngôn ngữ | Pāli Flashcards | Audio EN | Audio VI | Ghi chú |
|---|---|---|---|---|---|---|---|
| **Folder 03** (`001`–`012`) | Ovāda Kathā | Đã lưu repo | **12/12 xong** (đã hiệu đính Miến) | Đã trích xuất | **12/12 xong** | **12/12 xong** | Hoàn chỉnh 100% (kể cả `3_burmese` trên GitHub) |
| **Folder 01** (`1.001`–`1.010`) | 01 အထွေထွေ (Tổng hợp, Drive có ~235 bài) | `1Z2hI2Qz6ZDDCv7dPpwC75rn3CN9MnGjS` | **10/10 xong** (`1.001`–`1.010`) | Đã trích xuất | **5/10 xong** (`1.004–1.008`) | **7/10 full** (`1.001–1.002` trên Drive + `1.004–1.008` trên repo) | `1.004`–`1.008` đã hoàn chỉnh 100% cả EN & VI (bao gồm `1.007_eng`: 205.4s, 1,605 KB). Còn thiếu EN cho `1.001, 1.002, 1.003, 1.009, 1.010` và VI cho `1.003, 1.009, 1.010`. |
| **Folder 02** (`2.001`–`2.012`) | 02 နယကထာ (Naya Kathā) | `1_29B1ZopWsiwOmCal5thD4835MKcmd8U` | **12/12 xong** | Đã trích xuất | **0/12** | **0/12** | Bài dài (33k–50k ký tự/bài), thích hợp chạy Colab GPU / batch dài |
| **Folder 04** (`4.001`–`4.012`) | Chuyên đề Pháp hành (Kilesa, Upādānakkhandha, 31 cõi, Bhavaṅga, Sacca 4, Papañca…) | `1VXPtPaRY06hp9avf1dHZEugAdtajlvzK` | **12/12 xong** (đã xóa `[P01]` & `*...*`, đăng ký `archive.json`) | **Đã thêm 26 thẻ lõi** (`dict:sync` xanh) | **2/12 xong** (`4.003`, `4.004`) | **1/12 xong** (`4.004`) | `4.004` xong 100% EN+VI (`4.004_viet` 18m43s, `4.004_eng` 19m57s); `4.003_eng` xong (20m57s). Tiếp theo ưu tiên `4.003_viet` rồi `4.001`, `4.002`, `4.009`. |
| **Pāli Flashcard Audio** | `public/assets/pali/audio/` | Sinh từ `paliGlossary.ts` + `paliExtracted.json` (`npm run tts:pali:native`) | — | **145 thuật ngữ** (580 clip 4 ngôn ngữ) | **580/580 MP3 bản xứ xong** (~6.8 MB) | — | Pāli (giọng Sinhala Theravāda `si`), Miến (`my`), Việt (`vi`), Anh (`en`). Khi thêm thẻ Pāli mới chỉ cần chạy `npm run tts:pali:native` |

---

## 4. Hàng Đợi Ưu Tiên TTS Tiếp Theo (Sắp Từ Ngắn → Dài)

Nếu dùng Gemini TTS miễn phí (~20 request/ngày `gemini-3.8-flash-lite-tts` + 10 request/ngày `gemini-3.8-flash-tts` = 30 chunks/ngày, mỗi chunk ~1,600–2,000 ký tự), nên làm đúng theo thứ tự từ ngắn lên dài sau:

### Nhóm 1 — Đã hoàn thành đợt 2026-12-18 (30/30 free chunks)
- ~~`1.007_Dhamma_Talk` (EN)~~ — **XONG** (`1_eng/1.007_Dhamma_Talk_eng.mp3`, 205.4s, 1,605 KB).
- ~~`4.004_Bhavanga_Citta_19.7.2025` (VI + EN)~~ — **XONG** (`4_viet/` 1122.9s / 8,773 KB, `4_eng/` 1197.1s / 9,352 KB).
- ~~`4.003_Bhava_31_19.2.2025` (EN)~~ — **XONG** (`4_eng/4.003_Bhava_31_19.2.2025_eng.mp3`, 1257.0s, 9,821 KB).

### Nhóm 2 — Folder 04 ngắn nhất tiếp theo (~15k–18.4k ký tự ≈ 9–12 chunks/file)
1. **`4.003_Bhava_31_19.2.2025`** — **CHỈ CÒN THIẾU VI** (`15,014` ký tự, 9 chunks → `4_viet/4.003_Bhava_31_19.2.2025_viet.mp3`).
2. **`4.001_Kilesa_Thone_Myo_22.9.2024`** — VI: `15,592` ký tự (10 chunks), EN: `15,733` ký tự (9 chunks) → `4_viet/` & `4_eng/`
3. **`4.002_Upadanakkhandha_17.11.2024`** — VI: `15,966` ký tự (10 chunks), EN: `18,476` ký tự (12 chunks)
4. **`4.009_Kamma_Cause_Effect_6.4.2026`** — VI: `16,538` ký tự (11 chunks), EN: `17,637` ký tự (11 chunks)

### Nhóm 3 — Folder 04 trung bình (~21k–26.5k ký tự ≈ 11–14 chunks/file)
7. **`4.005_Avijja_Tanha_19.8.2025`** — VI: `21,104`c | EN: `23,232`c
8. **`4.010_Sacca_4_19.5.2026`** — VI: `21,372`c | EN: `23,911`c
9. **`4.008_Vedana_Anupassana_18.1.2026`** — VI: `21,713`c | EN: `23,908`c
10. **`4.006_Vatta_Thone_Pa_20.9.2025`** — VI: `21,776`c | EN: `23,586`c
11. **`4.012_Papanca_Thone_Pa_24.8.2026`** — VI: `22,419`c | EN: `22,811`c
12. **`4.011_Sacca_4_Part2_20.5.2026`** — VI: `25,208`c | EN: `26,583`c
13. **`4.007_Ditthi_8_20.10.2025`** — VI: `25,411`c | EN: `26,030`c

### Nhóm 4 — Folder 02 & Folder 01 dài (33k–65k ký tự — khuyến nghị Colab GPU / batch có resume)
- **Folder 02 (`2.001`–`2.012`):** ngắn nhất là `2.010` (VI 33.3k / EN 36.2k), `2.007` (VI 34.2k / EN 35.6k), `2.012` (VI 34.9k / EN 35.9k), dài nhất `2.001` (VI 45.0k / EN 49.7k).
- **Folder 01 dài (`1.001`, `1.002`, `1.003`, `1.009`, `1.010`):** 52k–65.7k ký tự/bài. *(Lưu ý: `1.001` VI và `1.002` VI hiện chỉ là mẫu thử ~2.5 phút, cần thay bằng bản đầy đủ khi render).*
- **Sau khi xong `1.001`–`1.010`:** Tiếp tục dịch & nhập các bài tiếp theo (`1.011` → `1.235`) từ Google Drive Folder 01 theo quy trình "cuốn chiếu" từng bài.

---

## 5. Quy Tắc Dịch Thuật, Chính Tả & Phát Âm Pāli Bắt Buộc

Mọi agent làm dịch thuật hoặc TTS **phải tuân thủ đồng thời 3 quy tắc sau**:

### 5.1. Quy tắc thuật ngữ Việt Theravāda (đã ghi cố định trong `training/gemini_burmese_correction_guide.md`)
- `ဘုရား တပည့်တော် တပည့်တော်မ တို့` / `ဒါယကာ ဒါယိကာမ` → luôn dịch là **`thiện nam tín nữ`** (hoặc *hàng thiện nam tín nữ*), không dịch "nam nữ Phật tử đệ tử" hay "thí chủ nam nữ".
- `ဘုရား ရတနာ`, `တရား ရတနာ`, `သံဃာ ရတနာ` → luôn dịch là **`Phật Bảo, Pháp Bảo, Tăng Bảo`** (tuyệt đối không để `Phật Ratanā / Pháp Ratanā / Tăng Ratanā`).
- Các lỗi ASR tiếng Miến phải kiểm soát: `ရဟန္တာ`, `မဂ်/ဖိုလ်/နိဗ္ဗာန်`, `သမာဒိယာမိ`, `အနမတဂ္ဂ သံသရာ`, `ဗျသန`, `ဝါဆိုလဆန်း`, `လေးမျက်နှာ`, và đổi Myanmar Era (`ME + 638 = Năm Dương lịch`).

### 5.2. Vệ sinh văn bản (`*_burm.txt`, `*_eng.txt`, `*_viet.txt`)
- Tối đa 1 dòng `Title` ở đầu file; không để meta-note của AI, không để mã neo `[P01]`, không để dấu sao Markdown `*...*`.
- Số dòng / mốc thời gian căn chỉnh 1-1 giữa 3 bản `burm` / `eng` / `viet`.
- Ngoại lệ có khai báo dữ liệu: khi recording có các lời nói nguyên gốc độc lập (ví dụ tiếng của giảng sư và tiếng thông dịch), đặt `transcriptAlignment: "independent"` và `transcriptLanguages` đúng 2–3 ngôn ngữ thực sự có TXT trong `archive.json`. Mỗi bản giữ nguyên thứ tự nội dung, không ép khớp dòng hoặc thêm lời dịch/âm thanh giả; giao diện đọc từng ngôn ngữ riêng. Chỉ gắn audio theo ngôn ngữ khi bản audio tương ứng thực sự đã được xác minh.
- Không để lọt ký tự tiếng Miến trong file `_eng.txt` hoặc `_viet.txt`.

### 5.3. Chuẩn phát âm Pāli & Flashcard
- **Pāli chuẩn Theravāda:** `a` ngắn đọc như `ă/ơ` nhẹ (`uh`), `ā` dài đọc `aa`, `c` luôn đọc **`ch`**, `ñ` đọc **`nh`/`ny`**, `r` rung nhẹ rõ ràng (**tuyệt đối không đọc thành `d/z`**), `Saṃsāra` = `sum-SAA-rah` / `Săm-sa-ra`, `Uccāsayana-mahāsayana` = `oot-chah-sa-ya-na ma-hah-sa-ya-na`.
- **Phiên âm tiếng Miến (Sayadaw phonology):** `သံသရာ` = `thun-dha-ya`, `သီလ` = `thee-la`, `သမာဓိ` = `tha-ma-dee`, `နိဗ္ဗာန်` = `nayk-ban`.
- **Định dạng Flashcard (`src/data/paliExtracted.json`):**
  - `phoneticEn` và `phoneticMy`: chỉ dùng chữ Latin ASCII + dấu gạch ngang/khoảng trắng (cấm chữ Miến, cấm dấu chấm `.`).
  - `phoneticVi`: chỉ dùng chữ Latin tiếng Việt + dấu gạch ngang/khoảng trắng.
  - Mọi từ Pāli có dấu phụ mới xuất hiện trong `*_viet.txt` phải bổ sung vào `training/pali_viet_tts_dictionary.csv`.

---

## 6. Hướng Dẫn Chạy 3 Luồng TTS Thực Tế

### Luồng A — Gemini TTS CLI (Resumable, tự động nạp 991 từ Pāli)
`src/server/geminiTts.ts` đã được nâng cấp:
- `buildStyleDirective()` tự động kết hợp: (1) core `PALI_GLOSSARY`, (2) toàn bộ 991 mục từ `training/pali_viet_tts_dictionary.csv` (cho VI), và (3) `src/data/paliExtracted.json` (cho EN & fallback VI), chèn tối đa +18 gợi ý Pāli khớp đúng đoạn văn đang đọc.
- `generateDiscourseAudioResumable()` tự lưu từng chunk vào `training/.tts_resume/<job>/chunk_NNN.wav`, tự nhớ `exhaustedModels` khi một model hết quota ngày để chuyển sang model dự phòng ngay lập tức, rồi tự ghép & nén thành `64 kbps mono 24 kHz MP3`.

Ví dụ lệnh chạy cho 1 bài cụ thể (lưu ý bọc `(async () => { ... })()` khi dùng `tsx -e`):
```bash
mkdir -p "public/assets/discourses/audio/Aung Thu Kha/1_eng"
npx --yes tsx -e '
import { generateDiscourseAudioResumable } from "./src/server/geminiTts.ts";
(async () => {
  const res = await generateDiscourseAudioResumable({
    inputTextPath: "public/assets/discourses/text/Aung Thu Kha/1.007_Dhamma_Talk_eng.txt",
    outputAudioPath: "public/assets/discourses/audio/Aung Thu Kha/1_eng/1.007_Dhamma_Talk_eng.mp3",
    resumeDir: "training/.tts_resume/1.007_eng",
    lang: "eng",
    maxChars: 1600,
    paceDelayMs: 2200,
  });
  console.log(JSON.stringify(res));
})().catch((e) => { console.error(e); process.exit(1); });
'
```
- Với bài dài hơn (`4.004`, `4.003`…): dùng `maxChars: 2000`, `paceDelayMs: 2200`.
- **Sau khi hoàn tất**, bắt buộc kiểm tra chất lượng âm thanh và dọn thư mục tạm:
```bash
ffprobe -v error -show_entries format=duration,size,bit_rate -show_entries stream=sample_rate,channels -of compact "<file.mp3>"
ffmpeg -i "<file.mp3>" -af volumedetect -f null - 2>&1 | grep -E "mean_volume|max_volume"
rm -rf training/.tts_resume
```
Tiêu chuẩn đạt: `sample_rate=24000`, `channels=1`, `bit_rate≈64000`, `mean_volume` khoảng `-23 dB` đến `-18 dB`, `max_volume < -1.0 dB` (không bị rè/clipping), dung lượng khớp với thời lượng (~480 KB/phút).

### Luồng B — Colab GPU / CIT Voice Studio (cho các bài dài Folder 01/02/04)
- Dùng repo `theartofnoting/dhamma-viet-tts-pipeline` kết hợp bảng phiên âm `training/pali_viet_tts_dictionary.csv`.
- Xuất MP3 `64 kbps mono 24 kHz`, đặt đúng đường dẫn:
  - Folder 01: `public/assets/discourses/audio/Aung Thu Kha/1_{eng,viet}/1.NNN_Dhamma_Talk_{eng,viet}.mp3`
  - Folder 02: `public/assets/discourses/audio/Aung Thu Kha/2_{eng,viet}/2.NNN_Naya_Katha_<date>_{eng,viet}.mp3`
  - Folder 04: `public/assets/discourses/audio/Aung Thu Kha/4_{eng,viet}/4.NNN_<Topic>_<date>_{eng,viet}.mp3`

### Luồng C — NotebookLM Audio Overview (bản nghe tóm tắt / giảng giải)
- Đọc prompt mẫu sẵn tại `training/notebooklm_audio_overview_prompt.md`.
- Khi tạo Audio Overview cho 1 bài cụ thể, **chỉ tích chọn đúng 3 nguồn**:
  1. File văn bản của đúng bài đó (`*_viet.txt` hoặc `*_eng.txt`)
  2. `training/gemini_burmese_correction_guide.md`
  3. `training/pali_viet_tts_dictionary.csv` *(nếu NotebookLM không nhận `.csv`, đổi đuôi bản sao sang `.txt` trước khi tải lên)*.

---

## 7. Checklist Bắt Buộc Trước Khi Commit / Push Lên GitHub

```bash
# 1. Đảm bảo không còn file tạm .tts_resume hoặc .tmp.mp3 hoặc đường dẫn chứa %20
rm -rf training/.tts_resume
find public/assets -name '*.tmp*' -o -name '*%20*'

# 2. Đồng bộ từ điển & kiểm tra phủ 100% Pāli CSV + parity hướng dẫn tiếng Miến
npm run dict:sync

# 3. Chạy toàn bộ unit tests (hiện có 62/62 tests xanh)
npm test

# 4. Kiểm tra TypeScript, toàn vẹn site và build tĩnh
npm run lint
npm run audit:site
npm run build
```

> **Lưu ý khi chạy `npm run audit:site` ở môi trường không chứa 12 file `3_burmese/*.mp3` nặng từ GitHub:** 12 lỗi thiếu file `3_burmese` là bình thường ở môi trường nhẹ (các file đó đã có sẵn trên GitHub `main`); **mọi lỗi khác (dictionary parity, CSV Pāli coverage, transcript alignment, `.tmp` files, `%20` paths) bắt buộc phải bằng `0`**.
