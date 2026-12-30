
 // worker/rpc/giam-sat.js — giám sát quy trình kỹ thuật, 2 cấp.
 // Phân biệt dữ liệu theo bộ phận: Phòng Điều dưỡng / Kiểm soát nhiễm khuẩn.
 //
 // CẤP giám sát KHÔNG do client tự quyết định:
 // server suy ra từ vai trò người tạo.
 //
 // Bộ phận giám sát được xác định từ quy trình kỹ thuật
 // (quy_trinh_ky_thuat.bo_phan_giam_sat), không lưu trùng ở bảng giam_sat.
 
import { tatCa, dongDau, oDau, chay, loat, caiDatSo } from '../lib/db.js'
import { LoiNghiepVu } from '../lib/loi.js'
import { doiVaiTro, laDDTruong, donViLoc, batBuocChuSoHuu } from '../lib/auth.js'
import { TIEN_TO_ANH } from '../lib/tep.js'
import {
  chuoi, n0, idHoacNull, co, lamTron, themNgay, bayGio, sanhVi, sapXep,
} from '../lib/tien-ich.js'

// ── Ảnh minh chứng của từng mục bảng kiểm ──
const DUONG_DAN_ANH = new RegExp(`^/api/tep/${TIEN_TO_ANH}[A-Za-z0-9._-]{1,80}$`)
const SO_ANH_TOI_DA = 6

const BO_PHAN_HOP_LE = ['dieu_duong', 'ksnk']

function kiemTraBoPhan(v) {
  const boPhan = chuoi(v)
  if (boPhan !== null && !BO_PHAN_HOP_LE.includes(boPhan)) {
    throw new LoiNghiepVu('Bộ phận giám sát không hợp lệ')
  }
  return boPhan
}

/** Mảng đường dẫn từ client -> chuỗi JSON để ghi vào CSDL. */
function nenAnh(v) {
  if (!Array.isArray(v)) return null
  const ds = [...new Set(v.map(chuoi).filter((x) => x && DUONG_DAN_ANH.test(x)))]
  return ds.length ? JSON.stringify(ds.slice(0, SO_ANH_TOI_DA)) : null
}

/** Chuỗi JSON trong CSDL -> mảng đường dẫn. */
function moAnh(v) {
  if (!v) return []
  try {
    const ds = JSON.parse(v)
    return Array.isArray(ds) ? ds.filter((x) => typeof x === 'string') : []
  } catch {
    return []
  }
}

/**
 * Điều kiện lọc dùng chung cho danh sách và thống kê.
 * p_bo_phan_giam_sat:
 * - dieu_duong: Phòng Điều dưỡng
 * - ksnk: Kiểm soát nhiễm khuẩn
 * - null: toàn viện
 *
 * ĐD trưởng thấy phiếu của khoa mình, cộng thêm phiếu chính mình đi giám sát chéo.
 */
function boLoc(p, actor, boQuaQuyTrinh = false) {
  const filter = donViLoc(actor, idHoacNull(p.p_don_vi_id))
  const dieu = []
  const tham = []

  if (filter !== null) {
    if (laDDTruong(actor)) {
      dieu.push('(g.don_vi_id = ? or g.nguoi_giam_sat_id = ?)')
      tham.push(filter, actor.id)
    } else {
      dieu.push('g.don_vi_id = ?')
      tham.push(filter)
    }
  }

  const boPhan = kiemTraBoPhan(p.p_bo_phan_giam_sat)
  if (boPhan !== null) {
    dieu.push('q.bo_phan_giam_sat = ?')
    tham.push(boPhan)
  }

  const cap = chuoi(p.p_cap)
  if (cap !== null) {
    dieu.push('g.cap_giam_sat = ?')
    tham.push(cap)
  }

  const qt = idHoacNull(p.p_quy_trinh_id)
if (!boQuaQuyTrinh && qt !== null) {
  dieu.push('g.quy_trinh_id = ?')
  tham.push(qt)
}

  const tu = chuoi(p.p_tu)
  if (tu !== null) {
    dieu.push('g.thoi_gian_gs >= ?')
    tham.push(tu)
  }

  const den = chuoi(p.p_den)
  if (den !== null) {
    // Bao trọn ngày den: mốc chặn là 00:00 ngày hôm sau.
    dieu.push('g.thoi_gian_gs < ?')
    tham.push(themNgay(den, 1))
  }

  return { sql: dieu.length ? `where ${dieu.join(' and ')}` : '', tham }
}

