# NotebookLM / OpenNotebook — Quy Trình Gỡ Băng & Dịch Pháp Thoại Theravāda ($0 API)

> **Dùng kèm trực tiếp với:** `training/gemini_burmese_correction_guide.md` (bảng sửa lỗi chính tả tiếng Miến/Pāli & quy tắc dịch chuẩn Theravāda — luôn upload bản mới nhất cùng file này vào NotebookLM).
> **Xem thêm (Audio Overview tóm tắt ngắn & TTS nguyên văn):** `training/notebooklm_audio_overview_prompt.md`.
> **Áp dụng cho:** Tất cả các chuỗi bài giảng (Folder 01, 02, 04, 05...) thuộc **Vipassana Bhavana — Aung Thu Kha Tradition (Ven. Thantitharra)** khi không dùng API có phí.

---

## 1. Thiết lập nguồn (Sources) trong NotebookLM / OpenNotebook

1. Upload **2 file chuẩn** từ thư mục `training/` của repo `dhamma_content`:
   - `training/notebooklm_dhamma_translation_playbook.md` *(file này)*
   - `training/gemini_burmese_correction_guide.md` *(bộ quy tắc sửa lỗi tiếng Miến, Pāli, dịch Việt/Anh)*
2. *(Khuyên dùng)* Upload thêm **1 file mẫu chuẩn** để AI bám sát giọng văn và cấu trúc tiêu đề:
   - `public/assets/discourses/text/Aung Thu Kha/2.004_Naya_Katha_18.7.2025_viet.txt`
3. Upload file âm thanh `.mp3` của các bài pháp thoại cần dịch (ví dụ Folder 04).
4. **Quy tắc chọn nguồn khi chạy từng bài:** Khi dịch bài nào (ví dụ `4.001`), **chỉ tích chọn (check)** đúng 3–4 nguồn: *file audio bài `4.001`* + *2 file quy tắc* + *file mẫu*. Bỏ tích các file audio khác để tránh trộn nội dung giữa các bài.

---

## 2. Cấu hình 1 lần — Custom Instructions (Configure Chat → Custom)

Dán nguyên văn đoạn sau vào mục **Configure Chat → Custom** của NotebookLM:

```text
Bạn là biên tập viên và dịch giả Phật học Nguyên thủy (Theravāda Vipassanā, truyền thống Thiền viện Aung Thu Kha — Ngài Thiền sư Ven. Thantitharra).
Luôn đọc và tuân thủ tuyệt đối mọi quy tắc trong hai file nguồn `notebooklm_dhamma_translation_playbook.md` và `gemini_burmese_correction_guide.md`:
1. KHÔNG tóm tắt; gỡ băng và dịch đầy đủ từng ý, giữ nguyên ví dụ và câu hỏi tu từ của Ngài Thiền sư.
2. Không bịa mốc thời gian [MM:SS]; chia bài theo từng đoạn mạch ý trên đúng 1 dòng và đánh mã neo [P01], [P02]... để 3 ngôn ngữ Miến / Anh / Việt khớp chính xác 1-1 từng dòng.
3. Tuân thủ chặt thuật ngữ Theravāda chuẩn: thiện nam tín nữ; Phật Bảo, Pháp Bảo, Tăng Bảo; Đạo, Quả và Niết-bàn; Bát Quan Trai Giới; bậc A-la-hán; năm Dương lịch = năm ME + 638.
4. Không thêm lời chào, giải thích, ghi chú dịch giả, hay ký tự ngoại lai; không để sót chữ Miến trong bản tiếng Anh/Việt.
```

---

## 3. Quy tắc thư mục lưu trữ, đặt tên file & cấu trúc văn bản

### 3.1. Nơi lưu file trong repo `dhamma_content`

