// src/modules/van-ban/vanBanIO.js
// Logic thuần (không React) cho tính năng NHẬP VĂN BẢN HÀNG LOẠT:
//   trichText  — đọc nội dung PDF (pdfjs) / DOCX (mammoth)
//   doanTuNoiDung / doanTuTenFile — suy đoán trường theo cấu trúc văn bản hành chính VN
//   gopDuThao  — hợp nhất nội dung + tên file thành một bản nháp để xem trước
// Không có AI: chỉ regex + so khớp danh mục cơ quan. Trích được tới đâu điền tới đó,
// người dùng sửa lại ở bảng xem trước trước khi lưu.
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { boDau } from '../../lib/format'

/** Khung một bản nháp văn bản (khớp các trường form FormVanBan). */
export const RONG_VB = {
  so_ky_hieu: '', trich_yeu: '', loai_van_ban: '', co_quan_ban_hanh_id: '',
  ngay_ban_hanh: '', ngay_hieu_luc: '', ngay_het_hieu_luc: '', linh_vuc: '', file_url: '',
}

// ── Trích text từ file ────────────────────────────────────────────────
// pdfjs nạp động để không kéo thư viện nặng vào bundle chính; worker lấy URL
// qua Vite (?url) nên chạy đúng cả khi build production.
async function textTuPdf(file) {
  const pdfjs = await import('pdfjs-dist')
  pdfjs.GlobalWorkerOptions.workerSrc = pdfWorkerUrl
  const doc = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise
  try {
    const soTrang = Math.min(doc.numPages, 2) // số hiệu / cơ quan / ngày / trích yếu đều ở trang đầu
    let text = ''
    for (let i = 1; i <= soTrang; i += 1) {
      const trang = await doc.getPage(i)
      const nd = await trang.getTextContent()
      text += `${nd.items.map((it) => it.str).join(' ')}\n`
    }
    return text
  } finally {
    doc.destroy?.()
  }
}

async function textTuDocx(file) {
  const mammoth = await import('mammoth')
  const { value } = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() })
  return value || ''
}

/** Đọc nội dung file; kiểu không hỗ trợ (ảnh/scan/.doc/.xls) hoặc lỗi → ''. */
export async function trichText(file) {
  try {
    const ten = (file.name || '').toLowerCase()
    const kieu = file.type || ''
    if (kieu === 'application/pdf' || ten.endsWith('.pdf')) return await textTuPdf(file)
    if (kieu.includes('wordprocessingml') || ten.endsWith('.docx')) return await textTuDocx(file)
    return ''
  } catch {
    return '' // rơi về suy đoán từ tên file
  }
}

// ── Suy đoán từ nội dung ──────────────────────────────────────────────
// Mã ký hiệu (phần trước dấu '-' sau số hiệu) → loại văn bản.
const MA_LOAI = [
  [/^N[ĐD]/i, 'nghi_dinh'],
  [/^TT/i, 'thong_tu'],
  [/^Q[ĐD]/i, 'quyet_dinh'],
  [/^H[DĐ]/i, 'huong_dan'],
  [/^KH/i, 'ke_hoach'],
  [/^QT/i, 'quy_trinh'],
  [/^CV/i, 'cong_van'],
  [/^L/i, 'luat'],
]

// Tiêu đề in hoa trên thân văn bản → loại (khi không đọc được số hiệu).
const TIEUDE_LOAI = [
  ['nghi dinh', 'nghi_dinh'],
  ['thong tu', 'thong_tu'],
  ['quyet dinh', 'quyet_dinh'],
  ['huong dan', 'huong_dan'],
  ['ke hoach', 'ke_hoach'],
  ['quy trinh', 'quy_trinh'],
  ['cong van', 'cong_van'],
  ['luat', 'luat'],
]

// Viết tắt cơ quan ở hậu tố ký hiệu → từ khoá tìm trong danh mục cơ quan.
const VIET_TAT = [
  ['byt', 'y te'],
  ['bqp', 'quoc phong'],
  ['ttg', 'thu tuong'],
  ['cp', 'chinh phu'],
  ['qh', 'quoc hoi'],
  ['bgdt', 'giao duc'],
  ['bnv', 'noi vu'],
]

const gonTrang = (s) => String(s || '').replace(/\s+/g, ' ').trim()

function loaiTuMa(kyHieu) {
  const sau = (kyHieu.split('/')[1] || '').split('-')[0].trim()
  for (const [re, loai] of MA_LOAI) if (re.test(sau)) return loai
  return ''
}

function loaiTuTieuDe(textKhongDau) {
  for (const [tu, loai] of TIEUDE_LOAI) if (textKhongDau.includes(tu)) return loai
  return ''
}

