// src/modules/nhan-su/nhanSuIO.js
// Đọc file Excel/CSV hồ sơ nhân sự. Tách khỏi giao diện để test được độc lập.
// Nhận cả mã (DH, DD, quan, chinh_thuc…) lẫn nhãn tiếng Việt, vì file người dùng
// gửi lên thường chính là file vừa xuất ra từ nút "Xuất Excel".
import { boDau } from '../../lib/format'
import {
  TRINH_DO, CHUC_DANH, CHUC_DANH_CU, TRANG_THAI_NHAN_SU, DOI_TUONG_NHAN_SU, LOAI_NHAN_SU,
} from '../../lib/constants'

// Nhãn cột trong file (đã bỏ dấu) -> tên cột trong DB
export const MAP_COT = {
  'ho va ten': 'ho_ten',
  'ho ten': 'ho_ten',
  ho_ten: 'ho_ten',
  'ma don vi': 'ma_don_vi',
  ma_don_vi: 'ma_don_vi',
  'don vi': 'ma_don_vi',
  khoa: 'ma_don_vi',
  'gioi tinh': 'gioi_tinh',
  gioi_tinh: 'gioi_tinh',
  'ngay sinh': 'ngay_sinh',
  ngay_sinh: 'ngay_sinh',
  'trinh do': 'trinh_do',
  trinh_do: 'trinh_do',
  'chuc danh': 'chuc_danh',
  chuc_danh: 'chuc_danh',
  'so cchn': 'so_cchn',
  so_cchn: 'so_cchn',
  'ngay cap cchn': 'ngay_cap_cchn',
  'pham vi hanh nghe': 'pham_vi_hanh_nghe',
  'han cchn': 'han_cchn',
  'so dien thoai': 'so_dien_thoai',
  'dien thoai': 'so_dien_thoai',
  sdt: 'so_dien_thoai',
  'bat dau cong tac': 'bat_dau_cong_tac',
  'doi tuong': 'doi_tuong',
  loai: 'loai',
  'ngay bat dau hoc viec': 'hoc_viec_tu',
  'hoc viec tu': 'hoc_viec_tu',
  'ngay ket thuc hoc viec': 'hoc_viec_den',
  'hoc viec den': 'hoc_viec_den',
  'ngay bat dau thu viec': 'thu_viec_tu',
  'thu viec tu': 'thu_viec_tu',
  'ngay ket thuc thu viec': 'thu_viec_den',
  'thu viec den': 'thu_viec_den',
  'ngay ky hop dong': 'hd_ky_ngay',
  'ngay het hop dong': 'hd_het_ngay',
  'trang thai': 'trang_thai',
  'ghi chu': 'ghi_chu',
}

/** Dựng bảng tra "nhãn hoặc mã (đã bỏ dấu) -> mã" từ một từ điển nhãn. */
const traTu = (tudien, them = {}) => ({
  ...Object.fromEntries(Object.keys(tudien).map((k) => [boDau(k), k])),
  ...Object.fromEntries(Object.entries(tudien).map(([k, v]) => [boDau(v), k])),
  ...them,
})

const TRA_TRINH_DO = traTu(TRINH_DO, { 'trung cap': 'TC', 'cao dang': 'CD', 'dai hoc': 'DH', 'sau dai hoc': 'SDH' })
// Gộp cả mã cũ để file xuất trước đây nhập lại vẫn nhận ra.
const TRA_CHUC_DANH = traTu({ ...CHUC_DANH, ...CHUC_DANH_CU }, {
  'dieu duong': 'DD', 'dd truong': 'DDT', 'ktv truong': 'KTVT', 'hs truong': 'HST',
  'bac si': 'BS', bs: 'BS',
})
const TRA_DOI_TUONG = traTu(DOI_TUONG_NHAN_SU, {
  'lao dong hop dong': 'ldhd', 'hop dong': 'ldhd', hd: 'ldhd', 'quan nhan': 'quan',
})
const TRA_LOAI = traTu(LOAI_NHAN_SU, { 'chinh thuc': 'chinh_thuc', 'hoc viec': 'hoc_viec', 'thu viec': 'thu_viec' })
const TRA_TRANG_THAI = traTu(TRANG_THAI_NHAN_SU, {
  'dang lam viec': 'dang_lam', 'dang lam': 'dang_lam', 'da nghi': 'nghi', nghi: 'nghi',
})

/**
 * Giá trị ô -> mã. Không nhận ra thì trả '?<giá trị gốc>' để bước kiểm tra bắt lỗi.
 */
function chuanMa(v, tra) {
  const s = String(v ?? '').trim()
  if (!s) return ''
  return tra[boDau(s)] ?? `?${s}`
}

