// worker/rpc/ve-sinh-tay.js — giám sát tuân thủ vệ sinh tay (WHO 5 thời điểm), 2 cấp.
//
// Cùng mô hình phân quyền / 2 cấp như giám sát quy trình kỹ thuật (giam-sat.js):
// cấp giám sát KHÔNG do client chọn mà server suy ra từ vai trò người tạo.
// Khác biệt: chấm theo CƠ HỘI (đạt / không đạt / không áp dụng) chứ không theo điểm.
import { tatCa, dongDau, oDau, chay, loat, caiDatSo } from '../lib/db.js'
import { LoiNghiepVu } from '../lib/loi.js'
import { doiVaiTro, laDDTruong, donViLoc, batBuocChuSoHuu } from '../lib/auth.js'
import { chuoi, idHoacNull, lamTron, themNgay, bayGio, sanhVi, sapXep } from '../lib/tien-ich.js'
import { THOI_DIEM_VST, LA_CO_HOI } from '../../chung/ve-sinh-tay.js'

const KET_QUA_HOP_LE = new Set(['dat', 'khong_dat', 'khong_ap_dung'])
const SO_THOI_DIEM = THOI_DIEM_VST.length

/**
 * Điều kiện lọc dùng chung cho danh sách và thống kê (giống boLoc của giám sát).
 * ĐD trưởng thấy phiếu khoa mình + phiếu chính mình đi giám sát chéo.
 */
function boLoc(p, actor) {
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
  const cap = chuoi(p.p_cap)
  if (cap !== null) {
    dieu.push('g.cap_giam_sat = ?')
    tham.push(cap)
  }
  const doiTuong = chuoi(p.p_doi_tuong)
  if (doiTuong !== null) {
    dieu.push('g.doi_tuong = ?')
    tham.push(doiTuong)
  }
  const tu = chuoi(p.p_tu)
  if (tu !== null) {
    dieu.push('g.thoi_gian_gs >= ?')
    tham.push(tu)
  }
  const den = chuoi(p.p_den)
  if (den !== null) {
    dieu.push('g.thoi_gian_gs < ?')
    tham.push(themNgay(den, 1))
  }

  return { sql: dieu.length ? `where ${dieu.join(' and ')}` : '', tham }
}

export async function ds_vst(p, { env, actor }) {
  const { sql, tham } = boLoc(p, actor)
  return tatCa(
    env,
    `select g.id, g.don_vi_id, (d.ma || ' - ' || d.ten) as ten_don_vi, g.cap_giam_sat,
            g.nguoi_giam_sat_id, coalesce(g.nguoi_giam_sat_ten, u.ho_ten) as nguoi_giam_sat,
            g.doi_tuong, coalesce(ns.ho_ten, g.nguoi_duoc_gs) as nguoi_duoc_gs,
            g.thoi_gian_gs, g.so_co_hoi, g.so_dat, g.ti_le, g.ket_qua
       from vst_phieu g
       join don_vi d on d.id = g.don_vi_id
       left join nguoi_dung u on u.id = g.nguoi_giam_sat_id
       left join nhan_su ns on ns.id = g.nhan_su_id
     ${sql}
      order by g.thoi_gian_gs desc`,
    ...tham,
  )
}

export async function chi_tiet_vst(p, { env, actor }) {
  const id = idHoacNull(p.p_id)
  const g = await dongDau(
    env,
    `select g.id, g.don_vi_id, (d.ma || ' - ' || d.ten) as ten_don_vi, g.cap_giam_sat,
            g.nguoi_giam_sat_id, coalesce(g.nguoi_giam_sat_ten, u.ho_ten) as nguoi_giam_sat,
            g.nhan_su_id, g.doi_tuong, coalesce(ns.ho_ten, g.nguoi_duoc_gs) as nguoi_duoc_gs,
            g.thoi_gian_gs, g.so_co_hoi, g.so_dat, g.ti_le, g.ket_qua, g.ghi_chu, g.chu_ky
       from vst_phieu g
       join don_vi d on d.id = g.don_vi_id
       left join nguoi_dung u on u.id = g.nguoi_giam_sat_id
       left join nhan_su ns on ns.id = g.nhan_su_id
      where g.id = ?`,
    id,
  )
  if (!g) throw new LoiNghiepVu('Không tìm thấy phiếu giám sát vệ sinh tay', 404)

  if (laDDTruong(actor) && g.don_vi_id !== actor.don_vi_id && g.nguoi_giam_sat_id !== actor.id) {
    throw new LoiNghiepVu('Không có quyền xem phiếu của đơn vị khác', 403)
  }

  const rows = await tatCa(
    env, 'select thoi_diem, ket_qua, ghi_chu from vst_chi_tiet where phieu_id = ?', id,
  )
  const theo = new Map(rows.map((r) => [r.thoi_diem, r]))
  // Luôn trả đủ 5 thời điểm; mốc chưa lưu coi như "không áp dụng".
  const chiTiet = THOI_DIEM_VST.map((t) => ({
    thoi_diem: t.so,
    ten: t.ten,
    ket_qua: theo.get(t.so)?.ket_qua || 'khong_ap_dung',
    ghi_chu: theo.get(t.so)?.ghi_chu || null,
  }))

  return { phieu: g, chi_tiet: chiTiet }
}

