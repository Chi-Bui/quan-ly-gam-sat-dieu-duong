// worker/rpc/danh-muc.js — ghi các danh mục dùng chung: đơn vị, cơ quan ban
// hành, quy trình kỹ thuật + bảng kiểm, chỉ số báo cáo, cài đặt hệ thống.
// Phần ĐỌC (docDanhMuc, cuối tệp) phục vụ /api/danh-muc: ai đăng nhập cũng xem
// được, giống policy "anon select" của bản Supabase.
import { tatCa, dongDau, oDau, chay, loat } from '../lib/db.js'
import { LoiNghiepVu } from '../lib/loi.js'
import { doiVaiTro } from '../lib/auth.js'
import { chuoi, n0, nguyenDuong, idHoacNull } from '../lib/tien-ich.js'

const KHOI_HOP_LE = ['noi', 'ngoai', 'cls', 'co_quan']

/**
 * Đơn vị mới lập có phải nộp báo cáo ngày không: mặc định theo khối, đúng như
 * quy ước đang chạy (chỉ khối lâm sàng). Sửa lại được ở Cấu hình → Cấu hình
 * báo cáo.
 */
const bcNgayMacDinh = (khoi) => (khoi === 'noi' || khoi === 'ngoai' ? 1 : 0)

/** true nếu cột `active` được gửi lên là bật (mặc định bật). */
const bat = (v) => (v === undefined || v === null ? 1 : v ? 1 : 0)

/* ─────────────── ĐƠN VỊ ─────────────── */

