# Điều dưỡng số — bản mẫu

Webapp quản lý công tác điều dưỡng cấp bệnh viện cho Phòng Điều dưỡng: nhân sự, văn bản,
giám sát quy trình kỹ thuật 2 cấp, giám sát vệ sinh tay, báo cáo đào tạo – NCKH, dashboard.
**React + Vite** (giao diện) · **Cloudflare Pages + D1 + R2** (backend), miễn phí, không phụ
thuộc dịch vụ ngoài nào.

## 📸 Hình ảnh

<sub>Dữ liệu trong ảnh là dữ liệu mẫu hư cấu ("Bệnh viện Đa khoa Minh Họa").</sub>

| Tổng quan (dashboard) | Thống kê giám sát |
|---|---|
| ![Tổng quan](docs/images/02-tong-quan.png) | ![Thống kê giám sát](docs/images/04-thong-ke.png) |
| **Danh sách phiếu giám sát** | **Phiếu giám sát theo bảng kiểm** |
| ![Giám sát](docs/images/03-giam-sat.png) | ![Phiếu giám sát](docs/images/05-phieu-giam-sat.png) |
| **Nhân sự điều dưỡng** | **Quy trình kỹ thuật & bảng kiểm** |
| ![Nhân sự](docs/images/06-nhan-su.png) | ![Bảng kiểm](docs/images/07-bang-kiem.png) |
| **Khởi tạo lần đầu: tạo Quản trị hệ thống** | **Giao diện điện thoại** |
| ![Khởi tạo](docs/images/01-khoi-tao.png) | <img src="docs/images/08-dien-thoai.png" alt="Điện thoại" width="280"> |
| **Soạn bảng kiểm (mục nhóm, điểm, mục quan trọng)** | **Báo cáo đào tạo liên tục, NCKH, sáng kiến…** |
| ![Sửa bảng kiểm](docs/images/16-sua-bang-kiem.png) | ![Báo cáo](docs/images/15-bao-cao-dao-tao.png) |
| **Tham số hệ thống: tên bệnh viện, logo (lưu Cloudflare R2)** | |
| ![Tham số hệ thống](docs/images/14-tham-so-he-thong.png) | |

### Trên điện thoại

| Đăng nhập | Trang chủ | Báo cáo |
|---|---|---|
| <img src="docs/images/10-dt-dang-nhap.png" alt="Đăng nhập" width="240"> | <img src="docs/images/09-dt-trang-chu.png" alt="Trang chủ" width="240"> | <img src="docs/images/11-dt-bao-cao.png" alt="Báo cáo" width="240"> |
| **Cấu hình** | **Quy trình & bảng kiểm** | |
| <img src="docs/images/12-dt-cau-hinh.png" alt="Cấu hình" width="240"> | <img src="docs/images/13-dt-quy-trinh.png" alt="Quy trình" width="240"> | |

## 🚀 Tự triển khai cho bệnh viện của bạn (miễn phí, ~15 phút)

**Fork** kho này về GitHub của bạn → tạo dự án **Cloudflare Pages** nối với kho fork → gắn
D1 (`DB`) và R2 (`TEP`) → mở app: **người đầu tiên tạo tài khoản Quản trị hệ thống** và đặt
tên bệnh viện.

👉 Xem từng bước: **[HUONG-DAN-TRIEN-KHAI.md](HUONG-DAN-TRIEN-KHAI.md)** (có bản Word
`HUONG-DAN-TRIEN-KHAI.docx`).

| Cài đặt dự án Pages | Giá trị |
|---|---|
| Build command | `npm run build` |
| Build output directory | `dist` |
| Bindings | D1 → `DB` (bắt buộc) · R2 → `TEP` (nên có) · R2 → `ANH` (tuỳ chọn) |
| Compatibility flags | `nodejs_compat` |

Không phải chạy lệnh nào trên máy: **CSDL tự tạo bảng** ở lần mở app đầu tiên (các tệp
`migrations/*.sql` được gói vào Worker khi build), **khoá phiên tự sinh** và lưu trong D1
(muốn tự đặt thì thêm biến bí mật `SESSION_SECRET`).

Bản mẫu **không kèm dữ liệu riêng** của bệnh viện nào: không có danh sách khoa, không có
tài khoản mặc định. Có sẵn: danh mục cơ quan ban hành, chỉ số báo cáo tháng, 11 quy trình
kỹ thuật kèm bảng kiểm (gồm giám sát vệ sinh tay).

Auth **tự quản** (username + mật khẩu): đăng nhập trả về một thẻ phiên ký HMAC, máy chủ
chỉ tin danh tính đọc từ thẻ. Phân quyền thực thi ở **cả hai lớp** — kiểm ở API và
ẩn/hiện UI trong React.

---

## 1. Ý tưởng cốt lõi: hệ thống 2 tầng

```
Đơn vị (khoa) nhập liệu  ──►  Phòng Điều dưỡng tổng hợp
```

- **Tầng đơn vị** — ĐD trưởng khoa: quản lý nhân sự khoa mình, tự giám sát quy trình kỹ thuật, nộp báo cáo tháng.
- **Tầng Phòng ĐD** — giám sát tại các đơn vị, quản lý kho văn bản, cấu hình danh mục, duyệt và tổng hợp báo cáo.

