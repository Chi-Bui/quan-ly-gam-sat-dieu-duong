// worker/rpc/sang-kien.js — báo cáo Sáng kiến, cải tiến của đơn vị.
// Cùng luật với NCKH: ĐD trưởng chỉ thấy và chỉ ghi được đơn vị của mình;
// chỉ người tạo hoặc admin mới sửa/xoá.
import { tatCa, chay } from '../lib/db.js'
import { LoiNghiepVu } from '../lib/loi.js'
import { doiVaiTro, laDDTruong } from '../lib/auth.js'
import { batBuocBaoCao } from './danh-muc.js'
import { donViGhi, kiemQuyenSua } from './dtlt-nckh.js'
import { chuoi, idHoacNull, homNay, bayGio, dauThang, dauThangSau, sapXep } from '../lib/tien-ich.js'

const CAP_CONG_NHAN = ['co_so', 'hoc_vien', 'bo', 'nha_nuoc']
const XEP_LOAI = ['A', 'B', 'C', 'D']
const DAT_GIAI = ['xuat_sac', 'nhat', 'nhi', 'ba', 'khuyen_khich', 'khong_dat']

export async function ds_bao_cao_sang_kien(p, { env, actor }) {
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
            b.ten_sang_kien, b.tac_gia_chinh, b.nhom_tac_gia, b.cap_cong_nhan,
            b.ngay_cong_nhan, b.xep_loai, b.dang_ky, b.hoi_thao, b.dat_giai
       from bao_cao_sang_kien b
       join don_vi d on d.id = b.don_vi_id
       left join nguoi_dung u on u.id = b.nguoi_bao_cao_id
     ${dieu.length ? `where ${dieu.join(' and ')}` : ''}`,
    ...tham,
  )
  return sapXep(rows, { lay: (r) => r.ngay_bao_cao, giam: true }, (r) => r.ten_don_vi)
}

export async function luu_bao_cao_sang_kien(p, { env, actor }) {
  doiVaiTro(actor, ['admin', 'phong_dd', 'dd_truong'])
  const id = idHoacNull(p.p_id)
  const d = p.p_data || {}

  const donVi = donViGhi(actor, d)
  await batBuocBaoCao(env, donVi, 'bc_sang_kien', 'báo cáo sáng kiến, cải tiến')
  const ten = chuoi(d.ten_sang_kien)
  if (!ten) throw new LoiNghiepVu('Thiếu tên sáng kiến')

  // Hình thức: đăng ký sáng kiến và/hoặc tham gia hội thao. Phần thông tin của
  // hình thức không chọn bị xoá trắng để không sót dữ liệu cũ.
  const dangKy = Boolean(d.dang_ky)
  const hoiThao = Boolean(d.hoi_thao)
  if (!dangKy && !hoiThao) throw new LoiNghiepVu('Chọn ít nhất một hình thức')

  const cap = dangKy ? chuoi(d.cap_cong_nhan) : null
  if (cap && !CAP_CONG_NHAN.includes(cap)) throw new LoiNghiepVu(`Cấp công nhận không hợp lệ: ${cap}`)
  const xepLoai = dangKy ? chuoi(d.xep_loai)?.toUpperCase() ?? null : null
  if (xepLoai && !XEP_LOAI.includes(xepLoai)) throw new LoiNghiepVu(`Xếp loại không hợp lệ: ${xepLoai}`)
  const datGiai = hoiThao ? chuoi(d.dat_giai) : null
  if (datGiai && !DAT_GIAI.includes(datGiai)) throw new LoiNghiepVu(`Đạt giải không hợp lệ: ${datGiai}`)

  const ngay = chuoi(d.ngay_bao_cao) ?? homNay()
  const giaTri = [
    ten, chuoi(d.tac_gia_chinh), chuoi(d.nhom_tac_gia), cap,
    dangKy ? chuoi(d.ngay_cong_nhan) : null, xepLoai, dangKy ? 1 : 0, hoiThao ? 1 : 0, datGiai,
  ]

  if (id === null) {
    const meta = await chay(
      env,
      `insert into bao_cao_sang_kien
         (don_vi_id, ngay_bao_cao, nguoi_bao_cao_id, ten_sang_kien, tac_gia_chinh,
          nhom_tac_gia, cap_cong_nhan, ngay_cong_nhan, xep_loai, dang_ky, hoi_thao, dat_giai)
       values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      donVi, ngay, actor.id, ...giaTri,
    )
    return meta.last_row_id
  }

  await kiemQuyenSua(env, actor, 'bao_cao_sang_kien', id, 'sửa')
  const meta = await chay(
    env,
    `update bao_cao_sang_kien set
       don_vi_id = ?, ngay_bao_cao = ?, ten_sang_kien = ?, tac_gia_chinh = ?,
       nhom_tac_gia = ?, cap_cong_nhan = ?, ngay_cong_nhan = ?, xep_loai = ?,
       dang_ky = ?, hoi_thao = ?, dat_giai = ?, updated_at = ?
     where id = ?`,
    donVi, ngay, ...giaTri, bayGio(), id,
  )
  if (!meta.changes) throw new LoiNghiepVu('Không tìm thấy báo cáo', 404)
  return id
}

export async function xoa_bao_cao_sang_kien(p, { env, actor }) {
  doiVaiTro(actor, ['admin', 'phong_dd', 'dd_truong'])
  const id = idHoacNull(p.p_id)
  await kiemQuyenSua(env, actor, 'bao_cao_sang_kien', id, 'xoá')
  await chay(env, 'delete from bao_cao_sang_kien where id = ?', id)
}