export async function luu_don_vi(p, { env, actor }) {
  doiVaiTro(actor, ['admin', 'phong_dd'])
  const id = idHoacNull(p.p_id)
  const ma = String(p.p_ma ?? '').trim().toUpperCase()
  const ten = chuoi(p.p_ten)
  if (!ma) throw new LoiNghiepVu('Thiếu mã đơn vị')
  if (!ten) throw new LoiNghiepVu('Thiếu tên đơn vị')

  const trung = await oDau(env, 'select id from don_vi where ma = ? and id is not ?', ma, id)
  if (trung) throw new LoiNghiepVu(`Mã đơn vị "${ma}" đã có`)

  if (id === null) {
    const meta = await chay(
      env,
      `insert into don_vi (
        ma, ten, khoi, ghi_chu, active,
        giuong_ke_hoach, so_ky_thuat_vien, so_dieu_duong, bc_ngay
      )
       values (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ma, ten, chuoi(p.p_khoi), chuoi(p.p_ghi_chu), bat(p.p_active),
      nguyenDuong(p.p_giuong_ke_hoach),
      nguyenDuong(p.p_so_ky_thuat_vien),
      nguyenDuong(p.p_so_dieu_duong),
      bcNgayMacDinh(chuoi(p.p_khoi)),
    )
    return meta.last_row_id
  }

  await chay(
    env,
    `update don_vi
        set ma = ?, ten = ?, khoi = ?, ghi_chu = ?, active = ?,
            giuong_ke_hoach = ?, so_ky_thuat_vien = ?, so_dieu_duong = ?
      where id = ?`,
    ma, ten, chuoi(p.p_khoi), chuoi(p.p_ghi_chu), bat(p.p_active),
    nguyenDuong(p.p_giuong_ke_hoach),
    nguyenDuong(p.p_so_ky_thuat_vien),
    nguyenDuong(p.p_so_dieu_duong),
    id,
  )
  return id
}

/** Còn dữ liệu tham chiếu thì chỉ ẩn đi ('da_an'), rảnh thì xoá hẳn ('da_xoa'). */
export async function xoa_don_vi(p, { env, actor }) {
  doiVaiTro(actor, ['admin'])
  const id = idHoacNull(p.p_id)

  const dung = await oDau(
    env,
    `select (select count(*) from nhan_su       where don_vi_id = ?)
          + (select count(*) from giam_sat      where don_vi_id = ?)
          + (select count(*) from bao_cao_thang where don_vi_id = ?)
          + (select count(*) from bao_cao_ngay  where don_vi_id = ?)
          + (select count(*) from bao_cao_dtlt  where don_vi_id = ?)
          + (select count(*) from bao_cao_nckh  where don_vi_id = ?)
          + (select count(*) from bao_cao_sang_kien where don_vi_id = ?)
          + (select count(*) from bao_cao_khoa_hoc  where don_vi_id = ?)
          + (select count(*) from bao_cao_bai_bao   where don_vi_id = ?)
          + (select count(*) from nguoi_dung    where don_vi_id = ?)`,
    id, id, id, id, id, id, id, id, id, id,
  )
  if (Number(dung) > 0) {
    await chay(env, 'update don_vi set active = 0 where id = ?', id)
    return 'da_an'
  }
  await chay(env, 'delete from don_vi where id = ?', id)
  return 'da_xoa'
}

/**
 * Nhập danh mục đơn vị từ Excel (chỉ admin). Upsert theo cột `ma`.
 * Client đã chuẩn hoá nhãn tiếng Việt -> mã (khối, active) trước khi gọi.
 * Lỗi từng dòng được gom lại chứ không làm hỏng cả lô.
 */
export async function import_don_vi(p, { env, actor }) {
  doiVaiTro(actor, ['admin'])
  const rows = Array.isArray(p.p_rows) ? p.p_rows : []
  let them = 0
  let capNhat = 0
  const loi = []

  for (let i = 0; i < rows.length; i++) {
    const r = rows[i] || {}
    try {
      const ma = String(r.ma ?? '').trim().toUpperCase()
      const ten = chuoi(r.ten)
      const khoi = chuoi(r.khoi)
      const ghiChu = chuoi(r.ghi_chu)

      if (!ma) throw new LoiNghiepVu('Thiếu mã đơn vị')
      if (!ten) throw new LoiNghiepVu('Thiếu tên đơn vị')
      if (khoi !== null && !KHOI_HOP_LE.includes(khoi)) {
        throw new LoiNghiepVu(`Khối "${khoi}" không hợp lệ`)
      }

      const cu = await dongDau(
        env,
        `select id, active, giuong_ke_hoach, so_ky_thuat_vien, so_dieu_duong
           from don_vi where upper(ma) = ?`,
        ma,
      )

      const coGiuong = r.giuong_ke_hoach !== undefined && r.giuong_ke_hoach !== null
        && String(r.giuong_ke_hoach) !== ''
      const coBacSy = r.so_ky_thuat_vien !== undefined && r.so_ky_thuat_vien !== null
        && String(r.so_bac_sy) !== ''
      const coDieuDuong = r.so_dieu_duong !== undefined && r.so_dieu_duong !== null
        && String(r.so_dieu_duong) !== ''

      if (!cu) {
        await chay(
          env,
          `insert into don_vi (
            ma, ten, khoi, ghi_chu, active,
            giuong_ke_hoach, so_ky_thuat_vien, so_dieu_duong, bc_ngay
          ) values (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          ma, ten, khoi, ghiChu, bat(r.active),
          coGiuong ? nguyenDuong(r.giuong_ke_hoach) : 0,
          coBacSy ? nguyenDuong(r.so_ky_thuat_vien) : 0,
          coDieuDuong ? nguyenDuong(r.so_dieu_duong) : 0,
          bcNgayMacDinh(khoi),
        )
        them++
      } else {
        await chay(
          env,
          `update don_vi
              set ten = ?, khoi = ?, ghi_chu = ?, active = ?,
                  giuong_ke_hoach = ?, so_ky_thuat_vien = ?, so_dieu_duong = ?
            where id = ?`,
          ten, khoi, ghiChu,
          r.active === undefined || r.active === null ? cu.active : (r.active ? 1 : 0),
          coGiuong ? nguyenDuong(r.giuong_ke_hoach) : cu.giuong_ke_hoach,
          coBacSy ? nguyenDuong(r.so_ky_thuat_vien) : cu.so_ky_thuat_vien,
          coDieuDuong ? nguyenDuong(r.so_dieu_duong) : cu.so_dieu_duong,
          cu.id,
        )
        capNhat++
      }
    } catch (e) {
      loi.push({ dong: i + 1, ma: r.ma ?? null, loi: e.message })
    }
  }

  return { them, cap_nhat: capNhat, loi }
}