Gần như mọi bảng nghiệp vụ gắn `don_vi_id`, và dữ liệu được lọc theo đơn vị của người đăng nhập.

### Giám sát 2 cấp

| `cap_giam_sat` | Ai thực hiện | Phạm vi | Ý nghĩa |
|---|---|---|---|
| `don_vi` | ĐD trưởng khoa | Chỉ khoa mình | Khoa tự chấm nội bộ |
| `phong` | Cán bộ Phòng ĐD | Mọi đơn vị | Giám sát cấp bệnh viện |

Cả hai dùng chung thư viện quy trình và chung bảng kiểm. **Cấp KHÔNG do client chọn** — server suy ra
từ vai trò người tạo trong `luu_giam_sat`, nên ĐD trưởng không thể tạo phiếu cấp `phong`.
Mọi thống kê đều `group by cap_giam_sat` để so sánh "khoa tự chấm" vs "Phòng ĐD chấm".

---

## 2. Cài đặt

### 2.1. Triển khai lên Cloudflare

Xem **[HUONG-DAN-TRIEN-KHAI.md](HUONG-DAN-TRIEN-KHAI.md)**.

### 2.2. Sau khi triển khai — việc của quản trị viên

1. **Cấu hình → Tham số hệ thống**: kiểm tra tên bệnh viện, tên phòng (in trên phiếu giám
   sát và báo cáo Word).
2. **Cấu hình → Đơn vị / khoa**: thêm các khoa/phòng (hoặc nhập Excel — xem mục 3).
3. **Cấu hình → Người dùng & phân quyền**: tạo tài khoản Phòng Điều dưỡng, ĐD trưởng các
   khoa, lãnh đạo (hoặc nhập hàng loạt từ Excel).
4. Rà lại danh mục quy trình kỹ thuật + bảng kiểm, chỉ số báo cáo cho đúng bệnh viện mình.

### 2.3. Chạy thử trên máy (cho lập trình viên)

```bash
npm install
npm run dev:api     # build + wrangler pages dev, D1/R2 giả lập trên máy, cổng 8787
npm run dev         # (tuỳ chọn) Vite cổng 5173, chuyển tiếp /api sang 8787
```

Mở <http://localhost:8787>: lần đầu hiện màn hình khởi tạo quản trị viên.

### 2.4. Thêm bảng / sửa CSDL

Thêm tệp `migrations/00NN_ten.sql` (số thứ tự tăng dần). Lần build sau
`scripts/tao-migrations.mjs` gói vào `worker/lib/migrations.gen.js`; khi triển khai, mọi
bản cài đặt tự chạy migration còn thiếu ở lần gọi API đầu tiên (theo dõi trong bảng
`d1_migrations`, cùng tên bảng với `wrangler d1 migrations`). Không dùng `CREATE TRIGGER`
(bộ tách câu lệnh chưa hỗ trợ).

---

## 3. Sáu module

| # | Module | Nội dung |
|---|---|---|
| 1 | **Dashboard** | Thẻ số liệu + cảnh báo (CCHN sắp hết hạn, đơn vị chưa nộp báo cáo, tỉ lệ đạt dưới ngưỡng). Phạm vi khác nhau theo vai trò. |
| 2 | **Nhân sự** | Hồ sơ điều dưỡng theo đơn vị: ảnh đại diện, ngày sinh, trình độ, chức danh, CCHN, điện thoại, đối tượng (Quân/LĐHĐ), loại (Chính thức/Học việc/Thử việc) và các mốc học việc – thử việc – hợp đồng; import/xuất Excel; cảnh báo hạn CCHN; **nhật ký thay đổi từng hồ sơ**. |
| 3 | **Văn bản** | Kho văn bản pháp quy/chuyên môn: tải tệp lên R2, phân loại, tìm kiếm, theo dõi hiệu lực. |
| 4 | **Giám sát** | Phiếu chấm bảng kiểm (2 cấp), mỗi mục kèm được **ảnh minh chứng** chụp thẳng bằng điện thoại → tự tính Đạt/Không đạt → thống kê theo quy trình / đơn vị / cấp / thời gian. |
| 5 | **Báo cáo** | Đào tạo liên tục, nghiên cứu khoa học, sáng kiến, báo cáo khoa học, bài báo. Báo cáo ngày / tháng / tổng hợp có sẵn mã nhưng **đang ẩn** — đặt `AN_BAO_CAO_NGAY_THANG = false` trong `src/lib/tinhNang.js` để bật lại. |
| 6 | **Cấu hình** | Đơn vị, cơ quan ban hành, quy trình + bảng kiểm, chỉ số báo cáo, **cấu hình báo cáo**, người dùng, tham số hệ thống. Danh mục đơn vị **và danh sách tài khoản** đều có xuất/nhập Excel (chỉ admin). |

### Menu theo vai trò

| Vai trò | Thấy được |
|---|---|
| `admin` | Tất cả |
| `phong_dd` | Tất cả (Cấu hình: trừ quản lý người dùng, tham số hệ thống và xuất/nhập danh mục đơn vị) |
| `dd_truong` | Dashboard, Nhân sự, Văn bản, Giám sát, Báo cáo — **chỉ đơn vị mình** |
| `lanh_dao` | Dashboard, Văn bản, Báo cáo — **chỉ xem** |

---

