# Hướng dẫn Tự động hóa toàn diện cho App Chi Tiêu (0 đồng)

Bạn có **2 lựa chọn miễn phí** — hãy chọn cách phù hợp với mình nhất:

---

## LỰA CHỌN 1 (Khuyên dùng — Nhẹ nhất, KHÔNG bao giờ hết hạn 7 ngày)
### Dùng bản Web App (PWA) + Tự động hóa iPhone (Shortcuts & SMS Ngân hàng)

1. Kéo thả lại thư mục **`iphone-daily-apps`** (bản v2 vừa nâng cấp) vào trang **Deploys** trên dự án Netlify hiện tại của bạn (`cosmic-boba-66af0f`) để cập nhật tính năng mới.
2. Mở link `https://<ten-ban>.netlify.app/chi-tieu/` bằng **Safari trên iPhone** → **Chia sẻ (↑)** → **Thêm vào Màn hình chính**.
3. Mở icon **Chi Tiêu** ngoài màn hình chính → bấm nút **⚡ (Tự động hóa)** ở góc trên phải:
   - **Tab "Chi cố định hàng tháng":** Thêm tiền nhà, Internet, gửi xe, gym... → tới đúng ngày mỗi tháng, app **tự ghi vào sổ**.
   - **Tab "iPhone Shortcuts & SMS":** Bấm **Sao chép** link tự động của riêng bạn, rồi làm theo hướng dẫn 3 bước ngay trong app để:
     - **Chạm 2 lần mặt lưng iPhone / gọi Siri** → nói *"cà phê 35k"* → app tự ghi luôn.
     - **Tự động đọc tin nhắn SMS biến động số dư ngân hàng** (VCB, Techcombank, MB, ACB, MoMo...) → tự tách đúng số tiền, bỏ qua số dư/STK và tự phân loại danh mục.

---

## LỰA CHỌN 2 (Nếu bạn vẫn muốn file `.ipa` Native 100% miễn phí)
### Bước 1: Tự động build file `ChiTieu.ipa` bằng máy Mac miễn phí của GitHub
*(Không cần máy Mac, không cần cài Node/Xcode trên Windows!)*

1. Tạo tài khoản miễn phí tại https://github.com → bấm **New repository** (đặt tên ví dụ `chi-tieu-ios`, chọn **Public** để được chạy GitHub Actions macOS hoàn toàn miễn phí).
2. Trong repo vừa tạo, bấm **uploading an existing file** và kéo thả toàn bộ file/thư mục trong **`chi-tieu-ipa-builder`** lên (lưu ý đảm bảo có cả thư mục `.github/workflows/build-ipa.yml` và `www/`).
3. Bấm **Commit changes**.
4. Chuyển sang tab **Actions** trên GitHub → bạn sẽ thấy workflow **"Build ChiTieu.ipa (Free macOS)"** tự chạy (~4–5 phút).
5. Khi hiện dấu tích xanh ✅, bấm vào lần chạy đó → kéo xuống mục **Artifacts** → tải **`ChiTieu-iOS-IPA`** về, giải nén ra bạn có ngay file **`ChiTieu.ipa`**!

### Bước 2: Cài `ChiTieu.ipa` lên iPhone & Tự động gia hạn 7 ngày (SideStore + Shortcuts)
Để không phải cắm dây máy tính mỗi tuần:
1. Lên trang chủ https://sidestore.io làm theo hướng dẫn cài **SideStore** lên iPhone 1 lần duy nhất từ máy tính Windows.
2. Chuyển file **`ChiTieu.ipa`** vào iPhone (qua iCloud Drive / Tệp) → mở bằng **SideStore** để cài lên máy.
3. **Đặt tự động gia hạn (Auto-Refresh) để không bao giờ quên 7 ngày:**
   - Mở app **Phím tắt (Shortcuts)** trên iPhone → chọn tab **Tự động hóa (Automation)** → bấm **+**.
   - Chọn điều kiện kích hoạt: **Bộ sạc (Charger) → Khi được kết nối** (hoặc **Thời gian trong ngày → 02:00 sáng mỗi ngày**).
   - Chọn **Chạy ngay lập tức (Run Immediately)** (tắt "Thông báo khi chạy").
   - Thêm 2 hành động liên tiếp:
     1. **Connect VPN** (bật VPN của SideStore / StosVPN).
     2. **Refresh All Apps** (hành động có sẵn của SideStore).
   - Xong! Mỗi khi bạn cắm sạc ban đêm có Wi-Fi, iPhone tự động làm mới lại mốc 7 ngày cho app **Chi Tiêu** mà bạn không cần đụng tay!