export async function ds_giam_sat(p, { env, actor }) {
  const { sql, tham } = boLoc(p, actor)

  const rows = await tatCa(
    env,
    `select
        g.id,
        g.quy_trinh_id,
        q.ten as ten_quy_trinh,
        q.ma as ma_quy_trinh,
        q.nhom as nhom_quy_trinh,
        q.kieu_danh_gia,
        coalesce(q.bo_phan_giam_sat, 'dieu_duong') as bo_phan_giam_sat,
        g.don_vi_id,
        (d.ma || ' - ' || d.ten) as ten_don_vi,
        g.cap_giam_sat,
        g.nguoi_giam_sat_id,
        u.ho_ten as nguoi_giam_sat,
        coalesce(ns.ho_ten, g.nguoi_duoc_gs) as nguoi_duoc_gs,
        g.thoi_gian_gs,
        g.tong_diem,
        g.diem_toi_da,
        g.ti_le,
        g.ket_qua
       from giam_sat g
       join quy_trinh_ky_thuat q on q.id = g.quy_trinh_id
       join don_vi d on d.id = g.don_vi_id
       left join nguoi_dung u on u.id = g.nguoi_giam_sat_id
       left join nhan_su ns on ns.id = g.nhan_su_id
     ${sql}
      order by g.thoi_gian_gs desc`,
    ...tham,
  )

  return rows
}

export async function chi_tiet_giam_sat(p, { env, actor }) {
  const id = idHoacNull(p.p_id)

  const g = await dongDau(
    env,
    `select
        g.id,
        g.quy_trinh_id,
        q.ten as ten_quy_trinh,
        q.ma as ma_quy_trinh,
        q.nhom as nhom_quy_trinh,
        q.kieu_danh_gia,
        coalesce(q.bo_phan_giam_sat, 'dieu_duong') as bo_phan_giam_sat,
        g.don_vi_id,
        (d.ma || ' - ' || d.ten) as ten_don_vi,
        g.cap_giam_sat,
        g.nguoi_giam_sat_id,
        u.ho_ten as nguoi_giam_sat,
        g.nhan_su_id,
        coalesce(ns.ho_ten, g.nguoi_duoc_gs) as nguoi_duoc_gs,
        g.thoi_gian_gs,
        g.tong_diem,
        g.diem_toi_da,
        g.ti_le,
        g.ket_qua,
        g.ket_luan,
        g.kien_nghi,
        g.chu_ky
       from giam_sat g
       join quy_trinh_ky_thuat q on q.id = g.quy_trinh_id
       join don_vi d on d.id = g.don_vi_id
       left join nguoi_dung u on u.id = g.nguoi_giam_sat_id
       left join nhan_su ns on ns.id = g.nhan_su_id
      where g.id = ?`,
    id,
  )

  if (!g) throw new LoiNghiepVu('Không tìm thấy phiếu giám sát', 404)

  if (
    laDDTruong(actor) &&
    g.don_vi_id !== actor.don_vi_id &&
    g.nguoi_giam_sat_id !== actor.id
  ) {
    throw new LoiNghiepVu('Không có quyền xem phiếu giám sát của đơn vị khác', 403)
  }

  const chiTiet = await tatCa(
    env,
    `select
        m.id as bang_kiem_muc_id,
        m.ma_muc,
        m.thu_tu,
        m.noi_dung,
        m.diem_toi_da,
        m.la_nhom,
        m.la_muc_quan_trong,
        ct.diem_dat,
        ct.dat,
        ct.ghi_chu,
        ct.anh_minh_chung
       from bang_kiem_muc m
       left join giam_sat_chi_tiet ct
         on ct.bang_kiem_muc_id = m.id
        and ct.giam_sat_id = ?
      where m.quy_trinh_id = ?
      order by m.thu_tu`,
    id,
    g.quy_trinh_id,
  )

  return {
    phieu: g,
    chi_tiet: chiTiet.map((m) => ({
      ...m,
      la_nhom: co(m.la_nhom),
      la_muc_quan_trong: co(m.la_muc_quan_trong),
      dat: m.dat === null || m.dat === undefined ? null : co(m.dat),
      anh_minh_chung: moAnh(m.anh_minh_chung),
    })),
  }
}