export async function luu_vst(p, { env, actor }) {
  doiVaiTro(actor, ['admin', 'phong_dd', 'dd_truong'])
  const id = idHoacNull(p.p_id)
  const h = p.p_header || {}

  // ── Cấp giám sát + đơn vị được giám sát (y hệt luu_giam_sat) ──
  let cap
  let donVi
  if (id !== null) {
    const cu = await dongDau(
      env, 'select cap_giam_sat, don_vi_id, nguoi_giam_sat_id from vst_phieu where id = ?', id,
    )
    if (!cu) throw new LoiNghiepVu('Không tìm thấy phiếu giám sát vệ sinh tay', 404)
    batBuocChuSoHuu(actor, cu.nguoi_giam_sat_id, 'sửa phiếu giám sát')
    cap = cu.cap_giam_sat
    donVi = cu.don_vi_id
  } else if (laDDTruong(actor)) {
    if (actor.don_vi_id === null) throw new LoiNghiepVu('Tài khoản chưa được gắn đơn vị')
    if (h.cap_giam_sat === 'cheo') {
      cap = 'cheo'
      donVi = idHoacNull(h.don_vi_id)
      if (donVi === null) throw new LoiNghiepVu('Chưa chọn khoa được giám sát chéo')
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
    if (donVi === null) throw new LoiNghiepVu('Chưa chọn khoa được giám sát')
  }

  // Người được giám sát (nếu chọn từ hồ sơ) phải thuộc đúng khoa được giám sát
  const nhanSuId = idHoacNull(h.nhan_su_id)
  if (nhanSuId !== null) {
    const dv = await oDau(env, 'select don_vi_id from nhan_su where id = ?', nhanSuId)
    if (dv !== donVi) throw new LoiNghiepVu('Người được giám sát không thuộc khoa được giám sát')
  }

  // ── Chấm theo cơ hội ──
  const cham = (Array.isArray(p.p_chi_tiet) ? p.p_chi_tiet : [])
    .map((c) => ({ thoi_diem: idHoacNull(c.thoi_diem), ket_qua: chuoi(c.ket_qua), ghi_chu: chuoi(c.ghi_chu) }))
    .filter((c) => c.thoi_diem >= 1 && c.thoi_diem <= SO_THOI_DIEM && KET_QUA_HOP_LE.has(c.ket_qua))

  const soCoHoi = cham.filter((c) => LA_CO_HOI(c.ket_qua)).length
  const soDat = cham.filter((c) => c.ket_qua === 'dat').length
  const tiLe = soCoHoi ? lamTron((soDat / soCoHoi) * 100, 2) : null
  const nguong = await caiDatSo(env, 'nguong_dat_giam_sat', 90)
  const ketQua = tiLe === null ? null : tiLe >= nguong ? 'dat' : 'khong_dat'

  const thoiGian = chuoi(h.thoi_gian_gs)
  let phieuId = id

  if (id === null) {
    const dong = await dongDau(
      env,
      `insert into vst_phieu
         (don_vi_id, cap_giam_sat, nguoi_giam_sat_id, nhan_su_id, doi_tuong, nguoi_duoc_gs,
          thoi_gian_gs, so_co_hoi, so_dat, ti_le, ket_qua, ghi_chu, chu_ky)
       values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       returning id`,
      donVi, cap, actor.id, nhanSuId, chuoi(h.doi_tuong), chuoi(h.nguoi_duoc_gs),
      thoiGian ?? bayGio(), soCoHoi, soDat, tiLe, ketQua, chuoi(h.ghi_chu), chuoi(h.chu_ky),
    )
    phieuId = dong.id
  } else {
    await chay(
      env,
      `update vst_phieu set
         don_vi_id = ?, cap_giam_sat = ?, nhan_su_id = ?, doi_tuong = ?, nguoi_duoc_gs = ?,
         thoi_gian_gs = coalesce(?, thoi_gian_gs), so_co_hoi = ?, so_dat = ?, ti_le = ?,
         ket_qua = ?, ghi_chu = ?, chu_ky = ?
       where id = ?`,
      donVi, cap, nhanSuId, chuoi(h.doi_tuong), chuoi(h.nguoi_duoc_gs),
      thoiGian, soCoHoi, soDat, tiLe, ketQua, chuoi(h.ghi_chu), chuoi(h.chu_ky), id,
    )
  }

  // Ghi lại chi tiết 5 thời điểm trong MỘT lô, không bao giờ dở dang
  const cauLenh = [['delete from vst_chi_tiet where phieu_id = ?', phieuId]]
  for (const c of cham) {
    cauLenh.push([
      'insert into vst_chi_tiet (phieu_id, thoi_diem, ket_qua, ghi_chu) values (?, ?, ?, ?)',
      phieuId, c.thoi_diem, c.ket_qua, c.ghi_chu,
    ])
  }
  await loat(env, cauLenh)

  return phieuId
}

export async function xoa_vst(p, { env, actor }) {
  doiVaiTro(actor, ['admin', 'phong_dd', 'dd_truong'])
  const id = idHoacNull(p.p_id)
  const cu = await dongDau(env, 'select nguoi_giam_sat_id from vst_phieu where id = ?', id)
  if (!cu) throw new LoiNghiepVu('Không tìm thấy phiếu giám sát vệ sinh tay', 404)
  batBuocChuSoHuu(actor, cu.nguoi_giam_sat_id, 'xoá phiếu giám sát')
  await chay(env, 'delete from vst_phieu where id = ?', id) // chi_tiet cascade
}

/** Thống kê tuân thủ: tách theo cấp, đơn vị, đối tượng, thời điểm. */
export async function thong_ke_vst(p, { env, actor }) {
  const { sql, tham } = boLoc(p, actor)

  // Cơ hội / đạt cộng dồn ở cấp phiếu.
  const DEM = `count(*) as so_phieu,
    coalesce(sum(g.so_co_hoi), 0) as co_hoi,
    coalesce(sum(g.so_dat), 0) as dat`
  const NGUON = 'from vst_phieu g join don_vi d on d.id = g.don_vi_id'

  const tiLe = (r) => (Number(r.co_hoi) === 0 ? null : lamTron((Number(r.dat) / Number(r.co_hoi)) * 100, 1))

  const tong = await dongDau(env, `select ${DEM} ${NGUON} ${sql}`, ...tham)
  const theoCap = await tatCa(
    env, `select g.cap_giam_sat, ${DEM} ${NGUON} ${sql} group by g.cap_giam_sat`, ...tham,
  )
  const theoDonVi = await tatCa(
    env, `select d.ma, d.ten, ${DEM} ${NGUON} ${sql} group by d.ma, d.ten`, ...tham,
  )
  const theoDoiTuong = await tatCa(
    env, `select g.doi_tuong, ${DEM} ${NGUON} ${sql} group by g.doi_tuong`, ...tham,
  )

  // Tuân thủ theo từng thời điểm: join sang chi tiết.
  const NGUON_CT = `from vst_chi_tiet ct join vst_phieu g on g.id = ct.phieu_id
    join don_vi d on d.id = g.don_vi_id`
  const theoThoiDiem = await tatCa(
    env,
    `select ct.thoi_diem,
            sum(case when ct.ket_qua in ('dat','khong_dat') then 1 else 0 end) as co_hoi,
            sum(case when ct.ket_qua = 'dat' then 1 else 0 end) as dat
       ${NGUON_CT} ${sql}
      group by ct.thoi_diem order by ct.thoi_diem`,
    ...tham,
  )

  return {
    tong_so: Number(tong?.so_phieu ?? 0),
    co_hoi: Number(tong?.co_hoi ?? 0),
    dat: Number(tong?.dat ?? 0),
    ti_le_tuan_thu: tong ? tiLe(tong) : null,
    theo_cap: theoCap
      .sort((a, b) => sanhVi(a.cap_giam_sat, b.cap_giam_sat))
      .map((r) => ({
        cap_giam_sat: r.cap_giam_sat,
        so_phieu: Number(r.so_phieu),
        co_hoi: Number(r.co_hoi),
        dat: Number(r.dat),
        ti_le_tuan_thu: tiLe(r),
      })),
    theo_don_vi: sapXep(theoDonVi, (r) => r.ma || r.ten).map((r) => ({
      ten: r.ma ? `${r.ma} - ${r.ten}` : r.ten,
      so_phieu: Number(r.so_phieu),
      co_hoi: Number(r.co_hoi),
      dat: Number(r.dat),
      ti_le_tuan_thu: tiLe(r),
    })),
    theo_doi_tuong: theoDoiTuong.map((r) => ({
      doi_tuong: r.doi_tuong,
      so_phieu: Number(r.so_phieu),
      co_hoi: Number(r.co_hoi),
      dat: Number(r.dat),
      ti_le_tuan_thu: tiLe(r),
    })),
    theo_thoi_diem: theoThoiDiem.map((r) => ({
      thoi_diem: Number(r.thoi_diem),
      co_hoi: Number(r.co_hoi),
      dat: Number(r.dat),
      ti_le_tuan_thu: Number(r.co_hoi) === 0 ? null : lamTron((Number(r.dat) / Number(r.co_hoi)) * 100, 1),
    })),
  }
}
