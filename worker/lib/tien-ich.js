// worker/lib/tien-ich.js — chuyển đổi kiểu dữ liệu và mốc thời gian.
//
// SQLite không có kiểu boolean/date/timestamptz như Postgres:
//   boolean     -> integer 0/1        (đọc ra phải đổi lại thành true/false)
//   date        -> text 'YYYY-MM-DD'
//   timestamptz -> text ISO 8601 UTC ('2026-08-28T03:12:45.123Z')
// So sánh chuỗi ISO theo thứ tự từ điển trùng với so sánh thời gian, nên các
// bộ lọc theo khoảng ngày vẫn chạy đúng trên cột text.
import { ngayLeVNDangTap } from '../../chung/ngay-le-vn.js'

/** Giờ Việt Nam. D1 không có múi giờ nên "hôm nay" phải tự quy đổi. */
const LECH_VN = 7 * 60 * 60 * 1000

/** Ngày hôm nay theo giờ Việt Nam, dạng 'YYYY-MM-DD' (thay `current_date`). */
export const homNay = () => new Date(Date.now() + LECH_VN).toISOString().slice(0, 10)

/** Thời điểm hiện tại, ISO UTC (thay `now()`). */
export const bayGio = () => new Date().toISOString()

/** 'YYYY-MM-DD' + n ngày. */
export function themNgay(ngay, n) {
  const d = new Date(`${ngay}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

/** (2026, 8) -> '2026-08-01' */
export const dauThang = (nam, thang) =>
  `${String(nam).padStart(4, '0')}-${String(thang).padStart(2, '0')}-01`

/** (2026, 8) -> '2026-09-01' — mốc chặn trên, luôn so sánh bằng '<'. */
export const dauThangSau = (nam, thang) =>
  thang >= 12 ? dauThang(nam + 1, 1) : dauThang(nam, thang + 1)

/**
 * Kỳ báo cáo tháng M: từ ngày 26 tháng M−1 đến hết ngày 25 tháng M.
 * (2026, 8) -> '2026-08-26' — mốc chặn trên, luôn so sánh bằng '<'.
 */
export const dauKySau = (nam, thang) => `${dauThang(nam, thang).slice(0, 8)}26`

/** (2026, 8) -> '2026-07-26' ; (2026, 1) -> '2025-12-26' */
export const dauKy = (nam, thang) =>
  thang <= 1 ? dauKySau(nam - 1, 12) : dauKySau(nam, thang - 1)

/** Số ngày giữa hai mốc 'YYYY-MM-DD' (b - a). */
export const soNgay = (a, b) =>
  Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000)

/** Thứ trong tuần của 'YYYY-MM-DD' theo ISO: 1 = Thứ 2 … 6 = Thứ 7, 7 = Chủ nhật. */
export const thuTrongTuan = (ngay) =>
  ((new Date(`${ngay}T00:00:00Z`).getUTCDay() + 6) % 7) + 1

/**
 * Ngày này có phải ngày đơn vị phải nộp báo cáo ngày không?
 * Quy tắc lấy từ cài đặt: danh sách thứ phải nộp, trừ ngày nghỉ lễ chính thức
 * (nếu bật tự động) và trừ ngày nghỉ bổ sung nhập tay.
 *
 * @param {string} ngay     'YYYY-MM-DD'
 * @param {string} chuoiThu ví dụ '1,2,3,4,5'
 * @param {string} chuoiLe  ngày nghỉ bổ sung, ví dụ '2026-09-03,2026-02-21'
 * @param {boolean} leTuDong áp dụng ngày lễ Việt Nam theo luật
 */
export function laNgayBaoCao(ngay, chuoiThu, chuoiLe, leTuDong = true) {
  const tach = (s) =>
    String(s ?? '').split(',').map((x) => x.trim()).filter(Boolean)

  const thu = tach(chuoiThu).map(Number).filter((n) => n >= 1 && n <= 7)
  // Chưa cấu hình thứ nào thì coi như mọi ngày đều phải báo cáo
  if (thu.length && !thu.includes(thuTrongTuan(ngay))) return false
  if (tach(chuoiLe).includes(ngay)) return false
  if (leTuDong && ngayLeVNDangTap(Number(ngay.slice(0, 4))).has(ngay)) return false
  return true
}

/* ─────────────── chuyển kiểu ─────────────── */

/** Số, không nhận NaN/null — dùng cho các ô đếm. */
export const n0 = (v) => {
  const n = Number(v)
  return Number.isFinite(n) ? n : 0
}

/** Số nguyên >= 0 (thay `greatest(coalesce(...,0), 0)`). */
export const nguyenDuong = (v) => Math.max(Math.trunc(n0(v)), 0)

/** Chuỗi đã cắt khoảng trắng; rỗng -> null (thay `nullif(trim(...), '')`). */
export const chuoi = (v) => {
  if (v === null || v === undefined) return null
  const s = String(v).trim()
  return s === '' ? null : s
}

/** Số hoặc null (ô nhập để trống). */
export const soHoacNull = (v) => {
  if (v === null || v === undefined || v === '') return null
  const n = Number(v)
  return Number.isFinite(n) ? n : null
}

/** Khoá ngoại: '' / undefined -> null, còn lại -> số nguyên. */
export const idHoacNull = (v) => {
  if (v === null || v === undefined || v === '') return null
  const n = Number(v)
  return Number.isInteger(n) ? n : null
}

/** integer 0/1 của SQLite -> boolean cho client; null giữ nguyên null. */
export const co = (v) => (v === null || v === undefined ? null : Boolean(v))

/** Làm tròn n chữ số thập phân, giữ null (thay `round(x, n)`). */
export const lamTron = (v, n = 1) => {
  if (v === null || v === undefined) return null
  const x = Number(v)
  if (!Number.isFinite(x)) return null
  const he = 10 ** n
  return Math.round(x * he) / he
}

/**
 * So sánh chuỗi kiểu `ilike '%tu_khoa%'` của Postgres.
 * Dùng ở tầng JS cho các bộ lọc có dấu tiếng Việt: LIKE của SQLite chỉ
 * không phân biệt hoa/thường với bảng mã ASCII.
 */
export const chua = (chuoiGoc, tuKhoa) =>
  String(chuoiGoc ?? '').toLowerCase().includes(String(tuKhoa ?? '').toLowerCase())

/** Sắp xếp theo tiếng Việt (thay `order by` của Postgres với collation vi). */
export const sanhVi = (a, b) =>
  String(a ?? '').localeCompare(String(b ?? ''), 'vi', { numeric: true })

/** Sắp mảng theo một danh sách hàm lấy khoá, mỗi khoá có thể đảo chiều. */
export function sapXep(mang, ...khoa) {
  return mang.sort((x, y) => {
    for (const k of khoa) {
      const { lay, giam = false } = typeof k === 'function' ? { lay: k } : k
      const a = lay(x)
      const b = lay(y)
      if (a === b) continue
      // null luôn xuống cuối, bất kể chiều sắp xếp
      if (a === null || a === undefined) return 1
      if (b === null || b === undefined) return -1
      const d = typeof a === 'number' && typeof b === 'number' ? a - b : sanhVi(a, b)
      if (d !== 0) return giam ? -d : d
    }
    return 0
  })
}