/* ─────────────── CƠ QUAN BAN HÀNH ─────────────── */

export async function luu_co_quan(p, { env, actor }) {
  doiVaiTro(actor, ['admin', 'phong_dd'])
  const id = idHoacNull(p.p_id)
  const ten = chuoi(p.p_ten)
  if (!ten) throw new LoiNghiepVu('Thiếu tên cơ quan ban hành')

  if (id === null) {
    const meta = await chay(
      env, 'insert into co_quan_ban_hanh (ten, cap, active) values (?, ?, ?)',
      ten, chuoi(p.p_cap), bat(p.p_active),
    )
    return meta.last_row_id
  }
  await chay(
    env, 'update co_quan_ban_hanh set ten = ?, cap = ?, active = ? where id = ?',
    ten, chuoi(p.p_cap), bat(p.p_active), id,
  )
  return id
}

export async function xoa_co_quan(p, { env, actor }) {
  doiVaiTro(actor, ['admin', 'phong_dd'])
  const id = idHoacNull(p.p_id)
  const dung = await oDau(env, 'select count(*) from van_ban where co_quan_ban_hanh_id = ?', id)
  if (Number(dung) > 0) {
    await chay(env, 'update co_quan_ban_hanh set active = 0 where id = ?', id)
    return 'da_an'
  }
  await chay(env, 'delete from co_quan_ban_hanh where id = ?', id)
  return 'da_xoa'
}

/* ─────────────── QUY TRÌNH KỸ THUẬT + BẢNG KIỂM ─────────────── */


export async function luu_quy_trinh(p, { env, actor }) {
  doiVaiTro(actor, ['admin', 'phong_dd'])

  const id = idHoacNull(p.p_id)
  const ma = String(p.p_ma ?? '').trim().toUpperCase()
  const ten = chuoi(p.p_ten)

  if (!ma) throw new LoiNghiepVu('Thiếu mã quy trình')
  if (!ten) throw new LoiNghiepVu('Thiếu tên quy trình')

  // Kiểm tra mã quy trình không trùng.
  const trung = await oDau(
    env,
    'select id from quy_trinh_ky_thuat where ma = ? and id is not ?',
    ma,
    id,
  )

  if (trung) {
    throw new LoiNghiepVu(`Mã quy trình "${ma}" đã có`)
  }

  const diem = n0(p.p_tong_diem_chuan) || 10
  const kieu = p.p_kieu_danh_gia === 'ti_le_dat'
    ? 'ti_le_dat'
    : 'diem'

  // Chỉ chấp nhận hai bộ phận hợp lệ.
  // Quy trình tạo mới mặc định thuộc Phòng Điều dưỡng.
  let boPhan = p.p_bo_phan_giam_sat

  if (boPhan !== undefined && boPhan !== null && boPhan !== '') {
    boPhan = String(boPhan).trim()
  }

  if (boPhan && !['dieu_duong', 'ksnk'].includes(boPhan)) {
    throw new LoiNghiepVu('Bộ phận giám sát không hợp lệ')
  }

  if (id === null) {
    boPhan = boPhan || 'dieu_duong'

    const meta = await chay(
      env,
      `insert into quy_trinh_ky_thuat (
        ma, ten, nhom, tong_diem_chuan,
        kieu_danh_gia, bo_phan_giam_sat, active
      )
       values (?, ?, ?, ?, ?, ?, ?)`,
      ma,
      ten,
      chuoi(p.p_nhom),
      diem,
      kieu,
      boPhan,
      bat(p.p_active),
    )

    return meta.last_row_id
  }

  // Nếu giao diện cũ chưa gửi bộ phận, giữ nguyên giá trị đang có.
  if (!boPhan) {
    const hienTai = await oDau(
      env,
      'select bo_phan_giam_sat from quy_trinh_ky_thuat where id = ?',
      id,
    )

    if (!hienTai) {
      throw new LoiNghiepVu('Không tìm thấy quy trình')
    }

    boPhan = hienTai.bo_phan_giam_sat || 'dieu_duong'
  }

  await chay(
    env,
    `update quy_trinh_ky_thuat
        set ma = ?,
            ten = ?,
            nhom = ?,
            tong_diem_chuan = ?,
            kieu_danh_gia = ?,
            bo_phan_giam_sat = ?,
            active = ?
      where id = ?`,
    ma,
    ten,
    chuoi(p.p_nhom),
    diem,
    kieu,
    boPhan,
    bat(p.p_active),
    id,
  )

  return id
}