### Xuất / nhập danh mục đơn vị (Cấu hình → Đơn vị / khoa)

Chỉ tài khoản `admin` thấy ba nút **Xuất Excel · Xuất JSON · Nhập file**.

- **Xuất Excel** — 6 cột `Mã · Tên đơn vị · Khối · Số giường kế hoạch · Ghi chú · Trạng thái`,
  ghi bằng nhãn tiếng Việt. File này **nhập lại được ngay**, không phải sửa cột.
- **Xuất JSON** — đúng cấu trúc trong DB (`ma, ten, khoi, giuong_ke_hoach, ghi_chu, active`),
  dùng để sao lưu hoặc chuyển sang hệ thống khác.
- **Nhập file** — nhận `.xlsx`, `.xls`, `.csv`, `.json`. JSON nhận cả mảng thuần lẫn
  `{ "don_vi": [...] }`.

Cách khớp dữ liệu: **theo cột `Mã`**. Mã đã có thì **cập nhật**, mã mới thì **thêm** —
lệnh nhập *không bao giờ xoá* đơn vị nào, kể cả đơn vị không có trong file.

Nhập luôn qua bước xem trước: mỗi dòng hiện rõ *Thêm mới / Cập nhật / lỗi*, chỉ những
dòng hợp lệ mới được gửi lên. Các lỗi bị chặn ngay ở client: thiếu mã, thiếu tên,
khối không hợp lệ, mã trùng nhau trong cùng một file.

Bộ đọc chấp nhận nhiều cách viết tiêu đề — `Mã`, `Mã đơn vị`, `Mã khoa`, `ma_don_vi`;
`Tên đơn vị`, `Tên khoa`, `Khoa`, `ten_don_vi`; `Trạng thái`, `active`, `is_active` — nên
file xuất thẳng từ bảng `dm_don_vi` của hệ thống cũ nhập được luôn, không phải đổi tên cột.
Khối ghi bằng nhãn (`Khối Nội`, `Khối CLS`) hay mã (`noi`, `cls`) đều được, còn nhận cả bộ mã
cũ (`can_lam_sang` → `cls`, `khac` → `co_quan`). Trạng thái nhận
`Đang dùng / Đã ẩn / true / false / 1 / 0`. Chữ có dấu được chuẩn hoá về NFC nên file lẫn
tổ hợp dấu rời vẫn khớp mã đúng.

Cột **Số giường kế hoạch** vắng mặt trong file thì **giữ nguyên** số đang có chứ không xoá
về 0 — file cũ xuất từ bản trước nhập lại vẫn an toàn.

Phía server, RPC `import_don_vi` kiểm tra lại quyền admin và validate lần nữa; dòng nào
lỗi thì chỉ dòng đó bị bỏ, phần còn lại vẫn vào.

### Số giường kế hoạch

Khai một lần trong **Cấu hình → Đơn vị / khoa**, biểu mẫu **Báo cáo ngày** tự điền sẵn cho
khoa chưa báo cáo — hết cảnh ngày nào cũng gõ lại một con số gần như không đổi, và gõ lệch
thì tỉ lệ sử dụng giường sai theo.

Ô trên biểu mẫu **vẫn sửa được** (hôm đó kê thêm giường), và số đã lưu trong từng phiếu
`bao_cao_ngay` được chốt theo ngày — sửa danh mục về sau không làm đổi số liệu cũ. Nếu
biểu mẫu gửi lên ô giường bỏ trống, server tự lấy số trong danh mục.

Khi nâng cấp, migration suy ngược số giường từ **phiếu báo cáo ngày gần nhất** của mỗi khoa
nên không phải gõ lại 72 đơn vị từ đầu.

---

### Hồ sơ nhân sự

Các mốc thời gian chỉ hiện khi đúng ngữ cảnh, và **server cũng lọc lại** để đổi Loại xong
không còn sót dữ liệu của loại trước:

| Trường | Chỉ hiện / chỉ lưu khi |
|---|---|
| Ngày bắt đầu – kết thúc học việc | Loại = Học việc |
| Ngày bắt đầu – kết thúc thử việc | Loại = Thử việc |
| Ngày ký – hết hợp đồng | Loại = Chính thức **và** Đối tượng = LĐHĐ |

`Bắt đầu công tác` chỉ nhập tháng/năm, lưu vào DB thành ngày 01 của tháng đó.

### Nhập hồ sơ từ Excel

Trước khi bấm nhập, chọn cách xử lý khi **trùng tên với hồ sơ đã có trong cùng khoa**:

| Lựa chọn | Việc xảy ra |
|---|---|
| Vẫn thêm mới | Giữ cả hai — khoa thật sự có hai người trùng tên |
| **Bỏ qua dòng trùng** *(mặc định)* | Chỉ thêm người chưa có, hồ sơ đang có giữ nguyên |
| Ghi đè hồ sơ cũ | Cập nhật hồ sơ đang có bằng số liệu trong file |

So trùng theo **họ tên + khoa**, bỏ qua hoa/thường và khoảng trắng thừa — cùng tên ở hai
khoa khác nhau là hai người khác nhau. Trùng ngay trong chính file cũng bắt được, nên nhập
một file có hai dòng giống nhau không tạo ra hai hồ sơ.

Ghi đè **chỉ đụng các cột có trong file**: ảnh đại diện và những gì Excel không mang theo
đều giữ nguyên.

