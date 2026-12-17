// worker/lib/auth.js — thay hàm `ctdd_auth` (security definer) của Postgres.
//
// Mô hình phân quyền giữ nguyên như bản Supabase:
//   admin      toàn quyền
//   phong_dd   toàn viện, trừ vài thao tác chỉ dành cho admin
//   dd_truong  khoá cứng vào đơn vị của mình
//   lanh_dao   chỉ xem
// Khác biệt duy nhất: danh tính lấy từ thẻ phiên (worker/lib/phien.js) chứ
// không phải từ tham số client gửi lên.

import { dongDau } from './db.js'
import { LoiNghiepVu } from './loi.js'
import { docThe } from './phien.js'

/**
 * Xác định người đang gọi. Trả `{ id, vai_tro, don_vi_id }`, hoặc null nếu
 * chưa đăng nhập / thẻ hỏng — dùng cho các đường dẫn công khai.
 */
export async function nguoiGoi(env, request) {
  const header = request.headers.get('Authorization') || ''
  const the = header.startsWith('Bearer ') ? header.slice(7) : ''
  const id = await docThe(env, the)
  if (!id) return null

  const u = await dongDau(
    env,
    'select id, ho_ten, vai_tro, don_vi_id, active from nguoi_dung where id = ?',
    id,
  )
  if (!u || !u.active) return null
  // ho_ten đi kèm để nhật ký chụp lại được tên người thao tác mà không phải
  // truy vấn thêm lần nữa ở mỗi lần ghi.
  return { id: u.id, ho_ten: u.ho_ten, vai_tro: u.vai_tro, don_vi_id: u.don_vi_id }
}

/** Bắt buộc phải đăng nhập; kèm kiểm vai trò nếu truyền `vaiTro`. */
export function batBuocDangNhap(actor, vaiTro = null) {
  if (!actor) {
    throw new LoiNghiepVu('Phiên đăng nhập không hợp lệ hoặc tài khoản đã bị khoá', 401)
  }
  return doiVaiTro(actor, vaiTro)
}

/** Kiểm vai trò của người đã đăng nhập (thay tham số `p_roles` của ctdd_auth). */
export function doiVaiTro(actor, vaiTro = null) {
  if (vaiTro && !vaiTro.includes(actor.vai_tro)) {
    throw new LoiNghiepVu(`Tài khoản ${actor.vai_tro} không có quyền thực hiện thao tác này`, 403)
  }
  return actor
}

/** ĐD trưởng bị khoá vào đơn vị của mình; vai trò khác dùng bộ lọc client gửi. */
export const donViLoc = (actor, donViId) =>
  actor.vai_tro === 'dd_truong' ? actor.don_vi_id : (donViId ?? null)

export const laDDTruong = (actor) => actor.vai_tro === 'dd_truong'

export const laAdmin = (actor) => actor.vai_tro === 'admin'

/**
 * Chỉ NGƯỜI TẠO bản ghi hoặc admin mới được sửa/xoá báo cáo, phiếu giám sát.
 * `chuId` là id người tạo (nguoi_giam_sat_id / nguoi_bao_cao_id / nguoi_tao_id).
 * Bản ghi cũ chưa ghi người tạo (null) chỉ admin đụng được — vẫn xoá & tạo lại được.
 */
export function batBuocChuSoHuu(actor, chuId, viec = 'sửa bản ghi này') {
  if (laAdmin(actor)) return
  if (chuId != null && chuId === actor.id) return
  throw new LoiNghiepVu(`Chỉ người tạo hoặc quản trị mới ${viec} được`, 403)
}
