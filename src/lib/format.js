// src/lib/format.js — định dạng hiển thị vi-VN.
// Điểm bảng kiểm dùng dấu phẩy thập phân (0,5 / 1,5 / 2,5) theo bản gốc bệnh viện.

const nfDiem = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 })

/** 0.5 -> "0,5" ; 10 -> "10" */
export const diem = (n) => (n === null || n === undefined || n === '' ? '' : nfDiem.format(Number(n)))

/** 87.5 -> "87,5%" */
export const phanTram = (n) =>
  n === null || n === undefined || n === '' ? '—' : `${nfDiem.format(Number(n))}%`

export const so = (n) =>
  n === null || n === undefined || n === '' ? '—' : new Intl.NumberFormat('vi-VN').format(Number(n))

/** '2026-08-19' -> '19/08/2026' */
export const ngay = (d) => {
  if (!d) return '—'
  const dt = new Date(d)
  if (Number.isNaN(dt.getTime())) return '—'
  return dt.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

/** '2026-08-19T07:30:00Z' -> '19/08/2026 14:30' */
export const ngayGio = (d) => {
  if (!d) return '—'
  const dt = new Date(d)
  if (Number.isNaN(dt.getTime())) return '—'
  return dt.toLocaleString('vi-VN', {
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
  })
}

/** 'YYYY-MM-DD' -> 'MM/YYYY' (mốc chỉ quan tâm tháng/năm). */
export const thangNam = (d) => {
  if (!d) return ''
  const [y, m] = String(d).slice(0, 7).split('-')
  return y && m ? `${m}/${y}` : ''
}

/** 'YYYY-MM-DD' (hoặc ISO đầy đủ) -> 'dd/mm/yyyy' để nhập tay / hiển thị. */
export const isoSangVn = (iso) => {
  if (!iso) return ''
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso))
  return m ? `${m[3]}/${m[2]}/${m[1]}` : ''
}

/** 'dd/mm/yyyy' (đủ 8 chữ số, ngày hợp lệ) -> 'YYYY-MM-DD'; thiếu/sai -> null. */
export const vnSangIso = (s) => {
  const d = String(s ?? '').replace(/\D/g, '')
  if (d.length !== 8) return null
  const dd = +d.slice(0, 2)
  const mm = +d.slice(2, 4)
  const yy = +d.slice(4, 8)
  if (yy < 1000 || mm < 1 || mm > 12 || dd < 1 || dd > 31) return null
  const dt = new Date(yy, mm - 1, dd)
  // Loại ngày không có thật (31/02, 30/02…)
  if (dt.getFullYear() !== yy || dt.getMonth() + 1 !== mm || dt.getDate() !== dd) return null
  return `${yy}-${String(mm).padStart(2, '0')}-${String(dd).padStart(2, '0')}`
}

/** Date -> 'YYYY-MM-DD' cho input[type=date] */
export const isoNgay = (d) => {
  const dt = d ? new Date(d) : new Date()
  const off = dt.getTimezoneOffset()
  return new Date(dt.getTime() - off * 60000).toISOString().slice(0, 10)
}

/** Date -> 'YYYY-MM-DDTHH:mm' cho input[type=datetime-local] */
export const isoNgayGio = (d) => {
  const dt = d ? new Date(d) : new Date()
  const off = dt.getTimezoneOffset()
  return new Date(dt.getTime() - off * 60000).toISOString().slice(0, 16)
}

/** Bỏ dấu để tìm kiếm không phân biệt dấu. */
export const boDau = (s = '') =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase()

import { ngayLeVNDangTap } from '../../chung/ngay-le-vn.js'

/** Thứ trong tuần của 'YYYY-MM-DD' theo ISO: 1 = Thứ 2 … 6 = Thứ 7, 7 = Chủ nhật. */
export const thuTrongTuan = (d) => ((new Date(`${d}T00:00:00Z`).getUTCDay() + 6) % 7) + 1

/**
 * Ngày này có nằm trong quy định phải nộp báo cáo ngày không?
 * Cùng quy tắc với server (worker/lib/tien-ich.js) — ở đây chỉ để nhắc trước
 * khi nhập, server không dựa vào kết quả này.
 */
export function laNgayBaoCao(d, chuoiThu, chuoiLe, leTuDong = true) {
  if (!d) return true
  const tach = (x) => String(x ?? '').split(',').map((v) => v.trim()).filter(Boolean)
  const thu = tach(chuoiThu).map(Number).filter((n) => n >= 1 && n <= 7)
  if (thu.length && !thu.includes(thuTrongTuan(d))) return false
  if (tach(chuoiLe).includes(d)) return false
  if (leTuDong && ngayLeVNDangTap(Number(d.slice(0, 4))).has(d)) return false
  return true
}

export const kyHienTai = () => {
  const d = new Date()
  return { thang: d.getMonth() + 1, nam: d.getFullYear() }
}

/** Kỳ tháng chứa ngày hôm nay: sau ngày 25 thì đã sang kỳ tháng sau. */
export const kyChuaHomNay = () => {
  const d = new Date()
  const t = d.getDate() > 25 ? new Date(d.getFullYear(), d.getMonth() + 1, 1) : d
  return { thang: t.getMonth() + 1, nam: t.getFullYear() }
}

/** Kỳ báo cáo tháng M: 26/(M−1) → 25/M, dạng YYYY-MM-DD. */
export const khoangKyBaoCao = ({ thang, nam }) => ({
  tu: isoNgay(new Date(nam, thang - 2, 26)),
  den: isoNgay(new Date(nam, thang - 1, 25)),
})

export const DANH_SACH_THANG = Array.from({ length: 12 }, (_, i) => ({ v: i + 1, t: `Tháng ${i + 1}` }))

export const DANH_SACH_NAM = (() => {
  const y = new Date().getFullYear()
  return Array.from({ length: 6 }, (_, i) => y + 1 - i)
})()
