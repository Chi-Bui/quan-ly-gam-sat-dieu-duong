// worker/rpc/van-ban.js — kho văn bản dùng chung toàn viện.
// Mọi vai trò ĐỌC được; chỉ admin / phong_dd GHI.
import { tatCa, chay } from '../lib/db.js'
import { doiVaiTro } from '../lib/auth.js'
import { LoiNghiepVu } from '../lib/loi.js'
import { chuoi, idHoacNull, chua, homNay, sapXep } from '../lib/tien-ich.js'

export async function ds_van_ban(p, { env }) {
  const loai = chuoi(p.p_loai)
  const coQuan = idHoacNull(p.p_co_quan_id)
  const linhVuc = chuoi(p.p_linh_vuc)
  const tuKhoa = chuoi(p.p_tu_khoa)

  const dieu = []
  const tham = []
  if (loai !== null) {
    dieu.push('v.loai_van_ban = ?')
    tham.push(loai)
  }
  if (coQuan !== null) {
    dieu.push('v.co_quan_ban_hanh_id = ?')
    tham.push(coQuan)
  }
  if (linhVuc !== null) {
    dieu.push('v.linh_vuc = ?')
    tham.push(linhVuc)
  }

  const rows = await tatCa(
    env,
    `select v.id, v.so_ky_hieu, v.trich_yeu, v.loai_van_ban, v.co_quan_ban_hanh_id,
            c.ten as ten_co_quan, v.ngay_ban_hanh, v.ngay_hieu_luc, v.ngay_het_hieu_luc,
            v.linh_vuc, v.file_url, v.url_lien_ket, u.ho_ten as nguoi_dang, v.created_at
       from van_ban v
       left join co_quan_ban_hanh c on c.id = v.co_quan_ban_hanh_id
       left join nguoi_dung u on u.id = v.nguoi_dang_id
     ${dieu.length ? `where ${dieu.join(' and ')}` : ''}`,
    ...tham,
  )

  const ngay = homNay()
  const loc = tuKhoa
    ? rows.filter((r) => chua(r.trich_yeu, tuKhoa) || chua(r.so_ky_hieu, tuKhoa))
    : rows

  // Mới nhất lên đầu; văn bản chưa có ngày ban hành xuống cuối
  return sapXep(loc, { lay: (r) => r.ngay_ban_hanh, giam: true }).map((r) => ({
    ...r,
    con_hieu_luc: r.ngay_het_hieu_luc === null || r.ngay_het_hieu_luc >= ngay,
  }))
}

export async function luu_van_ban(p, { env, actor }) {
  doiVaiTro(actor, ['admin', 'phong_dd'])
  const id = idHoacNull(p.p_id)
  const d = p.p_data || {}

  const trichYeu = chuoi(d.trich_yeu)
  if (!trichYeu) throw new LoiNghiepVu('Thiếu trích yếu văn bản')

  if (id === null) {
    const meta = await chay(
      env,
      `insert into van_ban
   (so_ky_hieu, trich_yeu, loai_van_ban, co_quan_ban_hanh_id, ngay_ban_hanh,
    ngay_hieu_luc, ngay_het_hieu_luc, linh_vuc, file_url, url_lien_ket, nguoi_dang_id)
 values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      chuoi(d.so_ky_hieu), trichYeu, chuoi(d.loai_van_ban), idHoacNull(d.co_quan_ban_hanh_id),
      chuoi(d.ngay_ban_hanh), chuoi(d.ngay_hieu_luc), chuoi(d.ngay_het_hieu_luc),
      chuoi(d.linh_vuc), chuoi(d.file_url), chuoi(d.url_lien_ket), actor.id,
    )
    return meta.last_row_id
  }

  // file_url trống = giữ nguyên tệp cũ (biểu mẫu sửa không bắt tải lại tệp)
  await chay(
    env,
    `update van_ban set
   so_ky_hieu = ?, trich_yeu = ?, loai_van_ban = ?, co_quan_ban_hanh_id = ?,
   ngay_ban_hanh = ?, ngay_hieu_luc = ?, ngay_het_hieu_luc = ?, linh_vuc = ?,
   file_url = coalesce(?, file_url),
   url_lien_ket = ?
 where id = ?`,
    chuoi(d.so_ky_hieu), trichYeu, chuoi(d.loai_van_ban), idHoacNull(d.co_quan_ban_hanh_id),
chuoi(d.ngay_ban_hanh), chuoi(d.ngay_hieu_luc), chuoi(d.ngay_het_hieu_luc),
chuoi(d.linh_vuc), chuoi(d.file_url), chuoi(d.url_lien_ket), id,
  )
  return id
}

export async function xoa_van_ban(p, { env, actor }) {
  doiVaiTro(actor, ['admin', 'phong_dd'])
  // Chỉ xoá bản ghi; tệp trên R2 giữ lại — giống bản Supabase cũ (bucket không
  // cho xoá) nên khôi phục nhầm vẫn còn tệp gốc.
  await chay(env, 'delete from van_ban where id = ?', idHoacNull(p.p_id))
}
