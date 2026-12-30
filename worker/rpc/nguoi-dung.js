// worker/rpc/nguoi-dung.js — quản trị tài khoản đăng nhập.
import { tatCa, dongDau, oDau, chay, loat } from '../lib/db.js'
import { LoiNghiepVu } from '../lib/loi.js'
import { doiVaiTro, laDDTruong } from '../lib/auth.js'
import { bam, kiemDoManh } from '../lib/matkhau.js'
import { co, chuoi, idHoacNull, sapXep } from '../lib/tien-ich.js'

export async function ds_nguoi_dung(p, { env, actor }) {
  doiVaiTro(actor, ['admin', 'phong_dd', 'dd_truong'])

  // ĐD trưởng chỉ thấy tài khoản của chính đơn vị mình
  const rows = laDDTruong(actor)
    ? await tatCa(
        env,
        `select u.id, u.username, u.ho_ten, u.vai_tro, u.don_vi_id, u.chuc_vu, u.active,
                u.nam_sinh, u.gioi_tinh, u.cap_bac, u.so_dien_thoai, u.chung_chi_qldd, u.trinh_do, u.id_zalo,
                (d.ma || ' - ' || d.ten) as ten_don_vi
           from nguoi_dung u left join don_vi d on d.id = u.don_vi_id
          where u.don_vi_id is ?`,
        actor.don_vi_id,
      )
    : await tatCa(
        env,
        `select u.id, u.username, u.ho_ten, u.vai_tro, u.don_vi_id, u.chuc_vu, u.active,
                u.nam_sinh, u.gioi_tinh, u.cap_bac, u.so_dien_thoai, u.chung_chi_qldd, u.trinh_do, u.id_zalo,
                (d.ma || ' - ' || d.ten) as ten_don_vi
           from nguoi_dung u left join don_vi d on d.id = u.don_vi_id`,
      )

  return sapXep(rows, (r) => r.ho_ten).map((r) => ({ ...r, active: co(r.active) }))
}

