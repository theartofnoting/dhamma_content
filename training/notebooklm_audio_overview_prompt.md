# NotebookLM Audio Overview — Hướng Dẫn & Prompt Tóm Tắt Pháp Thoại (Chuẩn Phát Âm Pāli)

> **Lưu ý quan trọng về phạm vi sử dụng:**
> - **NotebookLM Audio Overview** chỉ dùng để tạo **bản nghe tóm tắt / giới thiệu ngắn (5–10 phút)** cho từng bài pháp thoại (chọn từng bài một, không hỗ trợ chạy hàng loạt).
> - **KHÔNG** dùng Audio Overview để thay thế file audio đọc nguyên văn 1-1 trên website (`4_viet/*.mp3`, `4_eng/*.mp3`), vì Audio Overview tự diễn giải/rút gọn nội dung nên âm thanh sẽ không khớp với văn bản transcript.

---

## 1. Giải pháp TTS đọc nguyên văn 1-1 ($0 chi phí) cho toàn bộ Folder

Sau khi dùng `talks/notebooklm_dhamma_translation_playbook.md` (repo `dhamma-viet-tts-pipeline`) để dịch ra đủ 3 file `.txt` (`_burm.txt`, `_eng.txt`, `_viet.txt`):

- **Audio tiếng Việt (`<series>_viet/*.mp3`):** Chạy trên **Google Colab miễn phí** bằng repo `theartofnoting/dhamma-viet-tts-pipeline` (CIT Voice Studio + bảng `dictionaries/pali_viet_tts_dictionary.csv` chuẩn phát âm Pāli, khớp nguyên văn 100%). Nhớ chạy `npm run dict:sync` bên `dhamma_content` trước để bổ sung từ Pāli mới vào CSV.
- **Audio tiếng Anh (`<series>_eng/*.mp3`):**
  - Chạy cuốn chiếu miễn phí bằng **Gemini TTS Free Tier** trong repo này (`src/server/geminiTts.ts`, đã tích hợp sẵn bảng phát âm Pāli); hoặc
  - Chạy hàng loạt $0 trên Colab bằng **Kokoro-82M / Edge-TTS** kết hợp từ điển phiên âm Pāli tiếng Anh.

---

## 2. Nguồn cần nạp & tích chọn khi tạo Audio Overview trên NotebookLM

Khi tạo bản nghe tóm tắt cho một bài cụ thể (ví dụ `4.001`), **chỉ tích chọn (check)** đúng 3 nguồn sau (bỏ tích các bài khác):

1. File văn bản của đúng bài đó (`4.xxx_..._viet.txt` hoặc `4.xxx_..._eng.txt`).
2. `training/gemini_burmese_correction_guide.md` *(Mục 3 chứa quy tắc phát âm Pāli & tiếng Miến chuẩn)*.
3. `training/pali_viet_tts_dictionary.csv` *(nếu NotebookLM không nhận đuôi `.csv`, đổi bản sao sang `.txt` trước khi upload — chứa cách đọc chi tiết 800+ từ Pāli)*.

---

## 3. Prompt Copy-Paste dán vào ô "Customize" của Audio Overview

### 3.1. Bản tiếng Việt

```text
Tạo bản trình bày trang nghiêm, chậm rãi, tôn kính theo phong cách Phật học Nguyên thủy Theravāda (không đùa cợt, không dùng giọng podcast giải trí). Bám sát nội dung bài pháp thoại, giữ nguyên thuật ngữ: thiện nam tín nữ; Phật Bảo, Pháp Bảo, Tăng Bảo; Đạo, Quả và Niết-bàn. Phát âm mọi thuật ngữ Pāli đúng theo bảng đọc trong nguồn đính kèm (ví dụ: Saṃsāra đọc Săm-sa-ra, Anicca đọc A-ních-cha, Cetanā đọc Chê-ta-na, Paññā đọc Păn-nha, âm r rung rõ không đọc thành d/z).
```

### 3.2. Bản tiếng Anh

```text
Create a calm, reverent, slow-paced Theravāda Dhamma audio summary (no casual banter or hype). Follow the exact teaching of this discourse and pronounce all Pāli terms using authentic Theravāda phonetics from the pronunciation guide in the sources (short 'a' as 'uh', long 'ā' as 'aa', 'c' always 'ch', 'ñ' as 'ny', tapped 'r'; e.g., Saṃsāra = sum-SAA-rah, Anicca = ah-NITCH-chah, Paññā = PAHN-nyaa, Vipassanā = vi-pas-sa-nah).
```