export async function xoa_quy_trinh(p, { env, actor }) {
  doiVaiTro(actor, ['admin'])
  const id = idHoacNull(p.p_id)
  const dung = await oDau(env, 'select count(*) from giam_sat where quy_trinh_id = ?', id)
  if (Number(dung) > 0) {
    // Đã có phiếu giám sát -> giữ lại để không hỏng lịch sử
    await chay(env, 'update quy_trinh_ky_thuat set active = 0 where id = ?', id)
    return 'da_an'
  }
  await chay(env, 'delete from quy_trinh_ky_thuat where id = ?', id) // bang_kiem_muc cascade
  return 'da_xoa'
}

/**
 * Thay TOÀN BỘ bảng kiểm của một quy trình.
 * p_muc = [{ma_muc, thu_tu, noi_dung, diem_toi_da, la_nhom, la_muc_quan_trong}, ...]
 */
export async function luu_bang_kiem(p, { env, actor }) {
  doiVaiTro(actor, ['admin', 'phong_dd'])
  const quyTrinhId = idHoacNull(p.p_quy_trinh_id)
  if (quyTrinhId === null) throw new LoiNghiepVu('Chưa chọn quy trình kỹ thuật')

  const daCham = await oDau(env, 'select count(*) from giam_sat where quy_trinh_id = ?', quyTrinhId)
  if (Number(daCham) > 0) {
    throw new LoiNghiepVu(
      'Quy trình này đã có phiếu giám sát. Sửa bảng kiểm sẽ làm sai lệch số liệu cũ — ' +
        'hãy tạo quy trình mới (ví dụ thêm hậu tố /2026).',
    )
  }

  const muc = Array.isArray(p.p_muc) ? p.p_muc : []
  const cauLenh = [['delete from bang_kiem_muc where quy_trinh_id = ?', quyTrinhId]]
  muc.forEach((m, i) => {
    cauLenh.push([
      `insert into bang_kiem_muc
         (quy_trinh_id, ma_muc, thu_tu, noi_dung, diem_toi_da, la_nhom, la_muc_quan_trong)
       values (?, ?, ?, ?, ?, ?, ?)`,
      quyTrinhId,
      chuoi(m.ma_muc),
      Number.isFinite(Number(m.thu_tu)) ? Number(m.thu_tu) : i + 1,
      String(m.noi_dung ?? ''),
      m.diem_toi_da === undefined || m.diem_toi_da === null ? 1 : n0(m.diem_toi_da),
      m.la_nhom ? 1 : 0,
      m.la_muc_quan_trong ? 1 : 0,
    ])
  })

  await loat(env, cauLenh)
  return muc.length
}

/* ─────────────── CHỈ SỐ BÁO CÁO ─────────────── */

