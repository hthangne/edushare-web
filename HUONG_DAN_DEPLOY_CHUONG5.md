# Hướng dẫn Chạy Local, Kiểm thử Bảo mật & Deploy EduShare (Chương 5 — Nhóm G6)

## 1. Chạy toàn bộ hệ thống trên máy cá nhân (Không cần cài PostgreSQL)

Mở 2 cửa sổ PowerShell tại thư mục dự án `edushare-web`:

**Cửa sổ 1 — Backend NestJS (cổng 4000):**
```powershell
cd server
npm install
npm run db:setup
npm run dev
```

**Cửa sổ 2 — Frontend React + Vite (cổng 5173):**
```powershell
npm install
npm run dev
```

Mở trình duyệt tại `http://localhost:5173`. Các tài khoản mẫu đã seed sẵn:
- **Sinh viên 1 (Owner CO3027, 83% tiến độ — test Share/Pass theo Email)**: `minhquan@hcmut.edu.vn` / `EduShare@2026`
- **Sinh viên 2 (SV .edu.vn — nhận Share/Pass, Mua nhóm)**: `minhanh@hcmut.edu.vn` / `EduShare@2026`
- **Sinh viên 3 (SV .edu.vn — Mua nhóm)**: `hoangphuc@hcmut.edu.vn` / `EduShare@2026`
- **Tài khoản Gmail phổ thông (Chưa xác thực SV — test luồng mở khóa ưu đãi .edu.vn)**: `khachhang@gmail.com` / `EduShare@2026`
- **Giảng viên**: `nam.tran@hcmut.edu.vn` / `Instructor@2026`
- **Quản trị viên (Admin — Kiểm toán & 5 bất biến)**: `admin@hcmut.edu.vn` / `Admin@2026`

---

## 2. Chạy bộ kiểm thử tự động Chương 5 (Chụp ảnh Terminal đưa vào Báo cáo)

```powershell
cd server
npm test
```
Bộ kiểm thử thực thi tự động **16 kịch bản E2E**:
- **`TC-SEC-01` → `TC-SEC-10`** (`test/security.e2e-spec.ts`): SQLi, XSS, CSRF/CORS, Rate Limiting 429, RBAC/IDOR 403, Race Condition 7 luồng vượt 5 slot Share + Thu hồi Signed URL tức thì, Mã hóa AES-256-GCM KYC, Đăng ký `.edu.vn` + OTP + JTI Blacklist, CSV Formula Injection, 6 HTTP Security Headers + `/api/v1/health/ready`.
- **`TC-PAY-01` → `TC-PAY-06`** (`test/payment-vnpay.e2e-spec.ts`): Mua nhóm 3 SV (-30%) + VNPay IPN thành công (`00`) + Revenue Ledger 75/25, Thất bại (`51`), Hủy (`24`), IPN giả mạo chữ ký (`97`) & lệch 1 VNĐ (`04`), Bắn 2 IPN đồng thời Atomic Idempotency (`00` & `02`), Chống sửa giá client + Pass khóa Pass lần 2 + 5/5 Bất biến toàn vẹn Admin.

---

## 3. Quy trình Deploy lên Cloud (Vercel + Render + Supabase) & Đăng ký VNPay Sandbox

### Bước 1: Tạo Database PostgreSQL miễn phí trên Supabase
1. Truy cập [supabase.com](https://supabase.com) → Tạo project mới (chọn Region Singapore).
2. Vào **Project Settings → Database → Connection string (URI)** → copy `DATABASE_URL` (chế độ Session Pooler hoặc Direct PostgreSQL).

### Bước 2: Deploy Backend NestJS lên Render (có HTTPS TLS 1.3)
1. Đẩy thư mục dự án lên GitHub.
2. Vào [render.com](https://render.com) → **New → Web Service** (hoặc dùng file `render.yaml` có sẵn) → Root Directory: `server`.
3. Build Command: `npm install && npx prisma generate --schema=./prisma/schema.prisma && npm run build`
4. Start Command: `npx prisma db push --schema=./prisma/schema.prisma --skip-generate && npm run prisma:seed && node dist/main.js`
5. Cấu hình biến môi trường: `NODE_ENV=production`, `DATABASE_URL`, `JWT_SECRET`, `OTP_PEPPER`, `KYC_ENCRYPTION_KEY`, `MEDIA_SIGNING_SECRET`.
6. Sau khi deploy xong, ghi lại URL Backend của bạn, ví dụ: `https://edushare-api-g6.onrender.com`.

### Bước 3: Deploy Frontend lên Vercel (có HTTPS TLS 1.3 + 6 Security Headers từ `vercel.json`)
1. Vào [vercel.com](https://vercel.com) → Import cùng repo GitHub đó (Root Directory để mặc định `.`).
2. Thêm biến môi trường: `VITE_API_URL=https://edushare-api-g6.onrender.com`.
3. Deploy xong, ghi lại URL Frontend của bạn, ví dụ: `https://edushare-g6.vercel.app`.
4. Quay lại Render, cập nhật `FRONTEND_URL=https://edushare-g6.vercel.app`, `ALLOWED_ORIGINS=https://edushare-g6.vercel.app`, và `VNP_RETURN_URL=https://edushare-g6.vercel.app/payment-result`.

### Bước 4: Đăng ký VNPay Sandbox lấy `vnp_TmnCode` & `vnp_HashSecret`
1. Mở [pay.vnpaytest.vn/dev-registration](https://pay.vnpaytest.vn/dev-registration):
   - **Tên Website / Thương hiệu**: `EduShare`
   - **Địa chỉ Website**: `https://edushare-g6.vercel.app` (link Vercel thật của bạn)
   - **Email đăng ký**: email của bạn
   - **IPN URL**: `https://edushare-api-g6.onrender.com/api/v1/payments/vnpay-ipn` (link Render thật của bạn)
2. Mở email nhận `vnp_TmnCode` và `vnp_HashSecret` → dán vào Environment Variables trên Render → Deploy lại.
3. Thử thanh toán bằng thẻ test NCB của VNPay Sandbox:
   - **Số thẻ**: `9704198526191432198` | **Tên**: `NGUYEN VAN A` | **Ngày phát hành**: `07/15` | **OTP**: `123456`.
