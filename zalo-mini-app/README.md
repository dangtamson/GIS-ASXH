# Zalo Mini App — An sinh số TP. Cần Thơ

Ứng dụng **Zalo Mini App** chính thức cho Cổng thông tin công khai **Bản đồ số An sinh xã hội — Ủy ban MTTQ Việt Nam TP. Cần Thơ**, kết nối trực tiếp tới hệ thống API công khai của dự án (`BE/`).

## Chức năng chính

1. **Trang chủ (`/`)**: Banner danh thắng TP. Cần Thơ, 3 lối tắt nhanh (*Đề nghị hỗ trợ*, *Đăng ký ủng hộ*, *Quỹ "Vì người nghèo"*), số liệu cộng đồng theo thời gian thực, lối tắt Bản đồ số, danh sách Chương trình vận động, Đối tượng cần hỗ trợ, Tin triển khai và Công văn hỗ trợ.
2. **Chương trình vận động (`/programs`, `/programs/:id`)**: Tìm kiếm, lọc theo lĩnh vực, thanh tiến độ vận động, chi tiết 4 tab (*Đối tượng*, *Tiến độ*, *Tiêu chí & Công văn*, *Tin tức*), chia sẻ nhanh qua Zalo (`openShareSheet`).
3. **Bản đồ số TP. Cần Thơ (`/map`)**: Bản đồ Leaflet tích hợp ranh giới hành chính **103 xã, phường TP. Cần Thơ** (`public/data/cantho.json`), khóa vùng hiển thị tại TP. Cần Thơ, lọc theo xã/phường & lớp đối tượng (*Cầu*, *Nhà ở*, *Yêu cầu hỗ trợ*), nút nổi **Danh sách (N) ↑** mở Bottom Sheet và xem chi tiết / chỉ đường từng điểm.
4. **Tin tức & Công văn (`/news`, `/news/:id`)**: Chuyển đổi 2 tab *Tin triển khai* (có album ảnh xem toàn màn hình) và *Công văn hỗ trợ* (mở PDF qua `openWebview`).
5. **Đăng ký ủng hộ (`/pledge`)**: Ủng hộ theo chương trình hoặc trường hợp đã xác minh, hỗ trợ Cá nhân/Tổ chức, Tiền mặt/Hiện vật, ghi chú nhà hảo tâm, gửi kèm `Idempotency-Key`, xem mã QR & sao chép nhanh số tài khoản Quỹ "Vì người nghèo".
6. **Đề nghị hỗ trợ khó khăn (`/request`)**: Hồ sơ gắn nguồn `ZALO_OA`, mặc định TP. Cần Thơ (`92`), chọn 103 xã/phường tự động phân công về địa phương, lấy tọa độ GPS 1 chạm (`zmp-sdk` `getLocation`), đính kèm tối đa 3 ảnh minh chứng (tự nén JPEG) và cấp mã biên nhận.

## Cài đặt & Chạy thử local

```bash
cd zalo-mini-app
npm install
cp .env.example .env
npm run dev
```

Mặc định dev server chạy tại `http://localhost:3001` và tự proxy `/public/*` về Backend local `http://127.0.0.1:4000`.

## Cấu hình biến môi trường (`.env`)

| Biến | Mô tả | Ví dụ |
| --- | --- | --- |
| `VITE_API_BASE_URL` | Địa chỉ HTTPS của Backend khi build phát hành lên Zalo (để trống khi chạy local qua Vite proxy) | `https://api.ansinhcongdong.vnptsoctrang.vn` |
| `VITE_PORTAL_SLUG` | Mã cổng công khai | `can-tho` |
| `VITE_ZALO_OA_ID` | ID Zalo Official Account (tuỳ chọn cho nút Quan tâm OA) | `1234567890123456789` |

## Build & Triển khai lên Zalo Mini App

```bash
# 1. Thiết lập VITE_API_BASE_URL (HTTPS) trong .env trước khi build production
npm run build
```

Thư mục đầu ra được đóng gói tại `www/` (`base: "./"`, cấu hình tại `app-config.json`), sẵn sàng:
- Mở bằng **Zalo Mini App Studio** (chọn thư mục `zalo-mini-app`), hoặc
- Triển khai bằng CLI chính thức:

```bash
npx zmp-cli login
npx zmp-cli deploy
```

> **Lưu ý Domain & CORS:**
> - Backend (`BE/src/cors.ts`) đã cấu hình cho phép origin của Zalo Mini App (`https://h5.zdn.vn`, `zbrowser://h5.zdn.vn`).
> - Trên **Zalo Mini App Portal → Settings → Domain Whitelist**, thêm domain API HTTPS của hệ thống (ví dụ `api.ansinhcongdong.vnptsoctrang.vn`) và domain bản đồ (`mt1.google.com`) nếu cần.
