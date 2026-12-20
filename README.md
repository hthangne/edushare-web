# EduShare — Sàn mua bán khóa học đa người học dành cho sinh viên

Ứng dụng web tương tác hoàn chỉnh xây dựng bằng **React + Vite + Tailwind CSS**, tái hiện đầy đủ **6 phân hệ & 33 trạng thái màn hình** theo tài liệu đặc tả dự án EduShare (Nhóm G6 – Lớp L01 – Môn Thương mại điện tử, HCMUT).

## Cách chạy dự án

```bash
cd edushare-web
npm install
npm run dev
```

Mở trình duyệt tại địa chỉ hiển thị (mặc định `http://localhost:5173`).

Để đóng gói bản production:

```bash
npm run build
npm run preview
```

## Các phân hệ & tính năng đã hiện thực

1. **Xác thực sinh viên (`.edu.vn`) & OTP**: Nhận diện tự động trường đại học từ đuôi email (`@hcmut.edu.vn`, `@uit.edu.vn`, ...), chặn email cá nhân, xác thực OTP 6 số kèm đếm ngược và trạng thái gửi lại mã.
2. **Khám phá, tìm kiếm & lọc khóa học**: Tìm kiếm trực tiếp theo mã môn (`CO3027`, `CO2003`, `MT1003`...), hộp thoại bộ lọc trường/mã môn/mức giá/Share-Pass và xem nhanh các khóa học khác.
3. **Chi tiết khóa học**: Trailer khóa học & xem thử bài giảng trình chiếu, lộ trình chương/bài học, tổng quan, đánh giá sinh viên, so sánh **Mua cá nhân** và **Mua nhóm 3 người (-30%)**.
4. **Thanh toán đa ví điện tử**: Phân tách đơn hàng Mua nhóm và Mua cá nhân, chọn ví **MoMo**, **ZaloPay**, **VNPay QR** với mã QR, đếm ngược hết hạn và màn hình xác nhận kích hoạt khóa học ngay lập tức.
5. **Không gian học tập & Share Hub**:
   - Xem bài giảng trình chiếu, đánh dấu hoàn thành bài học (cập nhật tiến độ theo thời gian thực), tải slide & bài tập.
   - **Share ID**: Tạo mã 8 ký tự (`EDU8X2K9`), sao chép mã/link, đồng hồ đếm ngược 60 phút chạy thực từng giây, hiển thị slot trực tuyến, **Thu hồi quyền** chủ động.
   - **Nhập Share ID / Nhận Pass** ngay trên thanh điều hướng: Trải nghiệm giao diện người nhận Share ID (`Quyền học tạm thời`), mô phỏng hết thời gian, hoặc kích hoạt mã Pass 1 lần (`PASS7K2M`).
   - **Pass khóa học 2 bước**: Xác nhận điều kiện và đồng ý mất quyền truy cập vĩnh viễn trước khi sinh mã Pass.
   - **Gói thành viên Free & Pro**: So sánh trực tiếp và trải nghiệm chuyển đổi giới hạn slot (5 ↔ 10 slot) và thời lượng (60 ↔ 120 phút).
6. **Kênh Giảng viên (Instructor Studio)**: Thống kê doanh thu, lượt mua, lượt kích hoạt Share ID, lượt Pass (tự động cập nhật khi có giao dịch mới), biểu đồ doanh thu theo tuần, biểu mẫu tạo khóa học kèm tiến trình tải video và đăng duyệt khóa học mới lên sàn.

> Dữ liệu tương tác được lưu tự động trong `localStorage`. Có thể nhấn vào nút tài khoản góc phải trên cùng → **Đặt lại dữ liệu mẫu** bất kỳ lúc nào để bắt đầu lại luồng demo từ đầu.