Kết quả trả về tách bạch *thêm mới / ghi đè / bỏ qua* để đối chiếu với file.

> **Lô lớn.** Trước đây mỗi dòng tốn hai truy vấn D1, mà một lượt gọi Worker chỉ được 1000
> subrequest — quá 500 hồ sơ là gãy giữa chừng với lỗi *"Too many API requests by single
> Worker invocation"*. Nay danh mục đơn vị đọc một lần, lệnh ghi gom thành lô 100 câu (mỗi
> lô một subrequest), nên vài nghìn dòng vẫn vào gọn. Đổi lại, mọi ràng buộc (đối tượng,
> loại, trạng thái) phải kiểm ở tầng JS **trước** khi gửi lô đi.

### Xoá tất cả hồ sơ

Nút **Xoá tất cả** trên thanh công cụ Nhân sự xoá **mọi hồ sơ khớp bộ lọc đang chọn**
(đơn vị + trạng thái) — dùng khi nhập Excel sai và cần làm lại từ đầu. Ô tìm kiếm *không*
tính vào phạm vi, để cái nhìn thấy và cái bị xoá không bao giờ lệch nhau.

Vì thao tác không hoàn tác được, hộp xác nhận nói rõ số hồ sơ và phạm vi, rồi bắt **gõ tay
chữ `XOA`** mới bật nút. Cách xử lý từng hồ sơ giống hệt nút xoá một dòng: hồ sơ đã có
phiếu giám sát thì admin/Phòng ĐD vẫn xoá (tên giữ lại trong phiếu cũ nên số liệu không
đổi), còn ĐD trưởng chỉ chuyển sang *Đã nghỉ*.

Hai chốt chặn ở server (`xoa_nhan_su_hang_loat`): client gửi **bộ lọc** chứ không gửi danh
sách id — server tự tìm lại đúng tập hồ sơ nên không xoá nhầm dòng người khác vừa thêm; và
**chỉ admin** mới xoá được toàn viện, `phong_dd` bắt buộc chọn một đơn vị cụ thể. ĐD trưởng
thì luôn bị khoá vào khoa của mình, gửi đơn vị nào cũng vậy.

**Ảnh đại diện** được nén ngay ở máy người dùng trước khi tải lên (`src/lib/anh.js`):
cắt vuông ở giữa, thu về 512px, JPEG chất lượng 0.82 — ảnh 5 MB từ điện thoại còn
khoảng 30–60 KB. Ảnh gốc không bao giờ rời khỏi máy. File vào bucket `van-ban`,
thư mục `avatar/`, cột `nhan_su.avatar_url` giữ link công khai.

Cùng cơ chế đó, **ảnh minh chứng của phiếu giám sát** (`nenAnhMinhChung`) giữ nguyên
khung hình, thu cạnh dài về 1280px, JPEG 0.72 — còn khoảng 120–250 KB mà vẫn đọc được
nhãn thuốc, bảng theo dõi trong ảnh. Ảnh này vào **bucket riêng**
gắn với binding `ANH` (tiền tố khoá `anh-minh-chung/`; không gắn `ANH` thì dùng chung kho `TEP`) để đo dung
lượng và đặt vòng đời riêng, không lẫn với kho văn bản pháp quy phải giữ vĩnh viễn.

---

### Nhật ký thay đổi hồ sơ nhân sự

Hồ sơ nhân sự bị sửa từ nhiều tay: ĐD trưởng sửa người của khoa mình, Phòng ĐD sửa toàn viện,
lại thêm nhập Excel và cập nhật hàng loạt. Trước đây sửa xong không còn dấu vết — cãi nhau "ai
đổi hạn CCHN của người này" thì không tra lại được.

Nút **🕘 Lịch sử** trên từng dòng mở nhật ký của hồ sơ đó: thời điểm · thao tác · người thực
hiện · **đúng những trường đã đổi** kèm giá trị cũ → mới. Bảng `nhan_su_log`
([migration 0007](migrations/0007_nhat_ky_nhan_su.sql)) ghi năm loại thao tác: `them` · `sua` ·
`xoa` · `chuyen_nghi` · `nhap_excel`.

Vài điểm trong cách ghi:

- **Chỉ ghi trường thực sự đổi.** Sửa số điện thoại thì nhật ký một dòng số điện thoại, không
  phải cả 23 trường. `null`, chuỗi rỗng và ô để trống coi là như nhau nên không sinh thay đổi giả.
- **Bấm Lưu mà không sửa gì thì không ghi dòng nào** — nhật ký đầy dòng rỗng thì không ai đọc.
- **Sửa và ghi nhật ký đi chung một lô D1**: hoặc cả hai cùng vào, hoặc không có gì vào, không
  bao giờ sửa xong mà mất dấu vết.
- **`nhan_su_log.nhan_su_id` cố ý không đặt khoá ngoại**: xoá hẳn hồ sơ thì nhật ký vẫn còn — đó
  mới là lúc cần tra nhất. Bù lại phải tự dọn log nếu muốn xoá sạch dấu vết một người.
- Nhật ký chụp lại **tên hồ sơ và tên người thao tác** ngay lúc ghi, nên hồ sơ xoá rồi hay tài
  khoản đổi tên về sau thì đọc lại vẫn hiểu.