| Loại dữ liệu | Đường dẫn chuẩn trong repo | Ghi chú |
|---|---|---|
| **3 file văn bản** (`burm`, `eng`, `viet`) | `public/assets/discourses/text/Aung Thu Kha/` | Bắt buộc có đủ cả 3 hậu tố `_burm.txt`, `_eng.txt`, `_viet.txt` |
| **Metadata & link Drive audio gốc** | `public/content/archive.json` | Thêm key `"Aung Thu Kha::Aung Thu Kha::<series>.<NNN>"` |
| **Audio tiếng Miến gốc** | Giữ trên **Google Drive công khai** | **KHÔNG** commit MP3 Miến gốc lên GitHub; chỉ gắn link vào `externalAudioUrls.burm` |
| **Audio EN / VI** *(khi chạy TTS sau này)* | `public/assets/discourses/audio/Aung Thu Kha/<series>_eng/` và `<series>_viet/` | Định dạng 64 kbps mono `.mp3` |

### 3.2. Quy tắc đặt tên file gốc (`baseFilename`)

- **Có ngày giảng:** `<series>.<NNN>_<Ten_Chuoi>_<D.M.YYYY>_{burm,eng,viet}.txt`
  - Ví dụ Folder 02: `2.004_Naya_Katha_18.7.2025_viet.txt`
  - Ví dụ Folder 04: `4.001_Dhamma_Talk_12.5.2025_viet.txt` *(hoặc tên chuỗi riêng như `4.001_Satipatthana_12.5.2025_viet.txt`)*
- **Không có ngày giảng:** `<series>.<NNN>_<Ten_Chuoi>_{burm,eng,viet}.txt`
  - Ví dụ: `4.001_Dhamma_Talk_burm.txt`, `4.001_Dhamma_Talk_eng.txt`, `4.001_Dhamma_Talk_viet.txt`
- **Cấm tuyệt đối:** Không dùng `%20`, khoảng trắng hay ký tự đặc biệt trong tên file (dùng dấu gạch dưới `_`). Thư mục cha là `Aung Thu Kha` (không bao giờ tạo `Aung%20Thu%20Kha`).

### 3.3. Quy tắc xử lý khi KHÔNG có mốc thời gian `[MM:SS]`

Hệ thống web (`src/data/lectures.ts`) và bộ kiểm tra CI (`scripts/audit-site-integrity.ts`) **hỗ trợ hoàn toàn bản dịch không có `[MM:SS]`** bằng cách căn 3 cột song ngữ theo **chỉ số dòng (1-to-1 line alignment)**:

1. **Dòng 1:** Tiêu đề bài giảng (tối đa 1 dòng tiêu đề).
2. **Dòng 2 trở đi:** Mỗi đoạn mạch ý (2–5 câu hoàn chỉnh) nằm trên **đúng 1 dòng duy nhất** (không bấm Enter ngắt dòng giữa đoạn).
3. **Khớp số dòng tuyệt đối:** Tổng số dòng không trống của `_burm.txt`, `_eng.txt` và `_viet.txt` **PHẢI BẰNG NHAU CHÍNH XÁC** (nếu không khớp, `npm run audit:site` sẽ báo lỗi `Line count mismatch`).
4. **Cấm rò rỉ văn bản thừa:**
   - Không có lời mở đầu/kết thúc hay ghi chú của AI (`Dưới đây là bản dịch...`, `[Note: ...]`, `(Translator's note...)`, `[Xin lỗi...]`).
   - Phải xóa sạch các số trích dẫn footnote của NotebookLM (`[1]`, `[2]`, `[1, 2]`) và mã neo tạm `[P01]` trước khi lưu file cuối.
5. **Thuần Unicode:**
   - `_eng.txt` và `_viet.txt`: **chỉ chữ Latin + dấu tiếng Việt + dấu Pāli chuẩn** (`ā ī ū ṅ ñ ṭ ḍ ṇ ḷ ṃ`), tuyệt đối không sót chữ Miến/Thái/Ả Rập/Hán.
   - `_burm.txt`: chữ Myanmar Unicode + Latin/Pāli chuẩn, không sót ký tự Thái/Ả Rập.

---

