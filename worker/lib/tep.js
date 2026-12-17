// worker/lib/tep.js — tệp đính kèm trên R2 (thay bucket Storage của Supabase).
//
// HAI kho, chọn theo tiền tố của khoá:
//   env.TEP  bucket (vd 'dieu-duong-van-ban') file văn bản (tiền tố 'vb-'), ảnh đại
//                                            diện ('avatar/') và file bài giảng
//                                            đào tạo liên tục ('bai-giang/')
//   env.ANH  bucket (vd 'dieu-duong-anh')     ảnh minh chứng phiếu giám sát
//                                            ('anh-minh-chung/')
// Ảnh minh chứng ở bucket riêng vì mỗi phiếu giám sát có thể kèm vài ảnh: tách
// ra thì đo được dung lượng và đặt vòng đời (lifecycle) riêng, không đụng kho
// văn bản pháp quy vốn phải giữ vĩnh viễn.
//
// Giới hạn 20 MB và vài kiểu tệp — giống hệt cấu hình bucket 'van-ban' cũ.
//
// PDF được nén gzip trước khi lưu để đỡ tốn dung lượng R2; khoá của bản nén có
// thêm đuôi '.gz' nên lúc đọc biết ngay phải giải nén, khỏi phải hỏi metadata.
// Ảnh thì nén sẵn ở máy người dùng (src/lib/anh.js) nên vào đây không nén nữa.
import { LoiNghiepVu } from './loi.js'

const CO_TOI_DA = 20 * 1024 * 1024

const KIEU_CHO_PHEP = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  // Bài giảng đào tạo liên tục thường là PowerPoint
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
])

/** Ảnh minh chứng của phiếu giám sát — nằm ở bucket riêng env.ANH. */
export const TIEN_TO_ANH = 'anh-minh-chung/'

/** Tiền tố client được phép dùng — chặn ghi đè lung tung trong kho. */
const TIEN_TO = new Set(['', 'vb-', 'avatar/', 'bai-giang/', 'logo/', TIEN_TO_ANH])

/** Bucket chứa một khoá — suy từ tiền tố, khỏi phải ghi thêm ở đâu nữa. */
function kho(env, khoa) {
  // Bản mẫu: ANH không bắt buộc — chưa gắn thì ảnh minh chứng dùng chung kho TEP.
  const bucket = khoa.startsWith(TIEN_TO_ANH) ? env.ANH || env.TEP : env.TEP
  if (!bucket) {
    throw new LoiNghiepVu('Chưa gắn kho tệp R2. Trên Cloudflare vào dự án Pages > Settings > Bindings, thêm R2 bucket với tên biến TEP, rồi triển khai lại.', 500)
  }
  return bucket
}

const DUOI_HOP_LE = /^[a-z0-9]{1,8}$/i

/** Chỉ nén PDF: ảnh JPG/PNG/WebP và Word/Excel (vốn là ZIP) nén lại không lợi. */
const KIEU_NEN = 'application/pdf'

/** Đuôi đánh dấu vật thể đang nằm trên R2 ở dạng gzip. */
const DUOI_NEN = '.gz'

/**
 * Chỉ giữ bản nén khi tiết kiệm được ít nhất 10%. PDF xuất từ Word hay bản scan
 * đã nén sẵn bên trong, gzip gần như không ăn thua — lưu nguyên bản để lúc đọc
 * còn phục vụ được byte-range cho trình xem PDF.
 */
const TI_LE_NEN = 0.9

/** Gzip toàn bộ tệp; trả về null nếu nén không đủ lợi. */
async function nenGzip(tep) {
  const goc = await tep.arrayBuffer()
  const nen = await new Response(
    new Response(goc).body.pipeThrough(new CompressionStream('gzip')),
  ).arrayBuffer()
  return nen.byteLength <= goc.byteLength * TI_LE_NEN ? nen : null
}

/**
 * Lưu một File vào R2, trả `{ url }`. Dùng chung cho tải-lên (multipart) và
 * tải-theo-link. Kiểm kích thước + kiểu, nén gzip PDF, sinh khoá ngẫu nhiên.
 */
