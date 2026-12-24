# Bật gửi góp ý trực tuyến cho trang Hiệu đính tiếng Miến

Khi chưa làm các bước này, trang vẫn chạy nhưng góp ý chỉ nằm trên máy của từng yogi và phải chia sẻ bằng file.

## 1. Kiểm tra gói miễn phí

Mở <https://console.firebase.google.com>, chọn dự án. Góc dưới bên trái phải ghi **Spark**. Gói này không cần thẻ, nên không thể phát sinh hóa đơn. **Không bấm Upgrade.**

## 2. Bật đăng nhập Google

1. **Authentication → Sign-in method → Google → Enable**.
2. **Authentication → Settings → Authorized domains → Add domain**: `theartofnoting.com`.

## 3. Đăng quy tắc bảo mật

1. Mở tệp [`firestore.rules`](../firestore.rules) trên GitHub, sao chép toàn bộ.
2. **Firestore Database → Rules** (nếu có nhiều database, chọn đúng database của trang), dán đè, bấm **Publish**.

Mỗi khi tệp `firestore.rules` thay đổi, phải làm lại bước này. GitHub không tự đăng.

## 4. Cho trang web biết dự án Firebase

1. Trong Firebase: **Project settings → General → Your apps → SDK setup and configuration → Config**.
2. Trong GitHub: **Settings → Secrets and variables → Actions → tab Variables → New repository variable**, thêm:

| Tên | Lấy từ |
| --- | --- |
| `VITE_FIREBASE_API_KEY` | `apiKey` |
| `VITE_FIREBASE_AUTH_DOMAIN` | `authDomain` |
| `VITE_FIREBASE_PROJECT_ID` | `projectId` |
| `VITE_FIREBASE_APP_ID` | `appId` |
| `VITE_FIREBASE_DATABASE_ID` | Chỉ cần khi tên database không phải `(default)` |

Đây là thông tin công khai của mọi trang web dùng Firebase, không phải mật khẩu.

3. **Actions → Deploy Vipassana Bhavana to GitHub Pages → Run workflow**.

## 5. Thêm người duyệt

Vào `/admin` → tab hiệu đính → thêm Gmail của người duyệt. Yogi bình thường không cần thêm, chỉ cần đăng nhập Google.

## Ai làm được gì

| | Góp ý, đồng ý | Sửa, rút góp ý của mình | Duyệt | Đưa lên trang chính |
| --- | --- | --- | --- | --- |
| Yogi (Google bất kỳ) | Có | Có, khi chưa duyệt | Không | Không |
| Người duyệt | Có | Có, khi chưa duyệt | Có | Gửi sang `/admin` |
| Chủ trang | Có | Có, khi chưa duyệt | Có | Tạo và gộp Pull Request |
