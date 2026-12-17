// worker/rpc/dtlt-nckh.js — báo cáo Đào tạo liên tục và Nghiên cứu khoa học.
// ĐD trưởng chỉ thấy và chỉ ghi được đơn vị của mình; lanh_dao chỉ xem.
import { tatCa, dongDau, chay } from '../lib/db.js'
import { LoiNghiepVu } from '../lib/loi.js'
import { doiVaiTro, laDDTruong, batBuocChuSoHuu } from '../lib/auth.js'
import { batBuocBaoCao } from './danh-muc.js'
import {
  chuoi, n0, nguyenDuong, idHoacNull, homNay, bayGio, dauThang, dauThangSau, sapXep,
} from '../lib/tien-ich.js'

const TRANG_THAI_NCKH = ['dang_ky', 'dang_thuc_hien', 'nghiem_thu', 'tam_dung']
const CAP_NCKH = ['co_so', 'hoc_vien', 'bo', 'nha_nuoc']

/** Đơn vị được ghi vào: ĐD trưởng luôn ghi vào khoa của mình. */
export function donViGhi(actor, d) {
  const dv = laDDTruong(actor) ? actor.don_vi_id : idHoacNull(d.don_vi_id)
  if (dv === null) throw new LoiNghiepVu('Thiếu đơn vị/khoa')
  return dv
}

/** Chỉ người tạo bản ghi hoặc admin mới sửa/xoá được. */
export async function kiemQuyenSua(env, actor, bang, id, viec) {
  const cu = await dongDau(env, `select nguoi_bao_cao_id from ${bang} where id = ?`, id)
  if (!cu) throw new LoiNghiepVu('Không tìm thấy báo cáo', 404)
  batBuocChuSoHuu(actor, cu.nguoi_bao_cao_id, `${viec} báo cáo này`)
}

/* ─────────────── ĐÀO TẠO LIÊN TỤC ─────────────── */

export async function ds_bao_cao_dtlt(p, { env, actor }) {
  const dieu = []
  const tham = []
  if (laDDTruong(actor)) {
    dieu.push('b.don_vi_id = ?')
    tham.push(actor.don_vi_id)
  }
  const thang = Number(p.p_thang)
  const nam = Number(p.p_nam)
  if (Number.isInteger(thang) && Number.isInteger(nam)) {
    dieu.push('b.ngay_bao_cao >= ? and b.ngay_bao_cao < ?')
    tham.push(dauThang(nam, thang), dauThangSau(nam, thang))
  }

  const rows = await tatCa(
    env,
    `select b.id, b.ngay_bao_cao, u.ho_ten as nguoi_bao_cao, b.nguoi_bao_cao_id,
            b.don_vi_id, d.ma as ma_don_vi, (d.ma || ' - ' || d.ten) as ten_don_vi,
            b.noi_dung, b.hinh_thuc, b.so_nguoi, b.gio_tin_chi,
            b.nguoi_huong_dan, b.anh_minh_chung, b.file_bai_giang, b.ten_file_bai_giang
       from bao_cao_dtlt b
       join don_vi d on d.id = b.don_vi_id
       left join nguoi_dung u on u.id = b.nguoi_bao_cao_id
     ${dieu.length ? `where ${dieu.join(' and ')}` : ''}`,
    ...tham,
  )
  for (const r of rows) r.anh_minh_chung = docDsAnh(r.anh_minh_chung)
  return sapXep(rows, { lay: (r) => r.ngay_bao_cao, giam: true }, (r) => r.ten_don_vi)
}

const SO_ANH_DTLT = 10

/** Ảnh minh chứng lưu dạng chuỗi JSON — đọc hỏng thì coi như chưa có ảnh. */
function docDsAnh(v) {
  try {
    const ds = JSON.parse(v || '[]')
    return Array.isArray(ds) ? ds.filter((u) => typeof u === 'string') : []
  } catch {
    return []
  }
}

/** Chỉ nhận đường dẫn tệp do chính kho R2 của app cấp (/api/tep/…). */
const laDuongTep = (u) => typeof u === 'string' && u.startsWith('/api/tep/')

