# Aung Thu Kha: từ nguồn đến phát hành

Hướng dẫn và công cụ vận hành được duy trì tại [repo công cụ](https://github.com/theartofnoting/dhamma-viet-tts-pipeline/tree/main/training/aung-thu-kha), [cẩm nang](https://github.com/theartofnoting/dhamma-viet-tts-pipeline/blob/main/training/aung-thu-kha/README.md) và [Colab Flash QA](https://github.com/theartofnoting/dhamma-viet-tts-pipeline/blob/main/training/translation-burmese/AON_Flash_Audio_Review.ipynb).

- Bản sao nháp EN–VI ở `training/translation-drafts/aung-thu-kha/20270101/` là nơi backup, không phải nội dung đủ chứng nhận website/TTS.
- Audio/source/ledger/QA receipt và private review packet giữ trong Drive riêng, không commit. Mã công cụ và ba bảng tham chiếu được quản lý trong repo pipeline; gốc glossary ở `src/data/paliGlossary.ts`, `src/data/paliExtracted.json`, `training/burmese_corrections.jsonl`. Không dùng phát âm TTS như từ điển nghĩa.
- Rà bằng code trước: kiểm mã P và marker, nguồn exact SHA, ADR-026 audio đầu–giữa–cuối khi đổi folder, ba ngôn ngữ, số/phủ định/Pāli, tụng, speaker/privacy, mốc thực và quyền. Code kiểm bằng chứng và tính đầy đủ, model chỉ hỗ trợ. Chưa xác minh thì HOLD; không tự sửa, TTS, public.
- Chỉ chuyển bản đủ điều kiện vào vùng deploy sau phê duyệt có biên nhận riêng và CI hiện hữu. Không thay đổi audit website để xử lý bản nháp. Dùng pipeline TTS cũ khi gate đạt.