## 4. Quy tắc sinh Tiêu đề 3 ngôn ngữ (chuẩn giống `2.004 - Nayakathā`)

Tiêu đề phải ngắn gọn, phản ánh đúng **chủ đề tu tập cốt lõi** của toàn bài (không dịch máy móc hay đặt chung chung kiểu "Bài giảng số 4"):

| Vị trí | Công thức | Ví dụ chuẩn (`2.004`) |
|---|---|---|
| Dòng 1 `_burm.txt` | `(<series>.<NNN>) <Tên chuỗi/Tên Miến> — <Chủ đề chính> (<Ngày nếu có>)` | `(2.004) နယကထာ — ပညတ်နှင့် ပရမတ်ခွဲခြားရှုမှတ်ပုံ (၁၈.၇.၂၀၂၅)` |
| Dòng 1 `_eng.txt` | `<series>.<NNN>. <Tên chuỗi>: <English Core Topic> (<Month D, YYYY nếu có>)` | `2.004. Nayakathā: Refining Noting Amid Absence or Abundance of Objects and Separating Concept from Reality (July 18, 2025)` |
| Dòng 1 `_viet.txt` | `Số <series>.<NNN>. <Tên chuỗi>: <Chủ đề cốt lõi tiếng Việt> (<D tháng M, YYYY nếu có>)` | `Số 2.004. Nayakathā: Điều Chỉnh Ghi Nhận Khi Ít Hay Nhiều Đề Mục và Tách Khái Niệm Khỏi Chân Đế (18 tháng 7, 2025)` |

*(Nếu chuỗi không có tên riêng như `Nayakathā` hay `Ovādakathā`, bỏ phần `<Tên chuỗi>:` — ví dụ `Số 4.001. <Chủ đề cốt lõi>`. Nếu bài không có ngày giảng, bỏ phần ngày trong ngoặc đơn.)*

---

## 5. Nhắc lại các quy tắc dịch Theravāda trọng tâm

> *Chi tiết đầy đủ hơn luôn tra cứu trong nguồn `training/gemini_burmese_correction_guide.md`.*

- `ဘုရား တပည့်တော် တပည့်တော်မ တို့` / `တပည့်တော် တပည့်တော်မ` / `ဒါယကာ ဒါယိကာမ` → **thiện nam tín nữ** *(KHÔNG dùng "những nam tín nữ", "những nam nữ Phật tử", "những nam nữ đệ tử")*.
- `ဘုရား ရတနာ ၊ တရား ရတနာ ၊ သံဃာ ရတနာ` / `ဗုဒ္ဓရတနာ ၊ ဓမ္မရတနာ ၊ သံဃာရတနာ` → **Phật Bảo, Pháp Bảo, Tăng Bảo** *(EN: Buddha Ratana, Dhamma Ratana, Saṅgha Ratana; KHÔNG dịch lai "Phật Ratanā...")*.
- `ရဟန္တာ` → **bậc A-la-hán** / **Arahant** *(KHÔNG dịch "tỳ-kheo thường")*.
- `မဂ်တရား၊ ဖိုလ်တရား၊ နိဗ္ဗာန်` → **Đạo, Quả và Niết-bàn** / **Path (Magga), Fruition (Phala), and Nibbāna** *(KHÔNG nhầm `မဂ်` với `မေတ္တာ`/Mettā)*.
- `ရှစ်ပါးသီလ` / `ဥပုသ်သီလ` → **Bát Quan Trai Giới** / **Eight Precepts (Uposatha Precepts)**.
- `ဝဋ်ကြွေးချေ` → **Trả nợ luân hồi** / **Settling the Debts of Saṃsāra**.
- `ဗျသနတရား ငါးပါး` → **năm điều bất hạnh (ngũ nạn)** / **five misfortunes (byasana)**.
- Lịch & địa danh Myanmar: **Năm Dương lịch = Năm ME + 638**; `ဝါဆို` = **Waso (An cư kiết hạ)**; `လေးမျက်နှာ` = **Lemyethna**; `ဟင်္သာတ` = **Hinthada**.
- **Quy tắc bảo mật (ADR-009):** Tuyệt đối không ghi bất kỳ địa chỉ Gmail cá nhân nào vào bản dịch hay metadata.