async function luuFileR2(env, tep, tienTo) {
  if (!TIEN_TO.has(tienTo)) throw new LoiNghiepVu('Tiền tố tệp không hợp lệ')

  if (tep.size > CO_TOI_DA) {
    throw new LoiNghiepVu(`Tệp vượt quá ${Math.round(CO_TOI_DA / 1024 / 1024)} MB`)
  }
  const kieu = tep.type || 'application/octet-stream'
  if (!KIEU_CHO_PHEP.has(kieu)) {
    throw new LoiNghiepVu('Chỉ nhận ảnh JPG/PNG/WebP, PDF, Word, Excel và PowerPoint')
  }

  const duoi = (tep.name.split('.').pop() || '').toLowerCase()
  let ten =
    `${tienTo}${Date.now()}-${Math.random().toString(36).slice(2, 8)}` +
    (DUOI_HOP_LE.test(duoi) ? `.${duoi}` : '')

  let than = tep.stream()
  // Cỡ thật của tệp: lưu lại để lúc trả về đặt được content-length sau giải nén
  const tuyChon = {
    httpMetadata: { contentType: kieu, cacheControl: 'public, max-age=31536000, immutable' },
  }

  if (kieu === KIEU_NEN) {
    const nen = await nenGzip(tep)
    if (nen) {
      ten += DUOI_NEN
      than = nen
      tuyChon.customMetadata = { co_goc: String(tep.size) }
    }
  }

  await kho(env, ten).put(ten, than, tuyChon)

  return { url: `/api/tep/${ten}` }
}

/** Tải một tệp lên R2, trả về đường dẫn công khai để lưu vào CSDL. */
export async function tai_len(request, env) {
  const form = await request.formData()
  const tep = form.get('file')
  if (!(tep instanceof File)) throw new LoiNghiepVu('Thiếu tệp cần tải lên')

  const tienTo = String(form.get('prefix') ?? '')
  return luuFileR2(env, tep, tienTo)
}

// ── Tải theo LINK ─────────────────────────────────────────────────────
// Suy kiểu từ đuôi URL khi máy chủ nguồn trả content-type chung chung.
const DUOI_KIEU = {
  pdf: 'application/pdf',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
}

/** Chặn SSRF: từ chối localhost / IP nội bộ / loopback / link-local / metadata. */
function hostNoiBo(host) {
  const h = host.toLowerCase().replace(/^\[|\]$/g, '') // bỏ ngoặc IPv6
  if (h === 'localhost' || h.endsWith('.local') || h.endsWith('.internal')) return true
  if (h === '::1' || h.startsWith('fc') || h.startsWith('fd') || h.startsWith('fe80')) return true
  const m = h.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/)
  if (m) {
    const [a, b] = [Number(m[1]), Number(m[2])]
    if (a === 127 || a === 10 || a === 0) return true
    if (a === 192 && b === 168) return true
    if (a === 169 && b === 254) return true // link-local + metadata 169.254.169.254
    if (a === 172 && b >= 16 && b <= 31) return true
  }
  return false
}

