// src/modules/cau-hinh/donViIO.js
// Đọc / xuất danh mục đơn vị. Tách khỏi giao diện để test được độc lập.
// Quy ước: file xuất ra dùng nhãn tiếng Việt, khi nhập lại tự dịch ngược về mã.
import { boDau, isoNgay } from '../../lib/format'
import { KHOI_DON_VI } from '../../lib/constants'

/* ─────────────────────────── Xuất ─────────────────────────── */

export const NHAN_COT = {
  ma: 'Mã',
  ten: 'Tên đơn vị',
  khoi: 'Khối',
  giuong_ke_hoach: 'Số giường kế hoạch',
  so_ky_thuat_vien: 'Số kỹ thuật viên',
  so_dieu_duong: 'Số điều dưỡng',
  ghi_chu: 'Ghi chú',
  active: 'Trạng thái',
}

/** Một bản ghi DB -> một dòng trong file Excel (nhãn tiếng Việt). */
export const dongXuat = (r) => ({
  [NHAN_COT.ma]: r.ma ?? '',
  [NHAN_COT.ten]: r.ten ?? '',
  [NHAN_COT.khoi]: KHOI_DON_VI[r.khoi] || r.khoi || '',
  [NHAN_COT.giuong_ke_hoach]: Number(r.giuong_ke_hoach) || 0,
  [NHAN_COT.so_ky_thuat_vien]: Number(r.so_ky_thuat_vien) || 0,
  [NHAN_COT.so_dieu_duong]: Number(r.so_dieu_duong) || 0,
  [NHAN_COT.ghi_chu]: r.ghi_chu ?? '',
  [NHAN_COT.active]: r.active ? 'Đang dùng' : 'Đã ẩn',
})

/** Xuất danh mục ra .xlsx — file này nhập lại được ngay, không cần sửa cột. */
export async function xuatDonViExcel(rows, tenFile = `danh-muc-don-vi-${isoNgay()}.xlsx`) {
  const XLSX = await import('xlsx')
  const ws = XLSX.utils.json_to_sheet(rows.map(dongXuat))
  ws['!cols'] = [
  { wch: 10 },
  { wch: 42 },
  { wch: 16 },
  { wch: 18 },
  { wch: 12 },
  { wch: 14 },
  { wch: 30 },
  { wch: 12 },
]
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'Don vi')
  XLSX.writeFile(wb, tenFile)
}

