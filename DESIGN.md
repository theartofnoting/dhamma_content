# DESIGN.md — Hệ thống Thiết kế Dark-Only (`theartofnoting/dhamma_content`)

Tài liệu này ghi lại đầy đủ bảng màu **Dark-Only**, nguyên tắc bóng đổ đa tầng, chuẩn nút CTA gradient và nhật ký các quyết định thiết kế đã thống nhất giữa **theartofnoting/dhamma_content** (`https://theartofnoting.com/`) và **Meditation_app** (Vipassana Bhavana × The Art of Noting).

---

## 1. Định hướng & Đồng bộ Hệ sinh thái

- **Chế độ hiển thị của `dhamma_content`:** Theo xác nhận của chủ dự án, `theartofnoting/dhamma_content` **chỉ sử dụng Dark Mode (`Dark-Only`)** — không hiển thị nút chuyển sang Light Mode.
- **Tương đồng tuyệt đối với Dark Mode của `Meditation_app`:** Toàn bộ hệ token trong `src/index.css` (`:root`) đồng bộ 1:1 với biến thể **Dark Mode Variant B (`Vang Đậm · Burgundy · Icy Rose Pink → Chartreuse`)** đã phê duyệt của `Meditation_app`.
- **Thiết lập gốc trong DOM & Prerender:**
  - `index.html`: `<html lang="vi" data-theme="burgundy-dark" class="dark">` và `<meta name="theme-color" content="#140b0f" />`.
  - `vite.config.ts`: Các khung `prerenderHtml` dùng nền `#140b0f` và chữ `#f8eff3` để khớp màu nền ngay trước khi JS hydrate.
  - `public/favicon.svg`: Đồng bộ Burgundy `#140b0f`, Ngà Hồng `#f8eff3`, Icy Rose `#f5cde0` và Chartreuse `#d1e85a`.

---

## 2. Nguyên tắc Thiết kế Cốt lõi

### 2.1 Layered Shadows (Bóng đổ đa tầng tự nhiên)
> *"One big shadow can look fake, so layer a few smaller ones."*

Mọi thẻ nội dung, modal, khay lọc và nút hành động đều ghép **3–4 lớp bóng đổ nhỏ tăng dần** kết hợp viền sáng mảnh `inset 0 1px 0` giúp khối nổi tách bạch trên nền Burgundy tối mà không bị nhòe hay giả:

- **`--shadow-card` (4 lớp nhỏ + viền sáng 1px):**
  ```css
  0 1px 1px rgba(4, 1, 3, 0.38),
  0 2px 4px rgba(4, 1, 3, 0.32),
  0 6px 12px -2px rgba(4, 1, 3, 0.28),
  0 12px 22px -6px rgba(4, 1, 3, 0.26),
  inset 0 1px 0 rgba(248, 224, 236, 0.06)
  ```
- **`--shadow-pill` (2 lớp nhỏ + viền sáng mảnh):**
  ```css
  0 1px 1px rgba(4, 1, 3, 0.36),
  0 2px 4px rgba(4, 1, 3, 0.24),
  inset 0 1px 0 rgba(248, 224, 236, 0.10)
  ```
- **`--cta-shadow` (3 lớp nhỏ + viền frost sáng):**
  ```css
  0 1px 1px rgba(6, 2, 4, 0.36),
  0 2px 4px rgba(6, 2, 4, 0.26),
  0 6px 12px -3px rgba(240, 198, 218, 0.18),
  inset 0 1px 0 rgba(255, 255, 255, 0.72)
  ```

### 2.2 Nút CTA Gradient Icy Rose Pink → Chartreuse (`.cta-gradient`)
- Thay cho nút nền đơn sắc hoặc `bg-[var(--accent)] text-white` (gây chìm chữ trắng trên nền xanh vàng Chartreuse), mọi nút hành động chính, pill bộ lọc đang chọn và tab kích hoạt đều dùng lớp `.cta-gradient`:
  - Nền: `linear-gradient(135deg, #fce2ee 0%, #efc5da 48%, #d8e88a 100%)`
  - Chữ & icon: `--accent-on-solid: #180d12` (Burgundy đậm, độ tương phản **12.37:1 – 15.61:1 WCAG AAA**).
  - Bóng: `--cta-shadow`.

### 2.3 Bảo toàn Bề mặt Nhúng & Tài liệu Giấy (`bg-white` có chủ đích)
Mặc dù toàn ứng dụng vận hành ở Dark Mode, ba nhóm thành phần sau **cố ý giữ nền trắng** để bảo đảm khả năng đọc tài liệu/iframe bên thứ ba:
1. Nhúng Google Forms trong `src/components/FormsEmbedSection.tsx` (giao diện Google Forms gốc).
2. Trang ảnh scan / minh họa giấy trắng `<VisualImage />` và ảnh thu nhỏ trong `src/components/VisualGuideLightbox.tsx` (viền khung tối `#140b0f` + bóng `var(--shadow-card)`).
3. Khung xem trước panel PDF/ảnh trong `src/components/admin/AdminVisualGuidesSection.tsx` và canvas raster hóa `src/utils/pdfToPanels.ts`.