export async function luu_chi_so(p, { env, actor }) {
  doiVaiTro(actor, ['admin', 'phong_dd'])
  const id = idHoacNull(p.p_id)
  const ma = String(p.p_ma ?? '').trim().toUpperCase()
  const ten = chuoi(p.p_ten)
  if (!ma) throw new LoiNghiepVu('Thiếu mã chỉ số')
  if (!ten) throw new LoiNghiepVu('Thiếu tên chỉ số')

  const trung = await oDau(env, 'select id from chi_so_bao_cao where ma = ? and id is not ?', ma, id)
  if (trung) throw new LoiNghiepVu(`Mã chỉ số "${ma}" đã có`)

  const kieu = chuoi(p.p_kieu_du_lieu) ?? 'so'
  const thuTu = Math.trunc(n0(p.p_thu_tu))
  if (id === null) {
    const meta = await chay(
      env,
      `insert into chi_so_bao_cao (ma, ten, don_vi_tinh, nhom, kieu_du_lieu, thu_tu, active)
       values (?, ?, ?, ?, ?, ?, ?)`,
      ma, ten, chuoi(p.p_don_vi_tinh), chuoi(p.p_nhom), kieu, thuTu, bat(p.p_active),
    )
    return meta.last_row_id
  }
  await chay(
    env,
    `update chi_so_bao_cao
        set ma = ?, ten = ?, don_vi_tinh = ?, nhom = ?, kieu_du_lieu = ?, thu_tu = ?, active = ?
      where id = ?`,
    ma, ten, chuoi(p.p_don_vi_tinh), chuoi(p.p_nhom), kieu, thuTu, bat(p.p_active), id,
  )
  return id
}

export async function xoa_chi_so(p, { env, actor }) {
  doiVaiTro(actor, ['admin', 'phong_dd'])
  const id = idHoacNull(p.p_id)
  const dung = await oDau(env, 'select count(*) from bao_cao_gia_tri where chi_so_id = ?', id)
  if (Number(dung) > 0) {
    await chay(env, 'update chi_so_bao_cao set active = 0 where id = ?', id)
    return 'da_an'
  }
  await chay(env, 'delete from chi_so_bao_cao where id = ?', id)
  return 'da_xoa'
}

/* ─────────────── CẤU HÌNH BÁO CÁO THEO ĐƠN VỊ ─────────────── */

/** Các loại báo cáo cấu hình được cho từng đơn vị. */
export const CO_BAO_CAO = ['bc_ngay', 'bc_thang', 'bc_dtlt', 'bc_nckh', 'bc_sang_kien',
  'bc_khoa_hoc', 'bc_bai_bao', 'bc_tong_hop']

/**
 * Lưu bảng cấu hình báo cáo. p_rows = [{don_vi_id, bc_ngay, bc_thang, ...}].
 * Client chỉ gửi những dòng thực sự đổi, nên một lần lưu thường vài dòng.
 */
export async function luu_cau_hinh_bao_cao(p, { env, actor }) {
  doiVaiTro(actor, ['admin', 'phong_dd'])
  const rows = Array.isArray(p.p_rows) ? p.p_rows : []
  if (!rows.length) return 0

  const cauLenh = []
  for (const r of rows) {
    const id = idHoacNull(r.don_vi_id)
    if (id === null) throw new LoiNghiepVu('Thiếu mã đơn vị trong cấu hình báo cáo')
    cauLenh.push([
      `update don_vi set ${CO_BAO_CAO.map((c) => `${c} = ?`).join(', ')} where id = ?`,
      ...CO_BAO_CAO.map((c) => (r[c] ? 1 : 0)),
      id,
    ])
  }
  await loat(env, cauLenh)
  return cauLenh.length
}

/** Đơn vị này có phải nộp loại báo cáo đó không — dùng để chặn ghi nhầm. */
/**
 * Chỉ khối lâm sàng (Nội, Ngoại) và cận lâm sàng phải nộp báo cáo ngày/tháng;
 * khối Cơ quan bỏ qua dù có bật trong Cấu hình báo cáo. Dùng với bí danh `d`.
 */
export const DK_PHAI_BAO_CAO = "d.khoi in ('noi', 'ngoai', 'cls')"

