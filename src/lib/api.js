// src/lib/api.js — client gọi API của Worker (Cloudflare).
//
// Trước đây frontend nói chuyện thẳng với Supabase bằng anon key nằm trong
// bundle. Nay mọi thứ đi qua Worker cùng origin: không còn khoá nào lộ ra, và
// danh tính do THẺ PHIÊN quyết định chứ không phải `p_actor_id` client tự khai.
//
// Chữ ký `rpc(ten, tham)` giữ nguyên như bản Supabase nên các module nghiệp vụ
// không phải sửa gì.

const KEY_PHIEN = 'ctdd_user'

/** Thẻ phiên đang lưu, hoặc null. Đọc lại mỗi lần gọi để không giữ thẻ cũ. */
function the() {
  try {
    return JSON.parse(localStorage.getItem(KEY_PHIEN) || 'null')?.token ?? null
  } catch {
    return null
  }
}

class LoiPhien extends Error {}

async function goi(duongDan, tuyChon = {}) {
  const t = the()
  let res
  try {
    res = await fetch(duongDan, {
      ...tuyChon,
      headers: {
        ...(tuyChon.headers || {}),
        ...(t ? { Authorization: `Bearer ${t}` } : {}),
      },
    })
  } catch {
    throw new Error('Không kết nối được máy chủ. Kiểm tra lại đường truyền.')
  }

  const kieu = res.headers.get('content-type') || ''
  const than = kieu.includes('application/json') ? await res.json() : await res.text()

  if (!res.ok) {
    const thongBao = (than && than.error) || (typeof than === 'string' && than) || 'Lỗi không xác định'
    if (res.status === 401) throw new LoiPhien(thongBao)
    throw new Error(thongBao)
  }
  return than
}

/**
 * Gọi RPC và trả thẳng dữ liệu, ném Error tiếng Việt nếu lỗi.
 * Mọi truy vấn nghiệp vụ đi qua đây để thông báo lỗi nhất quán.
 */
export async function rpc(ten, tham = {}) {
  try {
    return await goi(`/api/rpc/${ten}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(tham),
    })
  } catch (e) {
    // Thẻ hết hạn / bị thu hồi: xoá phiên rồi bắt đăng nhập lại
    if (e instanceof LoiPhien && ten !== 'dang_nhap') {
      localStorage.removeItem(KEY_PHIEN)
      window.location.reload()
    }
    throw e
  }
}

/** Đọc bảng danh mục dùng chung (đơn vị, cơ quan, quy trình, chỉ số, cài đặt). */
export function selectDanhMuc(bang, { activeOnly = false } = {}) {
  return goi(`/api/danh-muc/${bang}${activeOnly ? '?active=1' : ''}`)
}

/** Bảng kiểm của một quy trình, đã sắp theo thu_tu. */
export function layBangKiem(quyTrinhId) {
  return goi(`/api/bang-kiem/${quyTrinhId}`)
}

/** Tải tệp lên R2 qua Worker, trả về đường dẫn để lưu vào CSDL. */
export async function taiTepLen(tep, tienTo = '') {
  const form = new FormData()
  form.append('file', tep)
  form.append('prefix', tienTo)
  const kq = await goi('/api/tep', { method: 'POST', body: form })
  return kq.url
}

/**
 * Tải tệp từ một ĐƯỜNG DẪN (URL) về kho R2 — Worker fetch phía server để tránh
 * CORS. Trả `{ url, ten_file, kieu, co }`.
 */
export async function taiTuLink(url) {
  return goi('/api/tep-tu-link', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ url }),
  })
}