/** Khớp cơ quan ban hành: ưu tiên tên danh mục xuất hiện trong văn bản, sau đó viết tắt. */
function coQuanTu(textKhongDau, kyHieu, coQuan = []) {
  // 1) Tên đầy đủ trong danh mục xuất hiện ở text — chọn tên khớp DÀI nhất (cụ thể nhất).
  let chon = null
  for (const c of coQuan) {
    const ten = boDau(c.ten || '').toLowerCase()
    if (ten.length >= 4 && textKhongDau.includes(ten)) {
      if (!chon || ten.length > boDau(chon.ten).toLowerCase().length) chon = c
    }
  }
  if (chon) return String(chon.id)

  // 2) Viết tắt ở hậu tố ký hiệu (…-BYT) → tìm cơ quan có tên chứa từ khoá.
  const tat = (kyHieu.split('-').pop() || '').toLowerCase().trim()
  const tuKhoa = VIET_TAT.find(([t]) => t === tat)?.[1]
  if (tuKhoa) {
    const c = coQuan.find((x) => boDau(x.ten || '').toLowerCase().includes(tuKhoa))
    if (c) return String(c.id)
  }
  return ''
}

export function doanTuNoiDung(text, coQuan = []) {
  const kq = { so_ky_hieu: '', loai_van_ban: '', ngay_ban_hanh: '', co_quan_ban_hanh_id: '', trich_yeu: '' }
  if (!text) return kq
  const phang = gonTrang(text)
  const khongDau = boDau(phang).toLowerCase()

  // Số / ký hiệu: "Số: 1234/QĐ-BYT" (lấy lần đầu — nằm ở đầu văn bản).
  const mSo = phang.match(/S[ốôo]\s*:?\s*([0-9]{1,6}\s*\/\s*[0-9A-Za-zĐđ.\-\/]{2,})/)
  if (mSo) kq.so_ky_hieu = mSo[1].replace(/\s*\/\s*/g, '/').replace(/\s*-\s*/g, '-').trim()

  // Loại: từ ký hiệu, không có thì từ tiêu đề in hoa.
  kq.loai_van_ban = (kq.so_ky_hieu && loaiTuMa(kq.so_ky_hieu)) || loaiTuTieuDe(khongDau)

  // Ngày ban hành: "ngày 05 tháng 6 năm 2023".
  const mNgay = phang.match(/ng[àa]y\s+(\d{1,2})\s+th[áa]ng\s+(\d{1,2})\s+n[ăa]m\s+(\d{4})/i)
  if (mNgay) {
    const [, d, m, y] = mNgay
    kq.ngay_ban_hanh = `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`
  }

  kq.co_quan_ban_hanh_id = coQuanTu(khongDau, kq.so_ky_hieu, coQuan)

  // Trích yếu: sau "V/v" (công văn) hoặc "Về việc …".
  const mVv = phang.match(/V\/v[:.\s]+(.{3,200}?)(?:\.\s|\n|$)/i) ||
    phang.match(/V[ềe]\s+vi[ệe]c[:.\s]+(.{3,200}?)(?:\.\s|\n|$)/i)
  if (mVv) kq.trich_yeu = gonTrang(mVv[1])

  return kq
}

// ── Suy đoán từ tên file (fallback) ───────────────────────────────────
export function doanTuTenFile(name = '') {
  const goc = name.replace(/\.[a-z0-9]+$/i, '') // bỏ đuôi
  const kq = { so_ky_hieu: '', loai_van_ban: '', ngay_ban_hanh: '', trich_yeu: '' }

  const mSo = goc.match(/(\d{1,6})\s*[\/\-]\s*([A-Za-zĐđ]{1,4})(?:\s*-\s*([A-Za-zĐđ0-9]{2,}))?/)
  if (mSo) {
    kq.so_ky_hieu = `${mSo[1]}/${mSo[2]}${mSo[3] ? `-${mSo[3]}` : ''}`.toUpperCase()
    kq.loai_van_ban = loaiTuMa(kq.so_ky_hieu)
  }

  const con = goc
    .replace(mSo?.[0] || '', ' ')
    .replace(/\b(19|20)\d{2}\b/g, ' ')
    .replace(/[_\-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  if (con.length >= 3) kq.trich_yeu = con
  return kq
}

/** Hợp nhất nội dung + tên file thành một bản nháp để xem trước / lưu. */
export function gopDuThao(file, text, coQuan = []) {
  const nd = doanTuNoiDung(text, coQuan)
  const tf = doanTuTenFile(file.name)
  const trich = nd.trich_yeu || tf.trich_yeu || ''
  return {
    ...RONG_VB,
    so_ky_hieu: nd.so_ky_hieu || tf.so_ky_hieu || '',
    trich_yeu: trich,
    loai_van_ban: nd.loai_van_ban || tf.loai_van_ban || '',
    co_quan_ban_hanh_id: nd.co_quan_ban_hanh_id || '',
    ngay_ban_hanh: nd.ngay_ban_hanh || '',
    _file: file,
    _ten_file: file.name,
    _co_noi_dung: Boolean(text),
    _loi: trich ? null : 'Thiếu trích yếu',
  }
}