### 2.4 Typography Tiếng Việt, Pāli & Miến Điện
- Font tự lưu trữ `Lora` (serif, không fallback `Georgia`), `Be Vietnam Pro` (sans) và `JetBrains Mono` (`tabular-nums`), giữ `h1, h2 { line-height: 1.28; }` để không cắt dấu thanh tiếng Việt và ký tự Pāli/Myanmar.

---

## 3. Bảng Token Chính thức — Dark-Only Variant B

| Token | Giá trị | Vai trò & Ngữ cảnh sử dụng |
| :--- | :--- | :--- |
| `--bg-canvas` | `#140b0f` | Nền Vang Đêm 60%, kết hợp radial glow nhẹ Rose & Chartreuse phía trên |
| `--bg-elevated` | `#1f1218` | Bề mặt thẻ pháp thoại, sổ tay thực hành, card Admin & modal + `--shadow-card` |
| `--bg-surface` | `#2b1821` | Khay segmented filter, AudioDock, ô nhập liệu, thanh công cụ |
| `--bg-subtle` | `#3a212d` | Rãnh thanh tiến trình, đường phân chia thứ cấp |
| `--bg-active-pill` | `#442735` | Pill & item đang chọn trên thanh điều hướng |
| `--bg-header` | `rgba(20, 11, 15, 0.88)` | Thanh điều hướng đỉnh (`backdrop-blur-md`) |
| `--border-subtle` / `--border-strong` | `rgba(248, 214, 230, 0.12)` / `0.24` | Viền mảnh ánh hồng băng |
| `--text-primary` | `#f8eff3` | Văn bản Ngà Hồng chính (~13.7:1 trên `--bg-elevated`) |
| `--text-secondary` | `#d8c0cb` | Mô tả phụ, tóm tắt song ngữ |
| `--text-muted` | `#a88b98` | Nhãn metadata, thời lượng, chỉ số trang |
| `--accent` / `--accent-hover` | `#d1e85a` / `#e2f384` | Chartreuse nhấn chính cho liên kết, focus ring, gạch chân đang đọc |
| `--accent-solid-bg` | `linear-gradient(135deg, #fce2ee 0%, #efc5da 48%, #d8e88a 100%)` | Gradient Icy Rose Pink → Chartreuse Frost cho `.cta-gradient` |
| `--accent-on-solid` | `#180d12` | Chữ tối tương phản cao trên `.cta-gradient` |
| `--spark` | `#f5cde0` | **Icy Rose Pink** dịu nhẹ cho điểm nhấn phụ, badge, highlight Pāli |
| `--spark-soft` / `--spark-border` | `rgba(245, 205, 224, 0.15)` / `0.32` | Nền & viền phụ ánh Icy Rose |
| `--hero-wash` | `linear-gradient(125deg, rgba(245, 205, 224, 0.13) 0%, rgba(215, 195, 226, 0.08) 48%, rgba(209, 232, 90, 0.10) 100%)` | Lớp phủ nền Hero & thông báo nổi bật |
| `--audio-progress-bg` | Gradient Chartreuse → Icy Rose | Thanh tiến trình AudioDock |

---

## 4. Nhật ký Trao đổi & Quyết định Thiết kế (Design Decision Log)

| Thời điểm | Nội dung trao đổi & Phản hồi | Quyết định / Hành động |
| :--- | :--- | :--- |
| **Vòng 1** | Yêu cầu Dark Mode dùng Burgundy, Plush Pink và Chartreuse; Light Mode có hơi hướng lạnh nhẹ + Gradient Cam; dựng màn hình HTML duyệt trước và đề nghị đồng bộ với `dhamma_content`. | Dựng `theme_preview.html` so sánh các phương án Dark/Light; xác nhận `dhamma_content` dùng chung cấu trúc biến CSS nên có thể đồng bộ 1:1. |
| **Vòng 2** | Nhận xét hồng đậm ban đầu hơi gắt; yêu cầu nút CTA phải dùng gradient kiểu **Icy Rose Pink**; chốt **Dark Mode Variant B (Icy Rose → Chartreuse)**. | Làm dịu hồng sang Icy Rose `#f5cde0`, áp dụng gradient `#fce2ee → #efc5da → #d8e88a` cùng chữ `#180d12` (>12:1 WCAG AAA). |
| **Vòng 3** | Nhận xét bản thảo Light Mode làm mất sắc xanh `#1b6452` nguyên bản của `https://theartofnoting.com/`; đưa nguyên tắc *"One big shadow can look fake, so layer a few smaller ones"* và yêu cầu tạo `DESIGN.md`. | Thiết kế lại toàn bộ bóng đổ sang 3–4 lớp nhỏ (`--shadow-card`, `--shadow-pill`, `--cta-shadow`), bảo toàn `#1b6452` cho Light Mode của `Meditation_app`, và lập tài liệu `DESIGN.md`. |
| **Vòng 4** | Chốt **Light Mode Variant A + Dark Mode Variant B** cho `Meditation_app`, và xác nhận **`theartofnoting/dhamma_content` chỉ sử dụng Dark Mode (`Dark-Only`)**. | Triển khai Dark-Only Variant B hoàn chỉnh trên toàn bộ giao diện công khai, hiệu đính tiếng Miến, Admin, `vite.config.ts` prerender & `favicon.svg` của `dhamma_content`; ghi `DESIGN.md` & `ADR-015` và kiểm thử build/CDP đầy đủ. |