- ĐD trưởng chỉ xem được nhật ký hồ sơ **đơn vị mình**; hồ sơ đã xoá hẳn thì chỉ admin/Phòng ĐD
  xem được (không còn đơn vị để đối chiếu quyền).

---

### Cấu hình báo cáo (Cấu hình → Cấu hình báo cáo)

Ma trận **đơn vị × loại báo cáo**: mỗi khoa/phòng bật/tắt năm cột `Báo cáo ngày ·
Báo cáo tháng · Đào tạo liên tục · Nghiên cứu khoa học · Báo cáo tổng hợp`. Có nút lọc
nhanh theo khối và ô tìm theo tên/mã, cùng ô tick ở đầu mỗi cột để bật/tắt cả cột cho
**đúng những đơn vị đang hiện** — lọc "Khối Nội" rồi tick một cái là xong cả khối.

Sửa xong mới bấm **Lưu N thay đổi** (một lời gọi cho mọi dòng đã đổi), hoặc **Hoàn tác**.
Dòng đang có thay đổi chưa lưu được tô nền khác.

Đây không phải bảng trang trí — server đọc đúng các cờ này:

| Cột | Ảnh hưởng |
|---|---|
| `bc_ngay` | Danh sách trong **Báo cáo ngày**, thẻ "đơn vị đã nộp báo cáo ngày" trên Dashboard |
| `bc_thang` | Danh sách trong **Báo cáo tháng**, thẻ + cảnh báo "đơn vị chưa nộp" |
| `bc_dtlt`, `bc_nckh` | Chặn ghi báo cáo ĐTLT / NCKH cho khoa không thuộc diện |
| `bc_tong_hop` | Đơn vị nào được gộp vào **Báo cáo tổng hợp** và tính vào mẫu số |

Tắt cờ nghĩa là đơn vị *không thuộc diện* nộp: biến khỏi danh sách theo dõi, không bị
tính thiếu, và server từ chối thao tác ghi. Giá trị ban đầu giữ đúng nết cũ — báo cáo
ngày chỉ khối lâm sàng, các loại còn lại mọi đơn vị. Khoa lập mới cũng theo quy tắc đó.

**Báo cáo ngày** hiện mới có biểu mẫu khối lâm sàng, nên bật cờ cho khoa CLS / cơ quan
thì chưa có chỗ nhập.

### Nhập tài khoản hàng loạt (Cấu hình → Người dùng & phân quyền)

Hai nút **Xuất Excel** và **Nhập file** chỉ hiện với admin. Cột trong file:
`Tên đăng nhập · Họ và tên · Vai trò · Mã đơn vị · Chức vụ · Mật khẩu · Trạng thái`.

Khớp theo **tên đăng nhập**: đã có thì cập nhật, chưa có thì thêm — không xoá tài khoản nào.
Tên đăng nhập được bỏ dấu, bỏ khoảng trắng và hạ chữ thường đúng như lúc đăng nhập, nên gõ
`A17`, `a17` hay ` A 17 ` trong file đều ra một tài khoản. Đơn vị đi theo **mã khoa** (A17,
B16…) chứ không theo id — server tra ngược ra id.

Cột **Mật khẩu** chỉ có tác dụng lúc nhập: bắt buộc với tài khoản mới, để trống với tài khoản
đã có thì giữ nguyên mật khẩu cũ. File **xuất ra không bao giờ chứa mật khẩu** (hệ thống chỉ
giữ bản băm) nên xuất rồi nhập lại chỉ cập nhật thông tin, không đụng mật khẩu ai.

Nút **Tải file mẫu** trong hộp thoại cho ra .xlsx hai trang: trang dữ liệu 3 dòng ví dụ phủ đủ
vai trò, và trang *Hướng dẫn* ghi giá trị hợp lệ của từng cột.

Client gửi **từng lô 2 dòng** chứ không gửi một phát: băm mật khẩu PBKDF2 tốn ~4 ms CPU mỗi
tài khoản, mà mỗi lượt gọi trên gói Workers Free chỉ có 10 ms — nhập 72 tài khoản một lần là
chắc chắn quá hạn mức. Nút Nhập hiện tiến độ `Đang nhập 24/72…`; nếu đứt giữa chừng thì nhập
lại chính file đó, dòng đã vào sẽ được cập nhật chứ không nhân đôi.

---

### Tham số hệ thống (chỉ admin)

| Nhóm | Tham số |
|---|---|
| Giám sát | Ngưỡng đạt (%) |
| Nhân sự | Cảnh báo CCHN, hết hạn **hợp đồng LĐHĐ**, hết **học việc**, hết **thử việc** — mỗi loại một số ngày riêng, hiện thành thẻ cảnh báo trên Dashboard |
| Báo cáo tháng | Hạn nộp **từ ngày – đến ngày** của tháng kế tiếp; trang Báo cáo tháng hiện hạn và gắn nhãn *Đã quá hạn* |
| Báo cáo ngày | Chọn **những thứ trong tuần** phải nộp (mặc định Thứ 2 – Thứ 6), bật/tắt **ngày nghỉ lễ tự động**, và ô **ngày nghỉ bổ sung** nhập tay |

