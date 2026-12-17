// src/modules/cau-hinh/nguoiDungIO.js
// Đọc / xuất danh sách tài khoản. Tách khỏi giao diện để test được độc lập.
// Cùng quy ước với donViIO.js: file xuất ra dùng nhãn tiếng Việt, nhập lại tự
// dịch ngược về mã.
//
// Khác một điểm quan trọng so với danh mục đơn vị: file gắn ĐƠN VỊ theo **mã
// khoa** chứ không theo id — người lập file nhìn thấy "A17", không ai biết id
// trong CSDL là mấy. Server tra ngược mã ra id.
//
// Cột Mật khẩu chỉ dùng khi NHẬP, và không bao giờ có mặt trong file xuất ra:
// hệ thống chỉ giữ bản băm, không đọc lại được mật khẩu của ai.
import { boDau, isoNgay } from '../../lib/format'
import { VAI_TRO } from '../../lib/constants'

/* ─────────────────────────── Xuất ─────────────────────────── */

export const NHAN_COT = {
  username: 'Tên đăng nhập',
  ho_ten: 'Họ và tên',
  vai_tro: 'Vai trò',
  ma_don_vi: 'Mã đơn vị',
  chuc_vu: 'Chức vụ',
  mat_khau: 'Mật khẩu',
  active: 'Trạng thái',
}

const CO_DAI = [{ wch: 18 }, { wch: 30 }, { wch: 20 }, { wch: 12 }, { wch: 22 }, { wch: 14 }, { wch: 12 }]

/** Một bản ghi DB -> một dòng trong file Excel (nhãn tiếng Việt). */
export const dongXuat = (r, maTheoId = {}) => ({
  [NHAN_COT.username]: r.username ?? '',
  [NHAN_COT.ho_ten]: r.ho_ten ?? '',
  [NHAN_COT.vai_tro]: VAI_TRO[r.vai_tro] || r.vai_tro || '',
  [NHAN_COT.ma_don_vi]: maTheoId[r.don_vi_id] ?? '',
  [NHAN_COT.chuc_vu]: r.chuc_vu ?? '',
  [NHAN_COT.mat_khau]: '', // để trống = giữ nguyên mật khẩu đang dùng
  [NHAN_COT.active]: r.active ? 'Hoạt động' : 'Đã khoá',
})

/**
 * Xuất danh sách tài khoản ra .xlsx. File này nhập lại được ngay: cột Mật khẩu
 * để trống nên nhập lại chỉ cập nhật thông tin, không đụng tới mật khẩu ai cả.
 */
export async function xuatNguoiDungExcel(rows, donVi = [], tenFile = `tai-khoan-${isoNgay()}.xlsx`) {
  const XLSX = await import('xlsx')
  const maTheoId = Object.fromEntries(donVi.map((d) => [d.id, d.ma]))
  const ws = XLSX.utils.json_to_sheet(rows.map((r) => dongXuat(r, maTheoId)))
  ws['!cols'] = CO_DAI
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'Tai khoan')
  XLSX.writeFile(wb, tenFile)
}

/**
 * File mẫu: vài dòng ví dụ phủ đủ bốn vai trò, kèm một trang "Hướng dẫn" ghi rõ
 * giá trị hợp lệ của từng cột — người lập file không phải hỏi lại.
 */
