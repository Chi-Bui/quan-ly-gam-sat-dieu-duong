# Hướng dẫn tự triển khai app Điều dưỡng số (Fork GitHub → Cloudflare Pages)

Toàn bộ miễn phí. Làm một lần khoảng 15 phút, không cần cài gì lên máy.
Sau khi xong, **người đầu tiên mở app sẽ đặt tên bệnh viện và tạo tài khoản Quản trị hệ thống (admin)**.

Cần có:
- Tài khoản **GitHub**: https://github.com/signup
- Tài khoản **Cloudflare**: https://dash.cloudflare.com/sign-up

---

## Bước 1. Fork mã nguồn về GitHub của bạn

1. Đăng nhập GitHub, mở trang kho gốc: https://github.com/phanduythang/quan-ly-gam-sat-dieu-duong
2. Bấm nút **Fork** (góc trên bên phải) → **Create fork**.
3. Bạn có bản sao tại `https://github.com/<tên-của-bạn>/<tên-kho>`.

## Bước 2. Tạo cơ sở dữ liệu D1 (bắt buộc)

1. Vào https://dash.cloudflare.com → menu trái **Storage & Databases** → **D1 SQL Database**.
2. Bấm **Create Database** → đặt tên, ví dụ `dieu-duong-db` → **Create**.

Không cần tạo bảng: app tự tạo đủ bảng và danh mục mẫu khi chạy lần đầu.

## Bước 3. Tạo kho file R2 (nên có)

R2 lưu file văn bản, ảnh đại diện, ảnh minh chứng giám sát. Không có R2 thì app vẫn chạy,
chỉ là không tải tệp lên được.

1. Menu trái **R2 Object Storage**. Lần đầu Cloudflare yêu cầu bật R2 (có thể phải khai báo thẻ thanh toán;
   gói miễn phí 10 GB, không bị trừ tiền nếu dùng trong hạn mức).
2. Bấm **Create bucket** → đặt tên, ví dụ `dieu-duong-tep` → **Create bucket**.
3. (Tuỳ chọn) Tạo thêm bucket thứ hai, ví dụ `dieu-duong-anh`, để tách riêng ảnh minh chứng giám sát.
   Không tạo thì ảnh dùng chung bucket ở trên.

## Bước 4. Tạo dự án Pages nối với GitHub

1. Menu trái **Workers & Pages** → **Create** → tab **Pages** → **Import an existing Git repository**.
2. Bấm **Connect GitHub**, cho phép Cloudflare truy cập kho vừa fork → chọn kho → **Begin setup**.
3. Điền:

   | Mục | Giá trị |
   |---|---|
   | Project name | tên tùy chọn, ví dụ `dieu-duong-bv-abc` → địa chỉ app sẽ là `dieu-duong-bv-abc.pages.dev` |
   | Production branch | `main` |
   | Framework preset | `None` |
   | Build command | `npm run build` |
   | Build output directory | `dist` |
   | Environment variables | thêm `NODE_VERSION` = `22` |

4. Bấm **Save and Deploy**, chờ 1–2 phút đến khi báo thành công.

## Bước 5. Gắn D1, R2 và bật tương thích Node

Vào dự án Pages vừa tạo → **Settings**:

1. Mục **Bindings** → **Add**:
   - **D1 database** → Variable name: `DB` (viết HOA, đúng như vậy) → chọn database ở Bước 2 → **Save**.
   - **R2 bucket** → Variable name: `TEP` → chọn bucket ở Bước 3 → **Save**.
   - (Tuỳ chọn) **R2 bucket** → Variable name: `ANH` → chọn bucket ảnh ở Bước 3 → **Save**.
2. Mục **Runtime**:
   - **Compatibility date**: đặt `2025-08-01`.
   - **Compatibility flags**: thêm `nodejs_compat`.
3. Vào tab **Deployments** → ở bản mới nhất bấm **⋯** → **Retry deployment**
   (bắt buộc: thay đổi ở Settings chỉ có hiệu lực từ lần triển khai sau).

## Bước 6. Khởi tạo hệ thống và tạo tài khoản Quản trị

1. Mở địa chỉ app: `https://<project-name>.pages.dev`
2. App hiện màn hình **Khởi tạo hệ thống** → nhập tên bệnh viện, tên phòng quản lý điều dưỡng,
   họ tên, tên đăng nhập, mật khẩu (tối thiểu 6 ký tự) → **Tạo quản trị viên và vào hệ thống**.
3. Tài khoản này là **Quản trị hệ thống**. Màn hình khởi tạo chỉ xuất hiện một lần.

> Hãy khởi tạo **ngay sau khi triển khai**, trước khi gửi địa chỉ app cho người khác.

Nếu trang đăng nhập báo *"Chưa gắn cơ sở dữ liệu D1"*: làm lại Bước 5 (tên biến phải đúng `DB`) rồi Retry deployment.

## Bước 7. Thiết lập ban đầu (quản trị viên)

1. **Cấu hình → Đơn vị / khoa**: thêm các khoa/phòng của bệnh viện (hoặc nhập từ Excel).
2. **Cấu hình → Người dùng & phân quyền**: tạo tài khoản cho Phòng Điều dưỡng, ĐD trưởng các khoa, lãnh đạo.
3. **Cấu hình → Tham số hệ thống**: sửa tên bệnh viện / tên phòng nếu cần, ngưỡng đạt giám sát, hạn nộp báo cáo.
4. Rà lại **quy trình kỹ thuật + bảng kiểm** và **chỉ số báo cáo** cho phù hợp bệnh viện mình.

## Bước 8 (tùy chọn). Gắn tên miền riêng

Dự án Pages → **Custom domains** → **Set up a custom domain** → nhập tên miền (ví dụ `dieuduong.benhvienabc.vn`).
Nếu tên miền đã quản lý trên Cloudflare, DNS tự cấu hình; nếu không, làm theo bản ghi CNAME Cloudflare hiển thị.

---

## Cập nhật phiên bản mới

Khi kho gốc có bản mới: mở kho fork của bạn trên GitHub → bấm **Sync fork** → **Update branch**.
Cloudflare tự build và cập nhật app sau 1–2 phút. Dữ liệu nằm trong D1 nên **không bị mất**;
nếu bản mới có thay đổi cơ sở dữ liệu, app tự cập nhật ở lần mở đầu tiên.

## Câu hỏi thường gặp

- **Quên mật khẩu quản trị?** Nếu còn tài khoản admin khác: vào Cấu hình → Người dùng để đặt lại.
  Nếu không: Cloudflare → D1 → chọn database → tab **Console**, chạy
  `UPDATE nguoi_dung SET vai_tro = 'phong_dd' WHERE vai_tro = 'admin';` rồi mở lại app:
  màn hình khởi tạo hiện lại, tạo admin mới với **tên đăng nhập khác** tên cũ (dữ liệu giữ nguyên).
- **Đổi logo bệnh viện?** Thay `public/logo.svg` và các file `public/icon-*.png`, `apple-touch-icon.png`,
  `favicon-32.png` trong kho fork (sửa trực tiếp trên GitHub), Cloudflare tự build lại.
- **Build báo lỗi?** Kiểm tra lại Build command `npm run build` và Output `dist` ở Settings → Build.
- **Báo lỗi tải tệp "Chưa gắn kho tệp R2"?** Làm lại Bước 5 với R2 tên biến `TEP`.
- **Chi phí?** Gói miễn phí của Cloudflare đủ cho một bệnh viện sử dụng hằng ngày.