/** Xuất .json đúng cấu trúc trong DB — dùng để sao lưu hoặc chuyển hệ thống. */
export function xuatDonViJson(rows) {
  const goc = rows.map((r) => ({
    ma: r.ma,
    ten: r.ten,
    khoi: r.khoi || null,
    giuong_ke_hoach: Number(r.giuong_ke_hoach) || 0,
    so_ky_thuat_vien: Number(r.so_ky_thuat_vien) || 0,
    so_dieu_duong: Number(r.so_dieu_duong) || 0,
    ghi_chu: r.ghi_chu || null,
    active: Boolean(r.active),
  }))
  const blob = new Blob([JSON.stringify(goc, null, 2)], { type: 'application/json;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `danh-muc-don-vi-${isoNgay()}.json`
  a.click()
  URL.revokeObjectURL(url)
}

/* ─────────────────────────── Nhập ─────────────────────────── */

// Nhãn cột trong file (đã bỏ dấu) -> tên cột trong DB
const MAP_COT = {
  ma: 'ma',
  'ma don vi': 'ma',
  'ma khoa': 'ma',
  ma_don_vi: 'ma', // tên cột của bảng dm_don_vi bên hệ thống cũ
  ten: 'ten',
  'ten don vi': 'ten',
  'ten khoa': 'ten',
  'don vi': 'ten',
  khoa: 'ten',
  ten_don_vi: 'ten',
  khoi: 'khoi',
  'khoi don vi': 'khoi',
  khoi_don_vi: 'khoi',
  'so giuong ke hoach': 'giuong_ke_hoach',
  'so giuong': 'giuong_ke_hoach',
  giuong: 'giuong_ke_hoach',
  giuong_ke_hoach: 'giuong_ke_hoach',
  'giuong ke hoach': 'giuong_ke_hoach',
  'so ky_thuat_vien': 'ky_thuat_vien',
  'so ki thuat vien': 'ky_thuat_vien',
  'ky thuat vien': 'so_ky_thuat_vien',
  'ki thuat vien': 'so_ky_thuat_vien',
  so_ky_thuat_vien: 'so_ky_thuat_vien',
  'so dieu duong': 'so_dieu_duong',
'dieu duong': 'so_dieu_duong',
so_dieu_duong: 'so_dieu_duong',
  'ghi chu': 'ghi_chu',
  ghi_chu: 'ghi_chu',
  'trang thai': 'active',
  active: 'active',
  is_active: 'active',
  'su dung': 'active',
}

// Nhận cả mã (noi, cls…) lẫn nhãn tiếng Việt (Khối Nội, Khối CLS…),
// kèm mấy cách viết cũ để file xuất từ bản trước vẫn nhập lại được.
const MAP_KHOI = {
  ...Object.fromEntries(Object.keys(KHOI_DON_VI).map((k) => [k, k])),
  ...Object.fromEntries(Object.entries(KHOI_DON_VI).map(([k, v]) => [boDau(v), k])),
  noi: 'noi',
  ngoai: 'ngoai',
  cls: 'cls',
  'can lam sang': 'cls',
  can_lam_sang: 'cls',
  'co quan': 'co_quan',
  co_quan: 'co_quan',
  khac: 'co_quan',
}

const TAT = new Set(['0', 'false', 'no', 'khong', 'da an', 'an', 'ngung', 'ngung dung', 'tat'])

/** Nhãn trạng thái -> boolean. Trống coi như đang dùng. */
export function chuanActive(v) {
  if (v === null || v === undefined || v === '') return true
  if (typeof v === 'boolean') return v
  return !TAT.has(boDau(String(v).trim()))
}

/** Số giường: bỏ trống thì trả undefined để lệnh nhập giữ nguyên số đang có. */
export function chuanGiuong(v) {
  if (v === null || v === undefined || String(v).trim() === '') return undefined
  const n = Number(String(v).replace(/[^\d.-]/g, ''))
  return Number.isFinite(n) && n >= 0 ? Math.trunc(n) : undefined
}

/**
 * Một bản ghi thô (Excel hoặc JSON) -> dữ liệu đơn vị đã chuẩn hóa.
 * Khối không nhận ra được trả về dạng '?<giá trị gốc>' để bước kiểm tra bắt lỗi.
 */
export function chuanDong(raw) {
  const o = {}
  for (const [k, v] of Object.entries(raw)) {
    const cot = MAP_COT[boDau(String(k).trim())]
    if (cot && (o[cot] === undefined || o[cot] === '')) o[cot] = v
  }
  // Chuẩn hoá NFC: dữ liệu xuất từ hệ thống khác hay lẫn tổ hợp dấu rời (NFD),
  // để nguyên thì so mã và tìm kiếm sẽ trượt dù nhìn giống hệt nhau.
  const nfc = (v) => String(v ?? '').normalize('NFC').trim()
  const khoiTho = nfc(o.khoi)
  return {
    ma: nfc(o.ma).toUpperCase(),
    ten: nfc(o.ten),
    khoi: khoiTho ? MAP_KHOI[boDau(khoiTho)] ?? `?${khoiTho}` : '',
    giuong_ke_hoach: chuanGiuong(o.giuong_ke_hoach),
    so_ky_thuat_vien: chuanGiuong(o.so_ky_thuat_vien),
    so_dieu_duong: chuanGiuong(o.so_dieu_duong),
    ghi_chu: nfc(o.ghi_chu),
    active: chuanActive(o.active),
  }
}

/**
 * Gắn số dòng, lỗi và cờ "thêm mới / cập nhật".
 * @param maDaCo Set mã đơn vị đang có trong danh mục (viết hoa).
 */
export function kiemTraDanhSach(rows, maDaCo = new Set()) {
  const daGap = new Set()
  return rows.map((r, i) => {
    let loi = ''
    if (!r.ma) loi = 'Thiếu mã đơn vị'
    else if (!r.ten) loi = 'Thiếu tên đơn vị'
    else if (r.khoi.startsWith('?')) loi = `Khối "${r.khoi.slice(1)}" không hợp lệ`
    else if (daGap.has(r.ma)) loi = `Mã "${r.ma}" bị trùng trong file`
    if (r.ma) daGap.add(r.ma)
    return { ...r, _dong: i + 2, _loi: loi, _moi: !maDaCo.has(r.ma) }
  })
}

/** Đọc file người dùng chọn (.xlsx / .xls / .csv / .json) -> mảng bản ghi đã chuẩn hoá. */
export async function docFileDonVi(file) {
  let tho
  if (/\.json$/i.test(file.name)) {
    const j = JSON.parse(await file.text())
    // Nhận cả mảng thuần lẫn { don_vi: [...] } (định dạng sao lưu).
    const ds = Array.isArray(j) ? j : Array.isArray(j?.don_vi) ? j.don_vi : null
    if (!ds) throw new Error('JSON phải là một mảng, hoặc object có khoá "don_vi"')
    tho = ds
  } else {
    const XLSX = await import('xlsx')
    // CSV phải đọc dạng chuỗi: đọc dạng nhị phân thì SheetJS đoán bảng mã sai,
    // tiêu đề tiếng Việt ("Mã", "Tên đơn vị") hỏng dấu và không map được cột.
    const laCsv = /\.csv$/i.test(file.name)
    const wb = laCsv
      ? XLSX.read(await file.text(), { type: 'string' })
      : XLSX.read(await file.arrayBuffer(), { cellDates: false })
    tho = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '' })
  }
  return tho.map(chuanDong)
}