export async function xuatMauNguoiDung(donVi = [], tenFile = 'mau-danh-sach-tai-khoan.xlsx') {
  const XLSX = await import('xlsx')
  const maVD = donVi.find((d) => d.active)?.ma || 'A17'

  const mau = [
    { username: 'ddt.a17', ho_ten: 'Nguyễn Thị Hoa', vai_tro: 'dd_truong', ma_don_vi: maVD, chuc_vu: 'Điều dưỡng trưởng', mat_khau: '123456', active: 1 },
    { username: 'cbpdd', ho_ten: 'Trần Văn Nam', vai_tro: 'phong_dd', ma_don_vi: '', chuc_vu: 'Chuyên viên', mat_khau: '123456', active: 1 },
    { username: 'bgd.xem', ho_ten: 'Lê Minh Quang', vai_tro: 'lanh_dao', ma_don_vi: '', chuc_vu: 'Phó Giám đốc', mat_khau: '123456', active: 1 },
  ]
  // Dòng mẫu ghi thẳng mã đơn vị (không qua don_vi_id như bản ghi thật) nên
  // phải đắp lại hai cột này sau dongXuat, kẻo file mẫu ra thiếu chính hai ô
  // mà người dùng cần nhìn nhất.
  const ws = XLSX.utils.json_to_sheet(mau.map((r) => ({
    ...dongXuat(r),
    [NHAN_COT.ma_don_vi]: r.ma_don_vi,
    [NHAN_COT.mat_khau]: r.mat_khau,
  })))
  ws['!cols'] = CO_DAI

  const huongDan = [
    ['Cột', 'Bắt buộc', 'Giá trị hợp lệ'],
    [NHAN_COT.username, 'Có', 'Không dấu, không khoảng trắng. Trùng tên đăng nhập đã có = CẬP NHẬT tài khoản đó.'],
    [NHAN_COT.ho_ten, 'Có', 'Họ tên đầy đủ, hiển thị trên phiếu và báo cáo.'],
    [NHAN_COT.vai_tro, 'Có', Object.values(VAI_TRO).join(' / ') + '  (hoặc mã: ' + Object.keys(VAI_TRO).join(', ') + ')'],
    [NHAN_COT.ma_don_vi, 'Khi là ĐD trưởng', 'Mã khoa trong Cấu hình → Đơn vị, ví dụ ' + maVD + '. Vai trò khác để trống = phạm vi toàn viện.'],
    [NHAN_COT.chuc_vu, 'Không', 'Ví dụ: Điều dưỡng trưởng, Chuyên viên.'],
    [NHAN_COT.mat_khau, 'Với tài khoản MỚI', 'Tối thiểu 6 ký tự. Với tài khoản đã có, để trống = giữ nguyên mật khẩu cũ.'],
    [NHAN_COT.active, 'Không', 'Hoạt động / Đã khoá. Bỏ trống coi như Hoạt động.'],
  ]
  const wsHd = XLSX.utils.aoa_to_sheet(huongDan)
  wsHd['!cols'] = [{ wch: 18 }, { wch: 18 }, { wch: 78 }]

  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'Tai khoan')
  XLSX.utils.book_append_sheet(wb, wsHd, 'Huong dan')
  XLSX.writeFile(wb, tenFile)
}

/* ─────────────────────────── Nhập ─────────────────────────── */

// Nhãn cột trong file (đã bỏ dấu) -> tên trường
const MAP_COT = {
  'ten dang nhap': 'username',
  username: 'username',
  'tai khoan': 'username',
  'ten tai khoan': 'username',
  user: 'username',
  'ho va ten': 'ho_ten',
  'ho ten': 'ho_ten',
  ho_ten: 'ho_ten',
  ten: 'ho_ten',
  'vai tro': 'vai_tro',
  vai_tro: 'vai_tro',
  quyen: 'vai_tro',
  'phan quyen': 'vai_tro',
  'ma don vi': 'ma_don_vi',
  ma_don_vi: 'ma_don_vi',
  'ma khoa': 'ma_don_vi',
  'don vi': 'ma_don_vi',
  khoa: 'ma_don_vi',
  ma: 'ma_don_vi',
  'chuc vu': 'chuc_vu',
  chuc_vu: 'chuc_vu',
  'mat khau': 'mat_khau',
  mat_khau: 'mat_khau',
  password: 'mat_khau',
  'trang thai': 'active',
  active: 'active',
  'su dung': 'active',
}

// Nhận cả mã (dd_truong…) lẫn nhãn tiếng Việt (ĐD trưởng đơn vị…) và vài cách
// gọi quen miệng ở viện.
const MAP_VAI_TRO = {
  ...Object.fromEntries(Object.keys(VAI_TRO).map((k) => [k, k])),
  ...Object.fromEntries(Object.entries(VAI_TRO).map(([k, v]) => [boDau(v), k])),
  admin: 'admin',
  'quan tri': 'admin',
  'quan tri he thong': 'admin',
  'phong dd': 'phong_dd',
  'phong dieu duong': 'phong_dd',
  'dd truong': 'dd_truong',
  'dieu duong truong': 'dd_truong',
  'dd truong don vi': 'dd_truong',
  'dd truong khoa': 'dd_truong',
  'lanh dao': 'lanh_dao',
  'chi xem': 'lanh_dao',
}

const TAT = new Set(['0', 'false', 'no', 'khong', 'da khoa', 'khoa', 'ngung', 'tat', 'da an'])

/** Nhãn trạng thái -> boolean. Trống coi như đang hoạt động. */
export function chuanActive(v) {
  if (v === null || v === undefined || v === '') return true
  if (typeof v === 'boolean') return v
  return !TAT.has(boDau(String(v).trim()))
}

