// worker/rpc/auth.js — đăng nhập và đổi mật khẩu.
import { dongDau, chay } from '../lib/db.js'
import { LoiNghiepVu } from '../lib/loi.js'
import { bam, kiem, canNangCap, kiemDoManh } from '../lib/matkhau.js'
import { taoThe } from '../lib/phien.js'
import { batBuocDangNhap } from '../lib/auth.js'
import { chuoi, nguyenDuong } from '../lib/tien-ich.js'

/**
 * Đăng nhập. Trả hồ sơ công khai kèm thẻ phiên — client gửi lại thẻ này ở
 * header Authorization cho mọi lời gọi sau.
 */
export async function dang_nhap(p, { env }) {
  const username = String(p.p_username ?? '').trim().toLowerCase()
  const matKhau = String(p.p_mat_khau ?? '')

  const u = await dongDau(
    env,
    `select u.id, u.username, u.ho_ten, u.vai_tro, u.don_vi_id, u.chuc_vu,
            u.nam_sinh, u.gioi_tinh, u.cap_bac, u.so_dien_thoai, u.chung_chi_qldd, u.trinh_do, u.id_zalo,
            u.mat_khau_hash, u.active, (d.ma || ' - ' || d.ten) as ten_don_vi,
            d.giuong_ke_hoach, d.so_bac_sy
       from nguoi_dung u
       left join don_vi d on d.id = u.don_vi_id
      where lower(u.username) = ?`,
    username,
  )

  // Cùng một thông báo cho "sai tên" và "sai mật khẩu": không tiết lộ tài khoản
  // nào có thật.
  const dung = u && u.active && (await kiem(matKhau, u.mat_khau_hash))
  if (!dung) throw new LoiNghiepVu('Sai tên đăng nhập hoặc mật khẩu', 401)

  // Hash bcrypt cũ từ Supabase: đã biết mật khẩu đúng nên nâng cấp luôn.
  if (canNangCap(u.mat_khau_hash)) {
    await chay(env, 'update nguoi_dung set mat_khau_hash = ? where id = ?', await bam(matKhau, env), u.id)
  }

  return {
    id: u.id,
    username: u.username,
    ho_ten: u.ho_ten,
    vai_tro: u.vai_tro,
    don_vi_id: u.don_vi_id,
    ten_don_vi: u.ten_don_vi,
    chuc_vu: u.chuc_vu,
    nam_sinh: u.nam_sinh,
    gioi_tinh: u.gioi_tinh,
    cap_bac: u.cap_bac,
    so_dien_thoai: u.so_dien_thoai,
    chung_chi_qldd: u.chung_chi_qldd,
    trinh_do: u.trinh_do,
    id_zalo: u.id_zalo,
    giuong_ke_hoach: u.giuong_ke_hoach,
    so_bac_sy: u.so_bac_sy,
    token: await taoThe(env, u.id),
  }
}

export async function doi_mat_khau(p, { env, actor }) {
  batBuocDangNhap(actor)
  const moi = String(p.p_mat_khau_moi ?? '')
  kiemDoManh(moi)

  const u = await dongDau(env, 'select mat_khau_hash from nguoi_dung where id = ?', actor.id)
  if (!u || !(await kiem(String(p.p_mat_khau_cu ?? ''), u.mat_khau_hash))) {
    throw new LoiNghiepVu('Mật khẩu hiện tại không đúng')
  }

  await chay(env, 'update nguoi_dung set mat_khau_hash = ? where id = ?', await bam(moi, env), actor.id)
}

/** Hồ sơ công khai của một người dùng, kèm số giường KH / số bác sỹ của đơn vị. */
const docHoSo = (env, id) =>
  dongDau(
    env,
    `select u.id, u.username, u.ho_ten, u.vai_tro, u.don_vi_id, u.chuc_vu,
            u.nam_sinh, u.gioi_tinh, u.cap_bac, u.so_dien_thoai, u.chung_chi_qldd, u.trinh_do, u.id_zalo,
            (d.ma || ' - ' || d.ten) as ten_don_vi,
            d.giuong_ke_hoach, d.so_bac_sy
       from nguoi_dung u
       left join don_vi d on d.id = u.don_vi_id
      where u.id = ?`,
    id,
  )

/** Người dùng được khai số giường KH / số bác sỹ cho đơn vị mình (trừ lãnh đạo chỉ xem). */
const suaDuocDonVi = (actor) => actor.don_vi_id != null && actor.vai_tro !== 'lanh_dao'

/** Hồ sơ mới nhất của chính mình — để hộp "Thông tin cá nhân" nạp số liệu đơn vị. */
export async function ho_so_toi(p, { env, actor }) {
  batBuocDangNhap(actor)
  return docHoSo(env, actor.id)
}

/**
 * Người dùng tự cập nhật hồ sơ của CHÍNH mình. Chỉ sửa được thông tin cá nhân;
 * tên đăng nhập, vai trò, đơn vị, trạng thái do quản trị quản lý, không tự đổi.
 * Kèm theo: số giường kế hoạch và số bác sỹ của ĐƠN VỊ mình (chỉ ghi khi client
 * có gửi — tham số vắng mặt thì giữ nguyên).
 * Trả về hồ sơ công khai mới để client làm mới phiên (giữ nguyên thẻ đang có).
 */
export async function cap_nhat_ho_so(p, { env, actor }) {
  batBuocDangNhap(actor)
  const hoTen = chuoi(p.p_ho_ten)
  if (!hoTen) throw new LoiNghiepVu('Thiếu họ tên')

  await chay(
    env,
    `update nguoi_dung
        set ho_ten = ?, chuc_vu = ?, cap_bac = ?, nam_sinh = ?, gioi_tinh = ?,
            so_dien_thoai = ?, chung_chi_qldd = ?, trinh_do = ?, id_zalo = ?
      where id = ?`,
    hoTen, chuoi(p.p_chuc_vu), chuoi(p.p_cap_bac), chuoi(p.p_nam_sinh),
    chuoi(p.p_gioi_tinh), chuoi(p.p_so_dien_thoai), chuoi(p.p_chung_chi_qldd),
    chuoi(p.p_trinh_do), chuoi(p.p_id_zalo), actor.id,
  )

  if (suaDuocDonVi(actor)) {
    const coGiuong = p.p_giuong_ke_hoach !== undefined && p.p_giuong_ke_hoach !== null
    const coBacSy = p.p_so_bac_sy !== undefined && p.p_so_bac_sy !== null
    if (coGiuong || coBacSy) {
      await chay(
        env,
        `update don_vi
            set giuong_ke_hoach = coalesce(?, giuong_ke_hoach),
                so_bac_sy = coalesce(?, so_bac_sy)
          where id = ?`,
        coGiuong ? nguyenDuong(p.p_giuong_ke_hoach) : null,
        coBacSy ? nguyenDuong(p.p_so_bac_sy) : null,
        actor.don_vi_id,
      )
    }
  }

  return docHoSo(env, actor.id)
}