Ngày không thuộc quy định thì Dashboard ghi *"Không phải ngày báo cáo"* và không tô cảnh
báo; trang Báo cáo ngày cũng nhắc — nhưng **vẫn nhập bù được**, quy định chỉ dùng để
tính thiếu/đủ chứ không khoá biểu mẫu.

#### Ngày nghỉ lễ tính tự động

[`chung/ngay-le-vn.js`](chung/ngay-le-vn.js) sinh sẵn **11 ngày nghỉ lễ** theo Điều 112
Bộ luật Lao động 2019 cho bất kỳ năm nào — kể cả hai mốc âm lịch (**Tết Âm lịch** 5 ngày
và **Giỗ Tổ Hùng Vương** 10/3 âm), đổi bằng thuật toán lịch Việt Nam của Hồ Ngọc Đức,
múi giờ UTC+7. Không phải nhập lại mỗi năm, và bảng xem trước trong Cấu hình cho chọn
năm để đối chiếu.

Tệp này nằm ngoài `src/` và `worker/` vì **cả hai bên dùng chung**: giao diện nhắc trước
khi nhập, máy chủ tính thẻ Dashboard — chép làm hai bản thì sớm muộn cũng lệch.

Hai thứ **không** suy ra được từ luật nên phải nhập tay vào ô *Ngày nghỉ bổ sung*:
**nghỉ bù** khi lễ rơi vào cuối tuần, và **lịch nghỉ dài** do Chính phủ công bố hằng năm.
Riêng ngày liền kề của Quốc khánh, luật cho chọn trước hoặc sau 02/9 — hệ thống mặc định
lấy 01/9; năm nào nghỉ 03/9 thì tắt tự động hoặc thêm tay.

---

## 4. Công thức chấm điểm giám sát

Chỉ chấm **mục lá** (`la_nhom = false`); dòng nhóm chỉ hiển thị điểm cộng dồn.

```
tong_diem   = Σ diem_dat của các mục lá
diem_toi_da = quy_trinh_ky_thuat.tong_diem_chuan   (thường 10)
ti_le       = tong_diem / diem_toi_da × 100
ket_qua     = 'dat'  khi  ti_le ≥ nguong  VÀ  không mục `la_muc_quan_trong` nào bị dat = false
```

`nguong` lấy từ `cai_dat.nguong_dat_giam_sat` (mặc định 90) — **Cấu hình → Tham số hệ thống**.
Toàn bộ phép tính chạy **server-side** trong `luu_giam_sat`; phần tính trên phiếu chỉ để xem trước.

Đổi ngưỡng chỉ ảnh hưởng phiếu lưu **sau đó**; phiếu cũ giữ nguyên kết quả đã chấm.

**Hai dạng bảng kiểm** đều hỗ trợ:
- *Phẳng* — mục 1→N liền mạch (ví dụ QT01 Cấp cứu ngừng tuần hoàn).
- *Có nhóm* — nhóm cha `1` mang điểm cộng dồn, tiểu mục `1.1`, `1.2`… mới là mục lá được chấm.

Điểm dùng dấu phẩy thập phân khi hiển thị (0,5 / 1,5 / 2,5), lưu `numeric`.

### Ảnh minh chứng

Mỗi mục lá có thêm cột **hình ảnh minh chứng** — tối đa 6 ảnh: nút máy ảnh mở thẳng
camera sau của điện thoại (`capture="environment"`), nút còn lại lấy ảnh có sẵn trong
máy. Ảnh nén ngay trên máy rồi mới tải lên kho R2 `ANH` (hoặc `TEP`); đường dẫn
lưu thành mảng JSON ở cột `giam_sat_chi_tiet.anh_minh_chung`.

`luu_giam_sat` chỉ nhận đường dẫn khớp `/api/tep/anh-minh-chung/<khoá>` — client không
nhét được ảnh từ web ngoài vào phiếu.

Bản **xem chi tiết** gom ảnh thành một khối riêng đặt sau phần chi tiết giám sát (ngay
trước ô ký), nhóm theo từng mục bảng kiểm, mỗi ảnh có nút **Tải về** đặt lại tên thành
`minh-chung-phieu<id>-muc<mã>-<n>.jpg` cho dễ lưu hồ sơ; trong bảng chỉ còn dòng chữ nhắc
"n ảnh minh chứng — xem ở cuối phiếu". Nhờ vậy biểu mẫu giấy **giữ nguyên 4 cột**, hàng
bảng không cao thấp lộn xộn, mà ảnh vẫn xem được ở cỡ đọc ra chi tiết. Bản in giữ khối
ảnh này (thu nhỏ vừa trang giấy) và tự ẩn nút Tải về.

Ảnh tải lên rồi mà bấm huỷ không lưu phiếu thì **vẫn nằm lại R2** — giống nết của tệp
văn bản và ảnh đại diện.

---

## 5. Mô hình bảo mật

Trình duyệt **không nói chuyện thẳng với CSDL**: D1 và R2 chỉ Pages Function chạm được,
còn trình duyệt chỉ thấy `/api/*`. Bundle giao diện vì thế không chứa khoá nào.

1. **Danh tính lấy từ thẻ phiên.** `dang_nhap` trả về thẻ `<id>.<hạn>.<HMAC-SHA256>` ký
   bằng `SESSION_SECRET`, hạn 30 ngày. Mọi lời gọi gửi kèm thẻ ở header `Authorization`;
   Máy chủ **bỏ qua hoàn toàn** `p_actor_id` client gửi lên, nên không ai mạo danh được.