/** Excel serial date, Date, hoặc chuỗi -> 'YYYY-MM-DD'. Trả '' nếu không đọc được. */
export function chuanNgay(v, XLSX) {
  if (v === null || v === undefined || v === '') return ''
  if (v instanceof Date && !isNaN(v)) {
    return `${v.getFullYear()}-${String(v.getMonth() + 1).padStart(2, '0')}-${String(v.getDate()).padStart(2, '0')}`
  }
  if (typeof v === 'number') {
    // Bản ESM của SheetJS để SSF trong `default`, không phải trên namespace.
    const SSF = XLSX?.SSF ?? XLSX?.default?.SSF
    const d = SSF?.parse_date_code(v)
    if (!d || !d.y) return ''
    return `${d.y}-${String(d.m).padStart(2, '0')}-${String(d.d).padStart(2, '0')}`
  }
  const s = String(v).trim()
  const dmy = s.match(/^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4})$/)
  if (dmy) return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`
  const ymd = s.match(/^(\d{4})[/\-.](\d{1,2})[/\-.](\d{1,2})/)
  if (ymd) return `${ymd[1]}-${ymd[2].padStart(2, '0')}-${ymd[3].padStart(2, '0')}`
  return ''
}

/** 'MM/YYYY', 'YYYY-MM' hoặc một ngày đầy đủ -> 'YYYY-MM-01'. */
export function chuanThangNam(v, XLSX) {
  if (v === null || v === undefined || v === '') return ''
  const s = String(v).trim()
  const my = s.match(/^(\d{1,2})[/\-.](\d{4})$/)
  if (my) return `${my[2]}-${my[1].padStart(2, '0')}-01`
  const ym = s.match(/^(\d{4})[-/.](\d{1,2})$/)
  if (ym) return `${ym[1]}-${ym[2].padStart(2, '0')}-01`
  const d = chuanNgay(v, XLSX)
  return d ? `${d.slice(0, 7)}-01` : ''
}

/** Một dòng thô -> bản ghi nhân sự đã chuẩn hoá. */
export function chuanDong(raw, XLSX) {
  const o = {}
  for (const [k, v] of Object.entries(raw)) {
    const cot = MAP_COT[boDau(String(k).trim())]
    if (cot && (o[cot] === undefined || o[cot] === '')) o[cot] = v
  }
  const chu = (v) => String(v ?? '').normalize('NFC').trim()

  return {
    ho_ten: chu(o.ho_ten),
    ma_don_vi: chu(o.ma_don_vi).toUpperCase(),
    gioi_tinh: chu(o.gioi_tinh),
    ngay_sinh: chuanNgay(o.ngay_sinh, XLSX),
    trinh_do: chuanMa(o.trinh_do, TRA_TRINH_DO),
    chuc_danh: chuanMa(o.chuc_danh, TRA_CHUC_DANH),
    so_cchn: chu(o.so_cchn),
    ngay_cap_cchn: chuanNgay(o.ngay_cap_cchn, XLSX),
    pham_vi_hanh_nghe: chu(o.pham_vi_hanh_nghe),
    han_cchn: chuanNgay(o.han_cchn, XLSX),
    so_dien_thoai: chu(o.so_dien_thoai).replace(/[^\d+]/g, ''),
    bat_dau_cong_tac: chuanThangNam(o.bat_dau_cong_tac, XLSX),
    doi_tuong: chuanMa(o.doi_tuong, TRA_DOI_TUONG),
    loai: chuanMa(o.loai, TRA_LOAI),
    hoc_viec_tu: chuanNgay(o.hoc_viec_tu, XLSX),
    hoc_viec_den: chuanNgay(o.hoc_viec_den, XLSX),
    thu_viec_tu: chuanNgay(o.thu_viec_tu, XLSX),
    thu_viec_den: chuanNgay(o.thu_viec_den, XLSX),
    hd_ky_ngay: chuanNgay(o.hd_ky_ngay, XLSX),
    hd_het_ngay: chuanNgay(o.hd_het_ngay, XLSX),
    trang_thai: chuanMa(o.trang_thai, TRA_TRANG_THAI) || 'dang_lam',
    ghi_chu: chu(o.ghi_chu),
  }
}

const NHAN_TRUONG = {
  trinh_do: 'Trình độ',
  chuc_danh: 'Chức danh',
  doi_tuong: 'Đối tượng',
  loai: 'Loại',
  trang_thai: 'Trạng thái',
}

/**
 * Gắn số dòng và lỗi.
 * @param maHopLe Set mã đơn vị hợp lệ (viết hoa). Bỏ qua khi khoaDonVi = true.
 */
export function kiemTraDanhSach(rows, maHopLe = new Set(), khoaDonVi = false) {
  return rows.map((r, i) => {
    const dong = i + 2 // +2: dòng 1 là tiêu đề
    let loi = ''
    if (!r.ho_ten) loi = 'Thiếu họ và tên'
    else if (!khoaDonVi && !maHopLe.has(r.ma_don_vi))
      loi = `Mã đơn vị "${r.ma_don_vi || '(trống)'}" không có trong danh mục`
    else {
      const xau = Object.keys(NHAN_TRUONG).find((k) => String(r[k]).startsWith('?'))
      if (xau) loi = `${NHAN_TRUONG[xau]} "${r[xau].slice(1)}" không hợp lệ`
    }
    return { ...r, _dong: dong, _loi: loi }
  })
}

/** Bỏ các trường phụ và các mốc không hợp với Loại/Đối tượng trước khi gửi lên RPC. */
export function locTruocKhiGui(r) {
  const { _dong, _loi, ...d } = r
  if (d.loai !== 'hoc_viec') { d.hoc_viec_tu = ''; d.hoc_viec_den = '' }
  if (d.loai !== 'thu_viec') { d.thu_viec_tu = ''; d.thu_viec_den = '' }
  if (!(d.loai === 'chinh_thuc' && d.doi_tuong === 'ldhd')) { d.hd_ky_ngay = ''; d.hd_het_ngay = '' }
  return d
}