---

## 6. Bộ Prompt Copy-Paste dùng cho từng bài

### Prompt 1 — Tạo Tiêu đề + JSON `archive.json` + Bản gỡ băng tiếng Miến (`_burm.txt`)

*(Thay `4.001` và `<tên file audio>` trước khi gửi)*

```text
Hãy làm việc CHỈ với tệp âm thanh bài [4.001 — <tên file audio>] và tuân thủ 100% hai file nguồn `notebooklm_dhamma_translation_playbook.md` và `gemini_burmese_correction_guide.md`.

Thực hiện đúng 2 phần sau:

PHẦN A — TIÊU ĐỀ, TÊN FILE & JSON `archive.json`:
1. Đề xuất tên file gốc theo mẫu `4.001_<Ten_Chuoi>[_<D.M.YYYY>]`.
2. Xuất đúng 1 khối JSON để dán vào `public/content/archive.json` (tạo tiêu đề 3 ngôn ngữ chuẩn theo mục 4 của playbook):
```json
"Aung Thu Kha::Aung Thu Kha::4.001": {
  "lineage": "Aung Thu Kha Tradition",
  "sayadaw": "Ven. Thantitharra",
  "number": "4.001",
  "slugTitle": "<Chuỗi nếu có> — <English core topic>",
  "title": {
    "vi": "<Chuỗi nếu có>: <Chủ đề cốt lõi tiếng Việt>",
    "en": "<Chuỗi nếu có>: <English core topic>",
    "my": "<Tiêu đề tiếng Miến ngắn gọn> (<Ngày nếu có>)"
  },
  "dateRaw": "<D.M.YYYY hoặc \"\">",
  "keywords": [],
  "externalAudioUrls": {
    "burm": "https://drive.usercontent.google.com/download?id=<DÁN_DRIVE_FILE_ID>&export=download&confirm=t"
  }
}
```

PHẦN B — BẢN GỠ BĂNG TIẾNG MIẾN ĐẦY ĐỦ (`_burm.txt`):
- Dòng 1: `(4.001) <Tiêu đề tiếng Miến>`
- Từ dòng 2 trở đi: gỡ băng ĐẦY ĐỦ từ đầu đến cuối (KHÔNG tóm tắt, KHÔNG bỏ sót ví dụ), chia thành từng đoạn mạch ý (2–5 câu/đoạn, mỗi đoạn viết liền trên đúng 1 dòng duy nhất), mở đầu bằng mã neo `[P01] `, `[P02] `, `[P03] `...
- Nếu bài dài vượt giới hạn 1 lượt trả lời, dừng gọn ở cuối một đoạn `[Pxx]` và ghi dòng cuối đúng chữ: `---CÒN TIẾP TỪ [Pxx+1]---`.
```

**Prompt gọi viết tiếp** *(khi bài dài bị dừng ở `[Pxx]`)*:
```text
Viết tiếp đầy đủ bản tiếng Miến bài 4.001 từ [Pxx+1] cho đến hết bài. Giữ nguyên quy tắc đánh số [Pxx], mỗi đoạn 1 dòng, không tóm tắt, không thêm giải thích.
```

---

### Prompt 2A — Dịch sang Tiếng Anh (`_eng.txt`) khớp 1-1

*(Với bài dài > 40 đoạn, có thể chạy theo từng lô 25–30 đoạn: `[P01]`–`[P30]`, rồi `[P31]`–`[P60]`...)*