2. **Bảng tra hàm tường minh.** Chỉ 46 tên trong [`worker/rpc/index.js`](worker/rpc/index.js)
   gọi được; mọi hàm khác không lộ ra ngoài. Trừ `dang_nhap`, tất cả bắt buộc có thẻ hợp lệ.
3. **Danh mục** (`don_vi`, `co_quan_ban_hanh`, `quy_trinh_ky_thuat`, `bang_kiem_muc`,
   `chi_so_bao_cao`, `cai_dat`) đọc qua `/api/danh-muc/*` — vẫn phải đăng nhập, chỉ để đổ
   dropdown. Tên bảng đi qua danh sách trắng nên không chèn SQL được.
4. **Ràng buộc then chốt chạy ở server**, không chỉ ẩn UI:
   - `dd_truong` bị ép `don_vi_id` = đơn vị của mình (nhân sự, giám sát, báo cáo);
   - `cap_giam_sat` suy ra từ vai trò, client không gửi được;
   - người được giám sát phải thuộc đúng khoa được giám sát;
   - duyệt/trả lại báo cáo chỉ `phong_dd`/`admin`.

### Cách test nhanh phân quyền

Đăng nhập `ddt.am` (ĐD trưởng khoa A27 Hồi sức nội) rồi thử:

| Thử | Kết quả đúng |
|---|---|
| Mở Nhân sự | Chỉ thấy nhân sự khoa AM, không có bộ lọc đơn vị |
| Tạo phiếu giám sát | Ô "Khoa được giám sát" bị khoá; badge ghi *Khoa tự giám sát* |
| Sửa URL `/bao-cao/nhap/<id khoa khác>` | Vẫn hiện báo cáo khoa AM (server ép đơn vị) |
| Vào `/cau-hinh` | Bị đá về Dashboard |
| Gọi `POST /api/rpc/ds_nhan_su` với `p_actor_id: 1` | Vẫn chỉ trả nhân sự khoa AM |
| Gọi `POST /api/rpc/luu_don_vi` | HTTP 403 — vai trò không đủ quyền |

### Giới hạn đã biết

Đây là mô hình vừa đủ cho hệ nội bộ, **không phải mô hình chặt nhất**:

- Thẻ phiên lưu ở `localStorage` (kèm hồ sơ công khai, không có mật khẩu). Hết hạn sau 30
  ngày nhưng **chưa thu hồi được sớm** — muốn đá hết mọi phiên phải đổi `SESSION_SECRET`.
- **Chưa chống dò mật khẩu** bằng giới hạn số lần thử. Cần thì đặt Rate Limiting rule
  của Cloudflare cho `/api/rpc/dang_nhap`.
- **Tệp trong R2 đọc công khai** theo đường dẫn ngẫu nhiên (giống bucket public cũ): ai có
  link là xem được. Cần kín hơn thì bắt kiểm thẻ phiên trong `doc_tep`
  ([`worker/lib/tep.js`](worker/lib/tep.js)) — đổi được trong vài dòng, nhưng bù lại
  không dán link ra ngoài app được nữa.
- Xoá văn bản chỉ xoá bản ghi, **tệp vẫn nằm lại R2** (giữ nguyên nết cũ để khôi phục nhầm
  còn tệp gốc). Đổi ảnh đại diện, bỏ ảnh minh chứng khỏi phiếu giám sát cũng vậy.
- **Ảnh minh chứng chụp tại giường bệnh** cũng đọc công khai theo đường dẫn ngẫu nhiên như
  mọi tệp khác. Ảnh loại này dễ lọt mặt người bệnh hoặc thông tin trên bảng theo dõi, nên
  hoặc nhắc người giám sát chỉ chụp thao tác/dụng cụ, hoặc bắt kiểm thẻ phiên trong
  `doc_tep` cho riêng tiền tố `anh-minh-chung/`.

---

## 6. Nguyên tắc dữ liệu y tế

- **KHÔNG lưu dữ liệu định danh người bệnh** trong hệ thống này. Form upload văn bản có cảnh báo sẵn.
- Kết quả giám sát và hồ sơ nhân sự (CCHN) là dữ liệu nhạy cảm nội bộ: `dd_truong` chỉ thấy đơn vị mình.
- Danh mục chỉ số báo cáo **cấu hình được** — Phòng ĐD đổi chỉ tiêu theo kỳ mà không cần sửa code.

---

## 7. Deploy Cloudflare Pages

Xem **[HUONG-DAN-TRIEN-KHAI.md](HUONG-DAN-TRIEN-KHAI.md)**. Cập nhật bản mới: kho fork
trên GitHub → **Sync fork**, Cloudflare tự build lại; dữ liệu trong D1 giữ nguyên, migration
mới tự chạy.

---

## 8. PWA — cài lên điện thoại

App chạy được như ứng dụng cài đặt (Progressive Web App), không cần lên chợ ứng dụng.

**Cài đặt**
- **Android / Chrome**: mở link → menu ⋮ → *Thêm vào màn hình chính* (hoặc Chrome tự gợi ý cài).
- **iOS / Safari**: mở link → nút Chia sẻ → *Thêm vào MH chính*. Bắt buộc dùng Safari.
- Mở ra chạy toàn màn hình, không thanh địa chỉ, icon là logo của app (thay bằng logo bệnh viện mình: `public/logo.svg` và các `icon-*.png`).

