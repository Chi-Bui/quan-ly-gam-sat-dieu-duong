// worker/rpc/khoi-tao.js — thông tin đơn vị sử dụng + tạo quản trị viên đầu tiên.
//
// Bản mẫu không tạo sẵn tài khoản nào. Khi CSDL chưa có tài khoản admin,
// trang đăng nhập hiện màn hình khởi tạo: người đầu tiên điền tên bệnh viện
// và tạo tài khoản Quản trị hệ thống. Sau đó hàm khởi tạo tự khoá lại.
import { oDau, chay, loat, caiDatNhieu } from '../lib/db.js'
import { LoiNghiepVu } from '../lib/loi.js'
import { bam, kiemDoManh } from '../lib/matkhau.js'
import { chuoi } from '../lib/tien-ich.js'

const soAdmin = (env) =>
  oDau(env, "select count(*) from nguoi_dung where vai_tro = 'admin' and active = 1")

/** CÔNG KHAI — tên bệnh viện (cho trang đăng nhập) và có cần khởi tạo không. */
export async function thong_tin_he_thong(p, { env }) {
  const cd = await caiDatNhieu(env, ['ten_benh_vien', 'ten_phong', 'logo_url'])
  return {
    ten_benh_vien: cd.ten_benh_vien || 'Bệnh viện',
    ten_phong: cd.ten_phong || 'Phòng Điều dưỡng',
    // Logo tải lên ở Cấu hình > Tham số hệ thống (lưu R2); trống = logo mặc định
    logo_url: cd.logo_url || '',
    can_khoi_tao: Number(await soAdmin(env)) === 0,
  }
}

/** CÔNG KHAI — chỉ chạy được khi hệ thống chưa có quản trị viên nào. */
export async function khoi_tao_he_thong(p, { env }) {
  if (Number(await soAdmin(env)) > 0) {
    throw new LoiNghiepVu('Hệ thống đã có quản trị viên, không khởi tạo lại được', 403)
  }
  const tenBenhVien = chuoi(p.p_ten_benh_vien)
  const tenPhong = chuoi(p.p_ten_phong) || 'Phòng Điều dưỡng'
  const hoTen = chuoi(p.p_ho_ten)
  const username = String(p.p_username ?? '').trim().toLowerCase()
  const matKhau = String(p.p_mat_khau ?? '')
  if (!tenBenhVien) throw new LoiNghiepVu('Nhập tên bệnh viện')
  if (!hoTen) throw new LoiNghiepVu('Nhập họ tên quản trị viên')
  if (!/^[a-z0-9._-]{3,40}$/.test(username)) {
    throw new LoiNghiepVu('Tên đăng nhập 3–40 ký tự, chỉ gồm chữ không dấu, số, dấu chấm, gạch')
  }
  kiemDoManh(matKhau)

  const daCo = await oDau(env, 'select id from nguoi_dung where lower(username) = ?', username)
  if (daCo) throw new LoiNghiepVu('Tên đăng nhập đã tồn tại, chọn tên khác')

  const hash = await bam(matKhau, env)
  await loat(env, [
    [
      `insert into nguoi_dung (username, mat_khau_hash, ho_ten, vai_tro, don_vi_id, chuc_vu)
       values (?, ?, ?, 'admin', null, 'Quản trị hệ thống')`,
      username, hash, hoTen,
    ],
    [
      `insert into cai_dat (khoa, gia_tri) values ('ten_benh_vien', ?)
       on conflict (khoa) do update set gia_tri = excluded.gia_tri`,
      tenBenhVien,
    ],
    [
      `insert into cai_dat (khoa, gia_tri) values ('ten_phong', ?)
       on conflict (khoa) do update set gia_tri = excluded.gia_tri`,
      tenPhong,
    ],
  ])
  // Hai người bấm cùng lúc: giữ người tạo trước, gỡ tài khoản thừa.
  const n = Number(await soAdmin(env))
  if (n > 1) {
    await chay(env, "delete from nguoi_dung where lower(username) = ? and vai_tro = 'admin' and id <> (select min(id) from nguoi_dung where vai_tro = 'admin')", username)
    if (Number(await soAdmin(env)) >= 1 && !(await oDau(env, 'select 1 from nguoi_dung where lower(username) = ?', username))) {
      throw new LoiNghiepVu('Hệ thống vừa được người khác khởi tạo', 409)
    }
  }
  return { ok: true }
}