export async function luu_giam_sat(p, { env, actor }) {
  doiVaiTro(actor, ['admin', 'phong_dd', 'dd_truong'])

  const id = idHoacNull(p.p_id)
  const h = p.p_header || {}

  const quyTrinhId = idHoacNull(h.quy_trinh_id)
  if (quyTrinhId === null) {
    throw new LoiNghiepVu('Chưa chọn quy trình kỹ thuật')
  }

  // ── Cấp giám sát + đơn vị được giám sát ──
  // Sửa: chỉ người tạo hoặc admin được sửa phiếu.
  // Cấp và đơn vị của phiếu được giữ nguyên sau khi tạo.
  // Tạo: cấp được suy ra từ vai trò.
  let cap
  let donVi
  let boPhanCu = null

  if (id !== null) {
    const cu = await dongDau(
      env,
      `select
          g.cap_giam_sat,
          g.don_vi_id,
          g.nguoi_giam_sat_id,
          coalesce(q.bo_phan_giam_sat, 'dieu_duong') as bo_phan_giam_sat
         from giam_sat g
         join quy_trinh_ky_thuat q on q.id = g.quy_trinh_id
        where g.id = ?`,
      id,
    )

    if (!cu) throw new LoiNghiepVu('Không tìm thấy phiếu giám sát', 404)

    batBuocChuSoHuu(actor, cu.nguoi_giam_sat_id, 'sửa phiếu giám sát')

    cap = cu.cap_giam_sat
    donVi = cu.don_vi_id
    boPhanCu = cu.bo_phan_giam_sat
  } else if (laDDTruong(actor)) {
    if (actor.don_vi_id === null) {
      throw new LoiNghiepVu('Tài khoản chưa được gắn đơn vị')
    }

    if (h.cap_giam_sat === 'cheo') {
      cap = 'cheo'
      donVi = idHoacNull(h.don_vi_id)

      if (donVi === null) {
        throw new LoiNghiepVu('Chưa chọn khoa được giám sát chéo')
      }

      if (donVi === actor.don_vi_id) {
        throw new LoiNghiepVu('Giám sát chéo phải chọn khoa khác khoa của mình')
      }
    } else {
      cap = 'don_vi'
      donVi = actor.don_vi_id
    }
  } else {
    cap = 'phong'
    donVi = idHoacNull(h.don_vi_id)

    if (donVi === null) {
      throw new LoiNghiepVu('Chưa chọn khoa được giám sát')
    }
  }

  // Người được giám sát phải thuộc đúng khoa được giám sát.
  const nhanSuId = idHoacNull(h.nhan_su_id)

  if (nhanSuId !== null) {
    const dv = await oDau(
      env,
      'select don_vi_id from nhan_su where id = ?',
      nhanSuId,
    )

    if (dv !== donVi) {
      throw new LoiNghiepVu('Người được giám sát không thuộc khoa được giám sát')
    }
  }

  // Phiếu giám sát quy trình bắt buộc có chữ ký của người giám sát.
  if (!chuoi(h.chu_ky)) {
    throw new LoiNghiepVu('Người giám sát chưa ký phiếu')
  }

  // ── Kiểm tra quy trình và bộ phận ──
  const qt = await dongDau(
    env,
    `select
        id,
        tong_diem_chuan,
        kieu_danh_gia,
        coalesce(bo_phan_giam_sat, 'dieu_duong') as bo_phan_giam_sat
       from quy_trinh_ky_thuat
      where id = ?`,
    quyTrinhId,
  )

  if (!qt) {
    throw new LoiNghiepVu('Quy trình kỹ thuật không tồn tại')
  }

  const boPhanMoi = qt.bo_phan_giam_sat

  if (!BO_PHAN_HOP_LE.includes(boPhanMoi)) {
    throw new LoiNghiepVu('Bộ phận giám sát của quy trình không hợp lệ')
  }

  // Không cho phép sửa phiếu cũ sang quy trình thuộc bộ phận khác.
  // Tránh thay đổi nguồn dữ liệu lịch sử giữa PĐD và KSNK.
  if (id !== null && boPhanCu !== boPhanMoi) {
    throw new LoiNghiepVu(
      'Không thể chuyển phiếu đã tạo sang bộ phận giám sát khác. Hãy giữ nguyên bộ phận của phiếu lịch sử.',
    )
  }

    // ── Chấm điểm ──
  // Chỉ tính các mục lá đã được chọn Đạt hoặc Không đạt.
  // dat = null hoặc undefined: Không áp dụng, không tính điểm.
  const theoTiLeDat = qt.kieu_danh_gia === 'ti_le_dat'
  let diemToiDa = Number(qt.tong_diem_chuan)
  const nguong = await caiDatSo(env, 'nguong_dat_giam_sat', 90)

  const muc = new Map(
    (
      await tatCa(
        env,
        `select id, diem_toi_da, la_nhom, la_muc_quan_trong
           from bang_kiem_muc
          where quy_trinh_id = ?`,
        quyTrinhId,
      )
    ).map((m) => [m.id, m]),
  )

  const cham = (Array.isArray(p.p_chi_tiet) ? p.p_chi_tiet : [])
    .map((c) => ({
      ...c,
      muc: muc.get(idHoacNull(c.bang_kiem_muc_id)),
    }))
    .filter((c) => c.muc && !c.muc.la_nhom)

  // Loại các mục Không áp dụng khỏi phép tính.
  const apDung = cham.filter(
    (c) => c.dat !== null && c.dat !== undefined,
  )

  let tong = 0
  let truotMucQuanTrong = false

  for (const c of apDung) {
    tong += theoTiLeDat
      ? (c.dat ? 1 : 0)
      : Math.min(n0(c.diem_dat), Number(c.muc.diem_toi_da))

    if (c.muc.la_muc_quan_trong && !c.dat) {
      truotMucQuanTrong = true
    }
  }

  // Mẫu số chỉ gồm các mục được áp dụng.
  if (theoTiLeDat) {
    diemToiDa = apDung.length
  } else {
    diemToiDa = apDung.reduce(
      (s, c) => s + Number(c.muc.diem_toi_da),
      0,
    )
  }

  const tiLe = !diemToiDa
    ? 0
    : lamTron((tong / diemToiDa) * 100, 2)

  const ketQua =
    diemToiDa > 0 && tiLe >= nguong && !truotMucQuanTrong
      ? 'dat'
      : 'khong_dat'

  const thoiGian = chuoi(h.thoi_gian_gs)
  let phieuId = id

  if (id === null) {
    const dong = await dongDau(
      env,
      `insert into giam_sat
         (
           quy_trinh_id,
           don_vi_id,
           cap_giam_sat,
           nguoi_giam_sat_id,
           nhan_su_id,
           nguoi_duoc_gs,
           thoi_gian_gs,
           tong_diem,
           diem_toi_da,
           ti_le,
           ket_qua,
           ket_luan,
           kien_nghi,
           chu_ky
         )
       values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       returning id`,
      quyTrinhId,
      donVi,
      cap,
      actor.id,
      nhanSuId,
      chuoi(h.nguoi_duoc_gs),
      thoiGian ?? bayGio(),
      tong,
      diemToiDa,
      tiLe,
      ketQua,
      chuoi(h.ket_luan),
      chuoi(h.kien_nghi),
      chuoi(h.chu_ky),
    )

    phieuId = dong.id
  } else {
    await chay(
      env,
      `update giam_sat set
         quy_trinh_id = ?,
         don_vi_id = ?,
         cap_giam_sat = ?,
         nhan_su_id = ?,
         nguoi_duoc_gs = ?,
         thoi_gian_gs = coalesce(?, thoi_gian_gs),
         tong_diem = ?,
         diem_toi_da = ?,
         ti_le = ?,
         ket_qua = ?,
         ket_luan = ?,
         kien_nghi = ?,
         chu_ky = ?
       where id = ?`,
      quyTrinhId,
      donVi,
      cap,
      nhanSuId,
      chuoi(h.nguoi_duoc_gs),
      thoiGian,
      tong,
      diemToiDa,
      tiLe,
      ketQua,
      chuoi(h.ket_luan),
      chuoi(h.kien_nghi),
      chuoi(h.chu_ky),
      id,
    )
  }

  // Ghi lại chi tiết: xoá cũ + chèn mới trong MỘT lô.
  const cauLenh = [
    ['delete from giam_sat_chi_tiet where giam_sat_id = ?', phieuId],
  ]

  for (const c of cham) {
    cauLenh.push([
      `insert into giam_sat_chi_tiet
         (
           giam_sat_id,
           bang_kiem_muc_id,
           diem_dat,
           dat,
           ghi_chu,
           anh_minh_chung
         )
       values (?, ?, ?, ?, ?, ?)`,
      phieuId,
      c.muc.id,
      Math.min(n0(c.diem_dat), Number(c.muc.diem_toi_da)),
      c.dat === null || c.dat === undefined ? null : (c.dat ? 1 : 0),
      chuoi(c.ghi_chu),
      nenAnh(c.anh_minh_chung),
    ])
  }

  await loat(env, cauLenh)

  return phieuId
}