```text
Dựa trên toàn bộ các đoạn tiếng Miến từ [P01] đến [P cuối] của bài 4.001 và tuân thủ 100% `gemini_burmese_correction_guide.md`:

Hãy xuất BẢN DỊCH TIẾNG ANH (`_eng.txt`) đầy đủ, văn phong Theravāda trang nghiêm, rõ ràng:
- Dòng 1: `4.001. <Tiêu đề tiếng Anh từ Phần A>` (thêm `(<Month D, YYYY>)` nếu có ngày giảng).
- Từ dòng 2 trở đi: dịch CHÍNH XÁC 1-1 từng đoạn từ `[P01]` đến `[P cuối]`, giữ đúng mã `[P01] `, `[P02] `... ở đầu mỗi dòng.
- Tuyệt đối KHÔNG gộp đoạn, KHÔNG tách thêm đoạn, KHÔNG tóm tắt, KHÔNG thêm ghi chú dịch giả, KHÔNG để sót chữ Miến.
```

---

### Prompt 2B — Dịch sang Tiếng Việt (`_viet.txt`) khớp 1-1

```text
Dựa trên đúng các đoạn [P01] đến [P cuối] của bài 4.001 và tuân thủ 100% `gemini_burmese_correction_guide.md` (đặc biệt: thiện nam tín nữ; Phật Bảo, Pháp Bảo, Tăng Bảo; Đạo, Quả và Niết-bàn; Bát Quan Trai Giới; năm ME + 638):

Hãy xuất BẢN DỊCH TIẾNG VIỆT (`_viet.txt`) đầy đủ, trang nghiêm, tự nhiên theo văn phong giảng pháp Theravāda:
- Dòng 1: `Số 4.001. <Tiêu đề tiếng Việt từ Phần A>` (thêm `(<D tháng M, YYYY>)` nếu có ngày giảng).
- Từ dòng 2 trở đi: dịch CHÍNH XÁC 1-1 từng đoạn từ `[P01]` đến `[P cuối]`, giữ đúng mã `[P01] `, `[P02] `... ở đầu mỗi dòng.
- Tuyệt đối KHÔNG gộp đoạn, KHÔNG tách thêm đoạn, KHÔNG tóm tắt, KHÔNG thêm ghi chú dịch giả, KHÔNG để sót chữ Miến.
```

---

### Prompt 3 *(Tùy chọn)* — Trích xuất thuật ngữ Pāli mới cho Flashcard

```text
Từ bài 4.001 vừa dịch, liệt kê 3–6 thuật ngữ Pāli quan trọng xuất hiện trong bài theo đúng định dạng JSON của `src/data/paliExtracted.json` và tuân thủ Mục 3 (Quy tắc phát âm Pāli & tiếng Miến) trong `gemini_burmese_correction_guide.md`. Lưu ý `phoneticEn` và `phoneticMy` chỉ dùng chữ Latin ASCII + dấu gạch ngang (không có chữ Miến, không dấu chấm `.`).
```

---

## 7. Checklist 30 giây sau khi lưu file vào `dhamma_content`

1. **Làm sạch file văn bản (Find & Replace dùng Regex trên cả 3 file):**
   - Xóa mã neo tạm ở đầu dòng: thay `^\[P\d+\]\s*` bằng rỗng `""`.
   - Xóa số footnote NotebookLM nếu bị dính: thay `\s*\[\d+(?:,\s*\d+)*\]` bằng rỗng `""`.
2. **Kiểm tra khớp số dòng:** Đảm bảo 3 file `_burm.txt`, `_eng.txt`, `_viet.txt` có **cùng tổng số dòng không trống** (Dòng 1 = Tiêu đề, Dòng 2..N = Đoạn 1..N-1).
3. **Cập nhật `public/content/archive.json`:** Dán block JSON từ Phần A và điền đúng `<DRIVE_FILE_ID>` công khai của file MP3 gốc.
4. **Chạy bộ kiểm tra tự động trước khi commit/push:**
   ```bash
   npm run dict:sync
   npm run audit:site
   ```
   *(Nếu có từ Pāli có dấu mới trong `_viet.txt` chưa nằm trong `training/pali_viet_tts_dictionary.csv`, `dict:sync` sẽ báo rõ danh sách từ cần bổ sung.)*
