// worker/lib/qlcl.js — đọc dữ liệu từ hệ thống QLCL-v3 (Supabase REST).
//
// QLCL-v3 là ứng dụng cũ chạy trên Supabase (Postgres). Điều dưỡng số
// chạy trên Cloudflare D1. Để "lấy dữ liệu giám sát" sang, Worker gọi thẳng
// Supabase REST (server-to-server, không dính CORS) bằng anon key — key này
// vốn đã nằm trong bundle client của QLCL-v3 nên không phải bí mật; RLS bên
// Supabase vẫn chặn ghi. URL/key có thể ghi đè qua biến môi trường Pages
// (QLCL_URL / QLCL_KEY) — bản mẫu bắt buộc đặt hai biến này mới dùng được.
import { LoiNghiepVu } from './loi.js'

// Bản mẫu: KHÔNG có địa chỉ/khoá mặc định. Muốn dùng "Đồng bộ QLCL" thì đặt biến
// môi trường QLCL_URL và QLCL_KEY ở dự án Pages (Settings > Variables and Secrets).
function cauHinh(env) {
  if (!env.QLCL_URL || !env.QLCL_KEY) {
    throw new LoiNghiepVu('Chưa cấu hình kết nối QLCL (biến môi trường QLCL_URL và QLCL_KEY của dự án Pages).', 400)
  }
  return {
    url: env.QLCL_URL.replace(/\/+$/, ''),
    key: env.QLCL_KEY,
  }
}

/**
 * Đọc toàn bộ một bảng QLCL qua REST, tự phân trang (Supabase trả tối đa 1000
 * dòng/lượt). `truyVan` là chuỗi query PostgREST, ví dụ 'select=*&order=id'.
 */
export async function docBangQlcl(env, bang, truyVan = 'select=*') {
  const { url, key } = cauHinh(env)
  const KICH = 1000
  const ket = []
  for (let tu = 0; ; tu += KICH) {
    const den = tu + KICH - 1
    let res
    try {
      res = await fetch(`${url}/rest/v1/${bang}?${truyVan}`, {
        headers: {
          apikey: key,
          Authorization: `Bearer ${key}`,
          Range: `${tu}-${den}`,
          'Range-Unit': 'items',
        },
      })
    } catch {
      throw new Error('Không kết nối được máy chủ QLCL-v3. Kiểm tra đường truyền.')
    }
    if (!res.ok) {
      const than = await res.text().catch(() => '')
      throw new Error(`QLCL-v3 trả lỗi ${res.status} khi đọc "${bang}": ${than.slice(0, 200)}`)
    }
    const lo = await res.json()
    if (!Array.isArray(lo) || lo.length === 0) break
    ket.push(...lo)
    if (lo.length < KICH) break
  }
  return ket
}