/** Tải file từ URL người dùng cung cấp về R2 (chạy phía server, tránh CORS). */
export async function tai_tu_link(request, env) {
  let than = {}
  try {
    than = JSON.parse((await request.text()) || '{}')
  } catch {
    throw new LoiNghiepVu('Dữ liệu gửi lên không hợp lệ')
  }
  const raw = String(than.url ?? '').trim()
  if (!raw) throw new LoiNghiepVu('Thiếu đường dẫn tệp')

  let u
  try {
    u = new URL(raw)
  } catch {
    throw new LoiNghiepVu('Đường dẫn không hợp lệ')
  }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') {
    throw new LoiNghiepVu('Chỉ nhận đường dẫn http/https')
  }
  if (hostNoiBo(u.hostname)) throw new LoiNghiepVu('Không cho phép tải từ địa chỉ nội bộ')

  let res
  try {
    // Nhiều máy chủ (WordPress/LiteSpeed…) chặn fetch không có User-Agent trình
    // duyệt, nên giả lập UA + Accept để tải được tệp công khai.
    res = await fetch(u.toString(), {
      redirect: 'follow',
      headers: {
        'user-agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',
        accept: 'application/pdf,application/octet-stream,image/*,*/*',
      },
    })
  } catch (e) {
    console.error('tai_tu_link fetch lỗi', u.hostname, e?.message || e)
    throw new LoiNghiepVu('Không tải được tệp từ đường dẫn này (máy chủ nguồn không phản hồi)')
  }
  if (!res.ok) {
    console.error('tai_tu_link nguồn trả', res.status, u.toString())
    throw new LoiNghiepVu(`Nguồn trả lỗi ${res.status} khi tải tệp — có thể link cần đăng nhập hoặc đã bị chặn`)
  }

  const coHeader = Number(res.headers.get('content-length') || 0)
  if (coHeader && coHeader > CO_TOI_DA) {
    throw new LoiNghiepVu(`Tệp vượt quá ${Math.round(CO_TOI_DA / 1024 / 1024)} MB`)
  }

  // Tên gốc lấy từ path; kiểu suy từ content-type, không hợp lệ thì từ đuôi tên.
  const tenGoc = decodeURIComponent((u.pathname.split('/').pop() || 'tai-lieu')).trim() || 'tai-lieu'
  const duoi = (tenGoc.split('.').pop() || '').toLowerCase()
  const ctype = (res.headers.get('content-type') || '').split(';')[0].trim().toLowerCase()
  const kieu = KIEU_CHO_PHEP.has(ctype) ? ctype : DUOI_KIEU[duoi]
  if (!kieu) {
    console.error('tai_tu_link kiểu không hợp lệ', ctype, duoi, u.toString())
    throw new LoiNghiepVu(
      `Đường dẫn không phải tệp tải về được (máy chủ trả kiểu "${ctype || 'không rõ'}"). Hãy dùng link trỏ thẳng tới file PDF/Word.`,
    )
  }

  const blob = await res.blob()
  if (blob.size > CO_TOI_DA) {
    throw new LoiNghiepVu(`Tệp vượt quá ${Math.round(CO_TOI_DA / 1024 / 1024)} MB`)
  }
  if (blob.size === 0) throw new LoiNghiepVu('Tệp tải về rỗng')

  const tep = new File([blob], tenGoc, { type: kieu })
  const { url } = await luuFileR2(env, tep, 'vb-')
  return { url, ten_file: tenGoc, kieu, co: blob.size }
}

/** Trả tệp từ R2. Đường dẫn công khai — giống bucket public cũ. */
export async function doc_tep(khoa, env, request) {
  if (!khoa) return new Response('Không tìm thấy tệp', { status: 404 })

  const daNen = khoa.endsWith(DUOI_NEN)
  // Byte-range chỉ có nghĩa với tệp lưu nguyên vẹn; tệp gzip phải lấy trọn khối
  const coRange = !daNen && request.headers.has('range')
  const doiTuong = await kho(env, khoa).get(khoa, {
    onlyIf: request.headers,
    ...(coRange ? { range: request.headers } : {}),
  })
  if (!doiTuong) return new Response('Không tìm thấy tệp', { status: 404 })

  const header = new Headers()
  doiTuong.writeHttpMetadata(header)
  header.set('etag', doiTuong.httpEtag)
  // Tên tệp là ngẫu nhiên nên nội dung không bao giờ đổi -> cache thoải mái
  header.set('cache-control', 'public, max-age=31536000, immutable')

  // Không có body = R2 báo nội dung chưa đổi (If-None-Match khớp)
  if (!('body' in doiTuong) || !doiTuong.body) {
    return new Response(null, { status: 304, headers: header })
  }

  if (daNen) {
    const coGoc = doiTuong.customMetadata?.co_goc
    if (coGoc) header.set('content-length', coGoc)
    header.set('accept-ranges', 'none')
    // Bỏ '.gz' khỏi tên gợi ý để nút "Tải về" lưu ra đúng file .pdf
    const tenGoc = khoa.slice(khoa.lastIndexOf('/') + 1, -DUOI_NEN.length)
    header.set('content-disposition', `inline; filename="${tenGoc}"`)
    return new Response(doiTuong.body.pipeThrough(new DecompressionStream('gzip')), {
      status: 200,
      headers: header,
    })
  }

  return new Response(doiTuong.body, { status: coRange ? 206 : 200, headers: header })
}