export async function luu_bao_cao_dtlt(p, { env, actor }) {
  doiVaiTro(actor, ['admin', 'phong_dd', 'dd_truong'])
  const id = idHoacNull(p.p_id)
  const d = p.p_data || {}

  const donVi = donViGhi(actor, d)
  await batBuocBaoCao(env, donVi, 'bc_dtlt', 'báo cáo đào tạo liên tục')
  const noiDung = chuoi(d.noi_dung)
  if (!noiDung) throw new LoiNghiepVu('Thiếu nội dung đào tạo')

  const ngay = chuoi(d.ngay_bao_cao) ?? homNay()
  const soNguoi = nguyenDuong(d.so_nguoi)
  const gio = Math.max(n0(d.gio_tin_chi), 0)
  const huongDan = chuoi(d.nguoi_huong_dan)
  const anh = JSON.stringify(
    (Array.isArray(d.anh_minh_chung) ? d.anh_minh_chung : []).filter(laDuongTep).slice(0, SO_ANH_DTLT),
  )
  const fileBg = laDuongTep(d.file_bai_giang) ? d.file_bai_giang : null
  const tenFileBg = fileBg ? chuoi(d.ten_file_bai_giang) : null

  if (id === null) {
    const meta = await chay(
      env,
      `insert into bao_cao_dtlt
         (don_vi_id, ngay_bao_cao, nguoi_bao_cao_id, noi_dung, hinh_thuc, so_nguoi, gio_tin_chi,
          nguoi_huong_dan, anh_minh_chung, file_bai_giang, ten_file_bai_giang)
       values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      donVi, ngay, actor.id, noiDung, chuoi(d.hinh_thuc), soNguoi, gio,
      huongDan, anh, fileBg, tenFileBg,
    )
    return meta.last_row_id
  }

  await kiemQuyenSua(env, actor, 'bao_cao_dtlt', id, 'sửa')
  const meta = await chay(
    env,
    `update bao_cao_dtlt set
       don_vi_id = ?, ngay_bao_cao = ?, noi_dung = ?, hinh_thuc = ?,
       so_nguoi = ?, gio_tin_chi = ?, nguoi_huong_dan = ?, anh_minh_chung = ?,
       file_bai_giang = ?, ten_file_bai_giang = ?, updated_at = ?
     where id = ?`,
    donVi, ngay, noiDung, chuoi(d.hinh_thuc), soNguoi, gio,
    huongDan, anh, fileBg, tenFileBg, bayGio(), id,
  )
  if (!meta.changes) throw new LoiNghiepVu('Không tìm thấy báo cáo', 404)
  return id
}

export async function xoa_bao_cao_dtlt(p, { env, actor }) {
  doiVaiTro(actor, ['admin', 'phong_dd', 'dd_truong'])
  const id = idHoacNull(p.p_id)
  await kiemQuyenSua(env, actor, 'bao_cao_dtlt', id, 'xoá')
  await chay(env, 'delete from bao_cao_dtlt where id = ?', id)
}

/* ─────────────── NGHIÊN CỨU KHOA HỌC ─────────────── */

export async function ds_bao_cao_nckh(p, { env, actor }) {
  const dieu = []
  const tham = []
  if (laDDTruong(actor)) {
    dieu.push('b.don_vi_id = ?')
    tham.push(actor.don_vi_id)
  }

  const tuThang = Number(p.p_tu_thang)
  const tuNam = Number(p.p_tu_nam)
  const denThang = Number(p.p_den_thang)
  const denNam = Number(p.p_den_nam)
  const tu = Number.isInteger(tuThang) && Number.isInteger(tuNam) ? dauThang(tuNam, tuThang) : null
  // Hết tháng cuối của khoảng: đầu tháng sau, so sánh bằng '<'
  const den =
    Number.isInteger(denThang) && Number.isInteger(denNam) ? dauThangSau(denNam, denThang) : null
  if (tu !== null && den !== null && den <= tu) {
    throw new LoiNghiepVu('Khoảng thời gian không hợp lệ: mốc đến trước mốc từ')
  }
  if (tu !== null) {
    dieu.push('b.ngay_bao_cao >= ?')
    tham.push(tu)
  }
  if (den !== null) {
    dieu.push('b.ngay_bao_cao < ?')
    tham.push(den)
  }

  const rows = await tatCa(
    env,
    `select b.id, b.ngay_bao_cao, u.ho_ten as nguoi_bao_cao, b.nguoi_bao_cao_id,
            b.don_vi_id, d.ma as ma_don_vi, (d.ma || ' - ' || d.ten) as ten_don_vi,
            b.ten_de_tai, b.chu_nhiem, b.cap_thuc_hien, b.ngay_bat_dau, b.trang_thai,
            b.ngay_ket_thuc
       from bao_cao_nckh b
       join don_vi d on d.id = b.don_vi_id
       left join nguoi_dung u on u.id = b.nguoi_bao_cao_id
     ${dieu.length ? `where ${dieu.join(' and ')}` : ''}`,
    ...tham,
  )
  return sapXep(rows, { lay: (r) => r.ngay_bao_cao, giam: true }, (r) => r.ten_don_vi)
}

export async function luu_bao_cao_nckh(p, { env, actor }) {
  doiVaiTro(actor, ['admin', 'phong_dd', 'dd_truong'])
  const id = idHoacNull(p.p_id)
  const d = p.p_data || {}

  const donVi = donViGhi(actor, d)
  await batBuocBaoCao(env, donVi, 'bc_nckh', 'báo cáo nghiên cứu khoa học')
  const tenDeTai = chuoi(d.ten_de_tai)
  if (!tenDeTai) throw new LoiNghiepVu('Thiếu tên đề tài')

  const batDau = chuoi(d.ngay_bat_dau)
  const ketThuc = chuoi(d.ngay_ket_thuc)
  if (batDau && ketThuc && ketThuc < batDau) {
    throw new LoiNghiepVu('Ngày kết thúc không được trước ngày bắt đầu')
  }

  const trangThai = chuoi(d.trang_thai) ?? 'dang_ky'
  if (!TRANG_THAI_NCKH.includes(trangThai)) {
    throw new LoiNghiepVu(`Trạng thái đề tài không hợp lệ: ${trangThai}`)
  }

  const ngay = chuoi(d.ngay_bao_cao) ?? homNay()
  const chuNhiem = chuoi(d.chu_nhiem)
  const cap = chuoi(d.cap_thuc_hien)
  if (cap && !CAP_NCKH.includes(cap)) throw new LoiNghiepVu(`Cấp thực hiện không hợp lệ: ${cap}`)

  if (id === null) {
    const meta = await chay(
      env,
      `insert into bao_cao_nckh
         (don_vi_id, ngay_bao_cao, nguoi_bao_cao_id, ten_de_tai, chu_nhiem, cap_thuc_hien,
          ngay_bat_dau, trang_thai, ngay_ket_thuc)
       values (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      donVi, ngay, actor.id, tenDeTai, chuNhiem, cap, batDau, trangThai, ketThuc,
    )
    return meta.last_row_id
  }

  await kiemQuyenSua(env, actor, 'bao_cao_nckh', id, 'sửa')
  const meta = await chay(
    env,
    `update bao_cao_nckh set
       don_vi_id = ?, ngay_bao_cao = ?, ten_de_tai = ?, chu_nhiem = ?, cap_thuc_hien = ?,
       ngay_bat_dau = ?, trang_thai = ?, ngay_ket_thuc = ?, updated_at = ?
     where id = ?`,
    donVi, ngay, tenDeTai, chuNhiem, cap, batDau, trangThai, ketThuc, bayGio(), id,
  )
  if (!meta.changes) throw new LoiNghiepVu('Không tìm thấy báo cáo', 404)
  return id
}

export async function xoa_bao_cao_nckh(p, { env, actor }) {
  doiVaiTro(actor, ['admin', 'phong_dd', 'dd_truong'])
  const id = idHoacNull(p.p_id)
  await kiemQuyenSua(env, actor, 'bao_cao_nckh', id, 'xoá')
  await chay(env, 'delete from bao_cao_nckh where id = ?', id)
}