/**
 * Chuẩn hoá tên đăng nhập: bỏ dấu, bỏ khoảng trắng, viết thường — đúng như ô
 * nhập trong biểu mẫu và như cách `dang_nhap` tra tài khoản. Nhờ vậy gõ "A17"
 * hay "a17" trong file đều ra một tài khoản.
 */
export const chuanUsername = (v) =>
  boDau(String(v ?? '').normalize('NFC'))
    .replace(/\s+/g, '')
    .toLowerCase()

/** Một bản ghi thô (Excel / JSON) -> object đã chuẩn hoá. */
export function chuanDong(raw) {
  const o = {}
  for (const [k, v] of Object.entries(raw)) {
    const cot = MAP_COT[boDau(String(k).trim())]
    if (cot && (o[cot] === undefined || o[cot] === '')) o[cot] = v
  }
  // Chuẩn hoá NFC: file xuất từ hệ khác hay lẫn tổ hợp dấu rời (NFD), để nguyên
  // thì so mã và tìm kiếm trượt dù nhìn giống hệt nhau.
  const nfc = (v) => String(v ?? '').normalize('NFC').trim()
  const vaiTroTho = nfc(o.vai_tro)
  return {
    username: chuanUsername(o.username),
    ho_ten: nfc(o.ho_ten),
    vai_tro: vaiTroTho ? MAP_VAI_TRO[boDau(vaiTroTho)] ?? `?${vaiTroTho}` : 'dd_truong',
    ma_don_vi: nfc(o.ma_don_vi).toUpperCase(),
    chuc_vu: nfc(o.chuc_vu),
    mat_khau: String(o.mat_khau ?? '').trim(),
    active: chuanActive(o.active),
  }
}

/**
 * Gắn số dòng, lỗi và cờ "thêm mới / cập nhật".
 * @param userDaCo Set tên đăng nhập đang có (đã chuẩn hoá).
 * @param maDonVi  Set mã đơn vị hợp lệ (viết hoa).
 */
export function kiemTraDanhSach(rows, userDaCo = new Set(), maDonVi = new Set()) {
  const daGap = new Set()
  return rows.map((r, i) => {
    const moi = !userDaCo.has(r.username)
    let loi = ''
    if (!r.username) loi = 'Thiếu tên đăng nhập'
    else if (!r.ho_ten) loi = 'Thiếu họ và tên'
    else if (r.vai_tro.startsWith('?')) loi = `Vai trò "${r.vai_tro.slice(1)}" không hợp lệ`
    else if (r.vai_tro === 'dd_truong' && !r.ma_don_vi) loi = 'ĐD trưởng bắt buộc có mã đơn vị'
    else if (r.ma_don_vi && !maDonVi.has(r.ma_don_vi)) loi = `Mã đơn vị "${r.ma_don_vi}" không có trong danh mục`
    else if (moi && !r.mat_khau) loi = 'Tài khoản mới phải có mật khẩu'
    else if (r.mat_khau && r.mat_khau.length < 6) loi = 'Mật khẩu phải từ 6 ký tự'
    else if (daGap.has(r.username)) loi = `Tên đăng nhập "${r.username}" bị trùng trong file`
    if (r.username) daGap.add(r.username)
    return { ...r, _dong: i + 2, _loi: loi, _moi: moi }
  })
}

/** Đọc file người dùng chọn (.xlsx / .xls / .csv / .json) -> mảng đã chuẩn hoá. */
export async function docFileNguoiDung(file) {
  let tho
  if (/\.json$/i.test(file.name)) {
    const j = JSON.parse(await file.text())
    const ds = Array.isArray(j) ? j : Array.isArray(j?.nguoi_dung) ? j.nguoi_dung : null
    if (!ds) throw new Error('JSON phải là một mảng, hoặc object có khoá "nguoi_dung"')
    tho = ds
  } else {
    const XLSX = await import('xlsx')
    // CSV phải đọc dạng chuỗi: đọc nhị phân thì SheetJS đoán sai bảng mã, tiêu
    // đề tiếng Việt hỏng dấu và không map được cột.
    const laCsv = /\.csv$/i.test(file.name)
    const wb = laCsv
      ? XLSX.read(await file.text(), { type: 'string' })
      : XLSX.read(await file.arrayBuffer(), { cellDates: false })
    tho = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '' })
  }
  return tho.map(chuanDong)
}