export async function xoa_giam_sat(p, { env, actor }) {
  doiVaiTro(actor, ['admin', 'phong_dd', 'dd_truong'])

  const id = idHoacNull(p.p_id)

  const cu = await dongDau(
    env,
    'select nguoi_giam_sat_id from giam_sat where id = ?',
    id,
  )

  if (!cu) {
    throw new LoiNghiepVu('Không tìm thấy phiếu giám sát', 404)
  }

  batBuocChuSoHuu(actor, cu.nguoi_giam_sat_id, 'xoá phiếu giám sát')

  await chay(env, 'delete from giam_sat where id = ?', id)
}

/**
 * Thống kê giám sát:
 * - Tổng hợp toàn viện hoặc theo bộ phận.
 * - Tách riêng Phòng Điều dưỡng và KSNK.
 * - Vẫn phân tích theo cấp, quy trình, đơn vị và mục chưa đạt.
 */
export async function thong_ke_giam_sat(p, { env, actor }) {
 const { sql, tham } = boLoc(p, actor)
const {
  sql: sqlDanhSach,
  tham: thamDanhSach,
} = boLoc(p, actor, true)

  const DEM = `count(*) as so_phieu,
    sum(case when g.ket_qua = 'dat' then 1 else 0 end) as so_dat,
    avg(g.ti_le) as diem_tb`

  const NGUON = `from giam_sat g
    join quy_trinh_ky_thuat q on q.id = g.quy_trinh_id
    join don_vi d on d.id = g.don_vi_id`

  const tiLeDat = (r) =>
    Number(r.so_phieu) === 0
      ? null
      : lamTron(
          (Number(r.so_dat) / Number(r.so_phieu)) * 100,
          1,
        )

  const tong = await dongDau(
    env,
    `select ${DEM} ${NGUON} ${sql}`,
    ...tham,
  )

  const theoBoPhan = await tatCa(
    env,
    `select
        coalesce(q.bo_phan_giam_sat, 'dieu_duong') as bo_phan_giam_sat,
        ${DEM}
       ${NGUON}
       ${sql}
       group by coalesce(q.bo_phan_giam_sat, 'dieu_duong')`,
    ...tham,
  )

  const theoCap = await tatCa(
    env,
    `select g.cap_giam_sat, ${DEM}
       ${NGUON}
       ${sql}
       group by g.cap_giam_sat`,
    ...tham,
  )

    const theoQuyTrinh = await tatCa(
    env,
    `select
        coalesce(q.bo_phan_giam_sat, 'dieu_duong') as bo_phan_giam_sat,
        q.ma,
        q.ten,
        ${DEM}
       ${NGUON}
       ${sql}
       group by
        coalesce(q.bo_phan_giam_sat, 'dieu_duong'),
        q.ma,
        q.ten`,
    ...tham,
  )
  // Danh sách quy trình dùng cho bộ lọc.
  // Không áp dụng điều kiện lọc theo chính quy trình đang chọn.
  const danhSachQuyTrinh = await tatCa(
    env,
    `select distinct
        q.id,
        q.ma,
        q.ten,
        coalesce(q.bo_phan_giam_sat, 'dieu_duong') as bo_phan_giam_sat
       ${NGUON}
       ${sqlDanhSach}
       order by q.ma, q.ten`,
    ...thamDanhSach,
  )
  const theoDonVi = await tatCa(
    env,
    `select d.ma, d.ten, ${DEM}
       ${NGUON}
       ${sql}
       group by d.ma, d.ten`,
    ...tham,
  )

  const mucHaySai = await tatCa(
    env,
    `select
        coalesce(q.bo_phan_giam_sat, 'dieu_duong') as bo_phan_giam_sat,
        m.ma_muc,
        m.noi_dung,
        q.ten as quy_trinh,
        count(*) as so_lan_khong_dat
       from giam_sat_chi_tiet ct
       join giam_sat g on g.id = ct.giam_sat_id
       join quy_trinh_ky_thuat q on q.id = g.quy_trinh_id
       join don_vi d on d.id = g.don_vi_id
       join bang_kiem_muc m on m.id = ct.bang_kiem_muc_id
     ${sql}${sql ? ' and' : 'where'} ct.dat = 0
      group by
        coalesce(q.bo_phan_giam_sat, 'dieu_duong'),
        m.ma_muc,
        m.noi_dung,
        q.ten
      order by count(*) desc
      limit 10`,
    ...tham,
  )

    return {
    danh_sach_quy_trinh: danhSachQuyTrinh.map((r) => ({
      id: Number(r.id),
      ma: r.ma,
      ten: r.ten,
      bo_phan_giam_sat: r.bo_phan_giam_sat,
    })),

    tong_so: Number(tong?.so_phieu ?? 0),
    so_dat: Number(tong?.so_dat ?? 0),
    ti_le_dat: tong ? tiLeDat(tong) : null,
    diem_tb: lamTron(tong?.diem_tb, 1),

    theo_bo_phan: theoBoPhan
      .sort((a, b) =>
        sanhVi(a.bo_phan_giam_sat, b.bo_phan_giam_sat),
      )
      .map((r) => ({
        bo_phan_giam_sat: r.bo_phan_giam_sat,
        so_phieu: Number(r.so_phieu),
        so_dat: Number(r.so_dat),
        ti_le_dat: tiLeDat(r),
        diem_tb: lamTron(r.diem_tb, 1),
      })),

    theo_cap: theoCap
      .sort((a, b) => sanhVi(a.cap_giam_sat, b.cap_giam_sat))
      .map((r) => ({
        cap_giam_sat: r.cap_giam_sat,
        so_phieu: Number(r.so_phieu),
        so_dat: Number(r.so_dat),
        ti_le_dat: tiLeDat(r),
        diem_tb: lamTron(r.diem_tb, 1),
      })),

    theo_quy_trinh: sapXep(
      theoQuyTrinh,
      (r) => `${r.bo_phan_giam_sat}-${r.ma}`,
    ).map((r) => ({
      bo_phan_giam_sat: r.bo_phan_giam_sat,
      ma: r.ma,
      ten: r.ten,
      so_phieu: Number(r.so_phieu),
      so_dat: Number(r.so_dat),
      ti_le_dat: tiLeDat(r),
      diem_tb: lamTron(r.diem_tb, 1),
    })),

    theo_don_vi: sapXep(
      theoDonVi,
      (r) => r.ma || r.ten,
    ).map((r) => ({
      ten: r.ma ? `${r.ma} - ${r.ten}` : r.ten,
      so_phieu: Number(r.so_phieu),
      so_dat: Number(r.so_dat),
      ti_le_dat: tiLeDat(r),
      diem_tb: lamTron(r.diem_tb, 1),
    })),

    muc_hay_sai: mucHaySai.map((r) => ({
      ...r,
      so_lan_khong_dat: Number(r.so_lan_khong_dat),
    })),
  }
}