**Giao diện mobile**
- Thanh điều hướng dưới đáy (tối đa 5 ô, thừa gộp vào nút **Thêm** mở menu đầy đủ) —
  thao tác một tay khi ĐD trưởng đi giám sát tại buồng bệnh.
- Có chừa lề an toàn cho tai thỏ và thanh vuốt iPhone (`env(safe-area-inset-*)`).
- Tắt kéo-để-tải-lại để không mất phiếu đang chấm dở.

**Ngoại tuyến** — [`public/sw.js`](public/sw.js), viết tay, không thêm thư viện:
- Vỏ ứng dụng (`index.html`, logo, icon) và `/assets/*` được cache → mất mạng vẫn mở được app.
- **Mọi request `/api/*` KHÔNG bao giờ được cache** — không lưu dữ liệu xuống máy, không
  hiển thị số liệu cũ, và không để dữ liệu của người này còn lại cho người sau đăng nhập
  trên cùng máy. API dùng chung tên miền với app nên đây là ngoại lệ tường minh trong `sw.js`.
- Điều hướng trang chạy *network-first*: có mạng luôn lấy bản mới nhất.

Muốn ép mọi máy làm mới toàn bộ cache: sửa `PHIEN_BAN` trong `public/sw.js`
(ví dụ `ctdd-v1` → `ctdd-v2`) rồi deploy lại.
Service worker **chỉ đăng ký ở bản build**, chạy `npm run dev` không bị nó xen vào.

---

## 9. Cấu trúc mã nguồn

```
chung/                 DÙNG CHUNG cho cả giao diện lẫn máy chủ
  ngay-le-vn.js  ngày nghỉ lễ Việt Nam + đổi lịch âm (Điều 112 BLLĐ 2019)

src/                   GIAO DIỆN (React + Vite)
  lib/         api.js (gọi /api, đính thẻ phiên) · hooks.js (danh mục)
               format.js (vi-VN) · constants.js (nhãn + menu) · xuatWord.js
               anh.js — nén ảnh đại diện ngay ở máy trước khi tải lên
  auth/        AuthContext.jsx (auth tự quản) · LoginPage.jsx
  layout/      AppLayout.jsx (sidebar + thanh dưới mobile) · DoiMatKhau.jsx
  components/  ui.jsx (gồm BieuDoDuong / BieuDoTron vẽ bằng SVG thuần)
               DataTable.jsx · Modal.jsx · ToastContext.jsx
  modules/     dashboard/ nhan-su/ van-ban/ giam-sat/ bao-cao/ cau-hinh/
               cau-hinh/TabCauHinhBaoCao.jsx — ma trận đơn vị × loại báo cáo
               cau-hinh/donViIO.js — đọc/xuất danh mục đơn vị (thuần JS, test được)
               nhan-su/nhanSuIO.js — đọc file Excel nhân sự (thuần JS, test được)
               nhan-su/ChonAvatar.jsx — chọn + nén + tải ảnh đại diện
  styles/      tokens.css (hệ màu xanh lá, sáng/tối, lề an toàn PWA) · app.css

functions/             CỬA VÀO của Pages: api/[[route]].js -> worker/api.js

worker/                BACKEND (chạy trong Pages Function)
  api.js       định tuyến /api/*, gói mọi lỗi thành JSON
  lib/         db.js (bọc D1) · auth.js (phân quyền) · phien.js (thẻ HMAC)
               khoi-tao.js (tự chạy migration, khoá phiên tự sinh)
               migrations.gen.js (SINH TỰ ĐỘNG khi build từ migrations/*.sql)
               matkhau.js (PBKDF2 + đọc được hash bcrypt cũ) · tep.js (R2)
               tien-ich.js (đổi kiểu SQLite ↔ JSON, mốc thời gian giờ VN) · loi.js
  rpc/         index.js (bảng tra 46 hàm) · auth · nguoi-dung · danh-muc · nhan-su
               van-ban · giam-sat · bao-cao · bao-cao-ngay · dtlt-nckh · dashboard

migrations/            0001_schema.sql (16 bảng) · 0002_seed.sql (danh mục + bảng kiểm)
scripts/               tao-migrations.mjs (gói migrations vào Worker, chạy trong build)
public/                logo.svg · anh-bia.svg · icon-192/512 · icon-maskable-512 · apple-touch-icon
                       manifest.webmanifest · sw.js · _headers
wrangler.jsonc         chỉ dùng chạy thử trên máy (binding thật gắn ở trang Settings của Pages)
```

Biểu đồ vẽ bằng SVG thuần trong `components/ui.jsx`, không thêm thư viện chart.
Đổi màu hệ thống chỉ cần sửa nhóm biến `--brand*`, `--sidebar-*`, `--c1…--c5` trong
`styles/tokens.css` (hiện là xanh lá `#0f8a4a`; nền trang đăng nhập ở `--login-bg`) —
nhớ sửa cả `theme_color` trong `public/manifest.webmanifest` và thẻ `theme-color`
trong `index.html` cho khớp.

`xlsx` và `docx` nạp bằng dynamic import nên chỉ tải khi bấm xuất file.