/**
 * Chức danh tính vào nhân lực của khoa CLS khi báo cáo: dòng chính KTV/HS và
 * dòng phụ Y sĩ/ĐD làm KTV (khớp bảng cơ cấu nhân lực báo cáo tháng). Ở khối
 * CLS, hành chính trưởng (HCT) chính là KTV trưởng của khoa nên được tính vào
 * dòng chính. Trợ lý, bác sỹ, hồ sơ chưa ghi chức danh... không tính.
 */
export const CHUC_DANH_CLS_CHINH = ['HS', 'HST', 'KTV', 'KTVT', 'HCT']
export const CHUC_DANH_CLS_PHU = ['YS', 'DD', 'DDT']
const DS_CLS = [...CHUC_DANH_CLS_CHINH, ...CHUC_DANH_CLS_PHU].map((x) => `'${x}'`).join(', ')

/**
 * Biểu thức SQL đếm nhân sự đang làm của đơn vị (bí danh `d`) dùng cho báo cáo
 * ngày/tháng. Khoa CLS chỉ đếm các chức danh ở trên.
 */
export const SQL_DEM_NHAN_LUC = `(select count(*) from nhan_su n
  where n.don_vi_id = d.id and n.trang_thai = 'dang_lam'
    and (d.khoi <> 'cls' or coalesce(n.chuc_danh, '') in (${DS_CLS})))`

/** Số nhân lực tính vào báo cáo của một đơn vị. */
export async function demNhanLucBaoCao(env, donViId) {
  return Number(await oDau(env, `select ${SQL_DEM_NHAN_LUC} from don_vi d where d.id = ?`, donViId)) || 0
}

export async function batBuocBaoCao(env, donViId, cot, ten) {
  const bat2 = await oDau(env, `select ${cot} from don_vi where id = ?`, donViId)
  if (!bat2) {
    throw new LoiNghiepVu(
      `Đơn vị này không thuộc diện nộp ${ten}. Bật lại ở Cấu hình → Cấu hình báo cáo.`,
      403,
    )
  }
}

/* ─────────────── CÀI ĐẶT HỆ THỐNG ─────────────── */

export async function luu_cai_dat(p, { env, actor }) {
  doiVaiTro(actor, ['admin'])
  const khoa = chuoi(p.p_khoa)
  if (!khoa) throw new LoiNghiepVu('Thiếu khoá cấu hình')
  await chay(
    env,
    `insert into cai_dat (khoa, gia_tri) values (?, ?)
     on conflict (khoa) do update set gia_tri = excluded.gia_tri`,
    khoa, String(p.p_gia_tri ?? ''),
  )
}

/** Bảng nào đọc được qua /api/danh-muc, và cột dùng để sắp xếp. */
const BANG_DANH_MUC = {
  don_vi: 'ten',
  co_quan_ban_hanh: 'ten',
  quy_trinh_ky_thuat: 'ma',
  chi_so_bao_cao: 'thu_tu',
  cai_dat: 'khoa',
}

export async function docDanhMuc(env, bang, { chiActive = false } = {}) {
  // Tên bảng ghép thẳng vào câu SQL nên PHẢI nằm trong danh sách trắng.
  const cot = Object.prototype.hasOwnProperty.call(BANG_DANH_MUC, bang) && BANG_DANH_MUC[bang]
  if (!cot) throw new LoiNghiepVu('Bảng danh mục không hợp lệ', 404)

  const rows = await tatCa(
    env,
    `select * from ${bang}${chiActive && bang !== 'cai_dat' ? ' where active = 1' : ''}`,
  )
  rows.sort((a, b) =>
    typeof a[cot] === 'number' && typeof b[cot] === 'number'
      ? a[cot] - b[cot]
      : String(a[cot] ?? '').localeCompare(String(b[cot] ?? ''), 'vi', { numeric: true }),
  )

  // SQLite trả 0/1; client mong true/false
  return rows.map((r) => {
    const ra = { ...r }
    for (const k of Object.keys(ra)) {
      if (k === 'active' || k.startsWith('bc_')) ra[k] = Boolean(ra[k])
    }
    return ra
  })
}
