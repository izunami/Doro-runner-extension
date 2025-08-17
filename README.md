# 🐾 Doro Runner (Chrome Extension)

A cute Doro pet that runs around every page with a readable chat bubble.

## Install (Developer Mode)
1. Download or clone this repo.
2. Open **chrome://extensions** in Chrome.
3. Enable **Developer mode** (top-right).
4. Click **Load unpacked** and select this folder.
5. Visit any site — Doro should appear at the top-left.

## Customize
- Replace `doro.gif` with your own animation (keep the same filename).
- Default size: 96px desktop, 64px mobile (<=768px width).
- To disable on a specific site, toggle the extension off from Chrome's extensions menu.

## Notes
- Uses Manifest V3 content script + Shadow DOM to avoid CSS conflicts.
- Respects `prefers-reduced-motion` (hides Doro for users minimizing motion).

---

# 🇻🇳 Doro Runner (Tiện ích Chrome)

Bé Doro chạy tung tăng trên mọi trang web, kèm bong bóng thoại dễ đọc.

## Cài đặt (Chế độ Developer)
1. Tải/clone repo này.
2. Mở **chrome://extensions** trong Chrome.
3. Bật **Developer mode** (góc phải trên).
4. Bấm **Load unpacked** và chọn thư mục này.
5. Vào bất kỳ website nào — Doro sẽ xuất hiện ở góc trái phía trên.

## Tuỳ chỉnh
- Thay `doro.gif` bằng animation của bạn (giữ nguyên tên file).
- Kích thước mặc định: 96px trên desktop, 64px trên mobile (<=768px).
- Muốn tắt trên một site cụ thể: dùng menu Extensions của Chrome để tắt extension.

## Ghi chú
- Dùng Manifest V3 + Shadow DOM để tránh xung đột CSS.
- Tôn trọng `prefers-reduced-motion` (ẩn Doro với người dùng bật chế độ giảm chuyển động).