export async function luu_nguoi_dung(p, { env, actor }) {
  doiVaiTro(actor, ['admin', 'phong_dd', 'dd_truong'])

  const id = idHoacNull(p.p_id)
  let vaiTro = p.p_vai_tro
  let donViId = idHoacNull(p.p_don_vi_id)
  const matKhau = p.p_mat_khau ?? ''

  // ĐD trưởng chỉ làm việc với tài khoản dd_truong trong chính đơn vị mình
  if (laDDTruong(actor)) {
    if (vaiTro !== 'dd_truong') {
      throw new LoiNghiepVu('ĐD trưởng chỉ tạo/sửa được tài khoản vai trò ĐD trưởng')
    }
    donViId = actor.don_vi_id
    if (id !== null) {
      const dich = await oDau(env, 'select don_vi_id from nguoi_dung where id = ?', id)
      if (dich !== actor.don_vi_id) {
        throw new LoiNghiepVu('Không có quyền sửa tài khoản của đơn vị khác', 403)
      }
    }
  }

  if (vaiTro === 'dd_truong' && donViId === null) {
    throw new LoiNghiepVu('Vai trò ĐD trưởng bắt buộc phải gắn đơn vị')
  }

  const username = String(p.p_username ?? '').trim().toLowerCase()
  if (!username) throw new LoiNghiepVu('Thiếu tên đăng nhập')
  const hoTen = chuoi(p.p_ho_ten)
  if (!hoTen) throw new LoiNghiepVu('Thiếu họ tên')
  const active = p.p_active === undefined || p.p_active === null ? 1 : p.p_active ? 1 : 0
  const chucVu = chuoi(p.p_chuc_vu)
  const namSinh = chuoi(p.p_nam_sinh)
  const gioiTinh = chuoi(p.p_gioi_tinh)
  const capBac = chuoi(p.p_cap_bac)
  const soDienThoai = chuoi(p.p_so_dien_thoai)
  const chungChi = chuoi(p.p_chung_chi_qldd)
  const trinhDo = chuoi(p.p_trinh_do)
  const idZalo = chuoi(p.p_id_zalo)

  // Kiểm trùng tên đăng nhập ở tầng này để báo lỗi tiếng Việt thay vì lỗi SQLite
  const trung = await oDau(
    env,
    'select id from nguoi_dung where lower(username) = ? and id is not ?',
    username, id,
  )
  if (trung) throw new LoiNghiepVu(`Tên đăng nhập "${username}" đã có người dùng`)

  if (id === null) {
    if (!matKhau) throw new LoiNghiepVu('Phải đặt mật khẩu khi tạo tài khoản mới')
    kiemDoManh(matKhau)
    const meta = await chay(
      env,
      `insert into nguoi_dung
         (username, mat_khau_hash, ho_ten, don_vi_id, vai_tro, chuc_vu, active,
          nam_sinh, gioi_tinh, cap_bac, so_dien_thoai, chung_chi_qldd, trinh_do, id_zalo)
       values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      username, await bam(matKhau, env), hoTen, donViId, vaiTro, chucVu, active,
      namSinh, gioiTinh, capBac, soDienThoai, chungChi, trinhDo, idZalo,
    )
    return meta.last_row_id
  }

  if (matKhau) kiemDoManh(matKhau)
  await chay(
    env,
    `update nguoi_dung
        set username = ?, ho_ten = ?, don_vi_id = ?, vai_tro = ?, chuc_vu = ?, active = ?,
            nam_sinh = ?, gioi_tinh = ?, cap_bac = ?, so_dien_thoai = ?, chung_chi_qldd = ?, trinh_do = ?,
            id_zalo = ?, mat_khau_hash = coalesce(?, mat_khau_hash)
      where id = ?`,
    username, hoTen, donViId, vaiTro, chucVu, active,
    namSinh, gioiTinh, capBac, soDienThoai, chungChi, trinhDo, idZalo,
    matKhau ? await bam(matKhau, env) : null, id,
  )
  return id
}

/** Vai trò hợp lệ — khớp ràng buộc check của bảng nguoi_dung. */
const VAI_TRO_HOP_LE = ['admin', 'phong_dd', 'dd_truong', 'lanh_dao']

/**
 * Nhập danh sách tài khoản từ file. Khớp theo `username`: đã có thì cập nhật,
 * chưa có thì thêm — không xoá tài khoản nào.
 *
 * Đơn vị đi theo MÃ KHOA chứ không theo id: người lập file Excel nhìn thấy
 * "A17", không ai biết id trong CSDL là mấy.
 *
 * CHỦ Ý gọi theo từng lô nhỏ: băm mật khẩu PBKDF2 tốn ~4 ms CPU mỗi lần, mà
 * mỗi lượt gọi trên gói Workers Free chỉ có 10 ms. Nhập một phát 72 tài khoản
 * là chắc chắn quá hạn mức, nên client chia lô rồi gọi nhiều lần (xem
 * LO_MOI_LUOT trong NguoiDungExcel.jsx).
 */
export async function import_nguoi_dung(p, { env, actor }) {
  doiVaiTro(actor, ['admin'])
  const rows = Array.isArray(p.p_rows) ? p.p_rows : []
  let them = 0
  let capNhat = 0
  const loi = []

  for (let i = 0; i < rows.length; i++) {
    const r = rows[i] || {}
    const username = String(r.username ?? '').trim().toLowerCase()
    try {
      const hoTen = chuoi(r.ho_ten)
      const vaiTro = chuoi(r.vai_tro) ?? 'dd_truong'
      const maDonVi = (chuoi(r.ma_don_vi) ?? '').toUpperCase()
      const matKhau = String(r.mat_khau ?? '')

      if (!username) throw new LoiNghiepVu('Thiếu tên đăng nhập')
      if (!hoTen) throw new LoiNghiepVu('Thiếu họ và tên')
      if (!VAI_TRO_HOP_LE.includes(vaiTro)) throw new LoiNghiepVu(`Vai trò "${vaiTro}" không hợp lệ`)

      let donViId = null
      if (maDonVi) {
        donViId = await oDau(env, 'select id from don_vi where upper(ma) = ?', maDonVi)
        if (donViId === null || donViId === undefined) {
          throw new LoiNghiepVu(`Mã đơn vị "${maDonVi}" không có trong danh mục`)
        }
      }
      if (vaiTro === 'dd_truong' && donViId === null) {
        throw new LoiNghiepVu('Vai trò ĐD trưởng bắt buộc phải gắn đơn vị')
      }

      const cu = await dongDau(
        env, 'select id, active from nguoi_dung where lower(username) = ?', username,
      )

      if (!cu) {
        if (!matKhau) throw new LoiNghiepVu('Tài khoản mới phải có mật khẩu')
        kiemDoManh(matKhau)
        await chay(
          env,
          `insert into nguoi_dung
             (username, mat_khau_hash, ho_ten, don_vi_id, vai_tro, chuc_vu, active)
           values (?, ?, ?, ?, ?, ?, ?)`,
          username, await bam(matKhau, env), hoTen, donViId, vaiTro,
          chuoi(r.chuc_vu), r.active === false ? 0 : 1,
        )
        them++
      } else {
        if (matKhau) kiemDoManh(matKhau)
        // Cột trạng thái vắng mặt trong file thì giữ nguyên, không tự mở khoá
        await chay(
          env,
          `update nguoi_dung
              set ho_ten = ?, don_vi_id = ?, vai_tro = ?, chuc_vu = ?, active = ?,
                  mat_khau_hash = coalesce(?, mat_khau_hash)
            where id = ?`,
          hoTen, donViId, vaiTro, chuoi(r.chuc_vu),
          r.active === undefined || r.active === null ? cu.active : (r.active ? 1 : 0),
          matKhau ? await bam(matKhau, env) : null, cu.id,
        )
        capNhat++
      }
    } catch (e) {
      loi.push({ dong: r._dong ?? i + 1, username: username || null, loi: e.message })
    }
  }

  return { them, cap_nhat: capNhat, loi }
}

/**
 * Kiểm quyền thao tác lên MỘT tài khoản khác (thay hàm ctdd_kiem_tai_khoan).
 * Admin toàn quyền; ĐD trưởng chỉ tài khoản dd_truong trong đơn vị mình;
 * không ai tự thao tác lên chính mình.
 */
async function kiemTaiKhoan(env, actor, id) {
  doiVaiTro(actor, ['admin', 'dd_truong'])
  if (actor.id === id) throw new LoiNghiepVu('Không thể thao tác lên tài khoản của chính mình')

  const dich = await dongDau(env, 'select don_vi_id, vai_tro from nguoi_dung where id = ?', id)
  if (!dich) throw new LoiNghiepVu('Không tìm thấy tài khoản', 404)

  if (laDDTruong(actor) && (dich.don_vi_id !== actor.don_vi_id || dich.vai_tro !== 'dd_truong')) {
    throw new LoiNghiepVu('Chỉ thao tác được tài khoản ĐD trưởng của đơn vị mình', 403)
  }
  return dich
}

/** Khoá mềm — giữ vết lịch sử. */
export async function xoa_nguoi_dung(p, { env, actor }) {
  const id = idHoacNull(p.p_id)
  await kiemTaiKhoan(env, actor, id)
  await chay(env, 'update nguoi_dung set active = 0 where id = ?', id)
}

/**
 * Xoá hẳn tài khoản. Bản ghi đã trỏ tới tài khoản (văn bản đã đăng, phiếu
 * giám sát, báo cáo) chỉ được gỡ liên kết chứ KHÔNG xoá theo.
 */
export async function xoa_han_nguoi_dung(p, { env, actor }) {
  const id = idHoacNull(p.p_id)
  const dich = await kiemTaiKhoan(env, actor, id)

  if (dich.vai_tro === 'admin') {
    const conLai = await oDau(
      env,
      "select count(*) from nguoi_dung where vai_tro = 'admin' and active = 1",
    )
    if (Number(conLai) <= 1) {
      throw new LoiNghiepVu('Phải giữ lại ít nhất một tài khoản quản trị đang hoạt động')
    }
  }

  await loat(env, [
    ['update van_ban       set nguoi_dang_id     = null where nguoi_dang_id     = ?', id],
    ['update giam_sat      set nguoi_giam_sat_id = null where nguoi_giam_sat_id = ?', id],
    ['update bao_cao_thang set nguoi_nop_id      = null where nguoi_nop_id      = ?', id],
    ['update bao_cao_thang set nguoi_duyet_id    = null where nguoi_duyet_id    = ?', id],
    ['update bao_cao_thang set nguoi_tao_id      = null where nguoi_tao_id      = ?', id],
    ['update bao_cao_ngay  set nguoi_bao_cao_id  = null where nguoi_bao_cao_id  = ?', id],
    ['update bao_cao_dtlt  set nguoi_bao_cao_id  = null where nguoi_bao_cao_id  = ?', id],
    ['update bao_cao_nckh  set nguoi_bao_cao_id  = null where nguoi_bao_cao_id  = ?', id],
    ['delete from nguoi_dung where id = ?', id],
  ])
}
