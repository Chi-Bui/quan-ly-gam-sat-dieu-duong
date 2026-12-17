// worker/rpc/dashboard.js — một lời gọi trả về toàn bộ thẻ số liệu, biểu đồ và
// cảnh báo của trang chủ. Giữ nguyên cấu trúc JSON của hàm `dashboard` cũ để
// DashboardPage.jsx không phải sửa.
import { tatCa, dongDau, oDau, caiDatSo, caiDatNhieu } from '../lib/db.js'
import {
  n0, lamTron, homNay, themNgay, soNgay, dauThang, dauThangSau, sapXep, laNgayBaoCao,
} from '../lib/tien-ich.js'
import { DK_PHAI_BAO_CAO } from './danh-muc.js'

export async function dashboard(p, { env, actor }) {
  const thang = Number(p.p_thang)
  const nam = Number(p.p_nam)

  // Chế độ "Tất cả": bỏ giới hạn kỳ cho những con số tính theo KHOẢNG THỜI GIAN
  // (giám sát, văn bản, biểu đồ). Riêng báo cáo tháng thì bản chất gắn với đúng
  // một kỳ nên vẫn tính theo thang/nam client gửi lên — chỗ gọi tự ghi rõ kỳ nào.
  const tatCaKy = Boolean(p.p_tat_ca)
  const tu = tatCaKy ? '0000-01-01' : dauThang(nam, thang)
  const den = tatCaKy ? '9999-12-31' : dauThangSau(nam, thang)

  // ĐD trưởng chỉ thấy số liệu khoa mình; vai trò khác xem toàn viện
  const scope = actor.vai_tro === 'dd_truong' ? actor.don_vi_id : null
  const nguong = await caiDatSo(env, 'nguong_dat_giam_sat', 90)
  const ngay = homNay()

  const cd = await caiDatNhieu(env, [
    'so_ngay_canh_bao_cchn', 'so_ngay_canh_bao_hd',
    'so_ngay_canh_bao_hoc_viec', 'so_ngay_canh_bao_thu_viec',
    'han_nop_bao_cao_thang_tu', 'han_nop_bao_cao_thang_den',
    'bao_cao_ngay_thu', 'bao_cao_ngay_nghi_le', 'bao_cao_ngay_le_tu_dong',
  ])
  const soNgayCd = (khoa, macDinh) => {
    const n = Number(cd[khoa])
    return Number.isFinite(n) ? Math.trunc(n) : macDinh
  }
  const ngayCchn = soNgayCd('so_ngay_canh_bao_cchn', 90)

  /** Thêm điều kiện "chỉ khoa mình" khi cần. */
  const trongScope = (cot) => (scope === null ? '' : ` and ${cot} = ?`)
  const thamScope = scope === null ? [] : [scope]

  // Scope RIÊNG cho các thẻ giám sát: đồng bộ với module Giám sát/VST — ĐD trưởng
  // thấy phiếu khoa mình CỘNG THÊM phiếu chính mình đi giám sát chéo khoa khác.
  const scopeGs = (cotDv, cotNguoi) =>
    scope === null ? '' : ` and (${cotDv} = ? or ${cotNguoi} = ?)`
  const thamScopeGs = scope === null ? [] : [scope, actor.id]

  return {
    pham_vi: scope === null ? 'toan_vien' : 'don_vi',
    tat_ca_ky: tatCaKy,
    nguong_dat: nguong,
    nhan_su: await thongKeNhanSu(env, scope, ngay, ngayCchn),

    van_ban_trong_thang: Number(
      await oDau(env, 'select count(*) from van_ban where created_at >= ? and created_at < ?', tu, den),
    ),

    giam_sat: await thongKeGiamSat(env, tu, den, scopeGs('don_vi_id', 'nguoi_giam_sat_id'), thamScopeGs),
    ve_sinh_tay: await thongKeVeSinhTay(env, tu, den, scopeGs('don_vi_id', 'nguoi_giam_sat_id'), thamScopeGs),

    // Thẻ "Đơn vị đã nộp báo cáo ngày": tính cho NGÀY HÔM NAY, chỉ đếm đơn vị
    // được cấu hình phải nộp. `la_ngay_bao_cao` cho biết hôm nay có nằm trong
    // quy định (thứ trong tuần, trừ ngày nghỉ lễ) hay không.
    bao_cao_ngay: {
      ...(await dongDau(
        env,
        `select ? as ngay, count(*) as tong_don_vi, count(b.id) as da_nop
           from don_vi d
           left join bao_cao_ngay b on b.don_vi_id = d.id and b.ngay = ?
          where d.active = 1 and d.bc_ngay = 1 and ${DK_PHAI_BAO_CAO}${trongScope('d.id')}`,
        ngay, ngay, ...thamScope,
      )),
      la_ngay_bao_cao: laNgayBaoCao(
        ngay, cd.bao_cao_ngay_thu, cd.bao_cao_ngay_nghi_le,
        cd.bao_cao_ngay_le_tu_dong !== '0',
      ),
    },

    // Hạn nộp báo cáo tháng: ngày trong THÁNG KẾ TIẾP của kỳ đang xem
    han_nop: {
      tu: soNgayCd('han_nop_bao_cao_thang_tu', 1),
      den: soNgayCd('han_nop_bao_cao_thang_den', 5),
    },

    bao_cao: await dongDau(
      env,
      `select count(*) as tong_don_vi,
              sum(case when coalesce(b.trang_thai,'chua_tao') in ('da_nop','da_duyet')
                       then 1 else 0 end) as da_nop,
              sum(case when b.trang_thai = 'da_duyet' then 1 else 0 end) as da_duyet,
              sum(case when coalesce(b.trang_thai,'chua_tao') in ('chua_tao','nhap','tra_lai')
                       then 1 else 0 end) as chua_nop
         from don_vi d
         left join bao_cao_thang b on b.don_vi_id = d.id and b.thang = ? and b.nam = ?
        where d.active = 1 and d.bc_thang = 1 and ${DK_PHAI_BAO_CAO}${trongScope('d.id')}`,
      thang, nam, ...thamScope,
    ),

    cb_cchn: await canhBaoCchn(env, scope, ngay, ngayCchn),
    cb_hop_dong: await canhBaoHopDong(env, scope, ngay, {
      hd: soNgayCd('so_ngay_canh_bao_hd', 30),
      hoc_viec: soNgayCd('so_ngay_canh_bao_hoc_viec', 30),
      thu_viec: soNgayCd('so_ngay_canh_bao_thu_viec', 30),
    }),
    cb_chua_nop: await canhBaoChuaNop(env, scope, thang, nam),
    cb_ti_le_thap: await canhBaoTiLeThap(env, tu, den, scopeGs('g.don_vi_id', 'g.nguoi_giam_sat_id'), thamScopeGs, nguong),
    xu_huong_tuan: await xuHuongTuan(env, tu, den, scopeGs('don_vi_id', 'nguoi_giam_sat_id'), thamScopeGs, tatCaKy),
    phan_loai_giam_sat: await phanLoaiGiamSat(env, tu, den, scopeGs('g.don_vi_id', 'g.nguoi_giam_sat_id'), thamScopeGs),
  }
}

/* ─────────────── nhân lực (thẻ + biểu đồ) ─────────────── */

async function thongKeNhanSu(env, scope, ngay, ngayCchn) {
  const dieu = `where trang_thai = 'dang_lam'${scope === null ? '' : ' and don_vi_id = ?'}`
  const tham = scope === null ? [] : [scope]
  const hetHan = themNgay(ngay, ngayCchn)

  const t = await dongDau(
    env,
    `select count(*) as tong,
       sum(case when lower(gioi_tinh) = 'nam' then 1 else 0 end) as gt_nam,
       sum(case when lower(gioi_tinh) in ('nữ','nu') then 1 else 0 end) as gt_nu,
       sum(case when gioi_tinh is null
                  or lower(gioi_tinh) not in ('nam','nữ','nu') then 1 else 0 end) as gt_khac,
       sum(case when loai = 'chinh_thuc' then 1 else 0 end) as l_chinh_thuc,
       sum(case when loai = 'hoc_viec'   then 1 else 0 end) as l_hoc_viec,
       sum(case when loai = 'thu_viec'   then 1 else 0 end) as l_thu_viec,
       sum(case when loai is null
                  or loai not in ('chinh_thuc','hoc_viec','thu_viec') then 1 else 0 end) as l_khac,
       sum(case when doi_tuong = 'quan' then 1 else 0 end) as dt_quan,
       sum(case when doi_tuong = 'ldhd' then 1 else 0 end) as dt_ldhd,
       sum(case when doi_tuong is null
                  or doi_tuong not in ('quan','ldhd') then 1 else 0 end) as dt_khac,
       sum(case when coalesce(so_cchn, '') <> '' then 1 else 0 end) as cchn_da_co,
       sum(case when coalesce(so_cchn, '') =  '' then 1 else 0 end) as cchn_chua_co,
       sum(case when han_cchn is not null and han_cchn >= ? and han_cchn <= ?
                then 1 else 0 end) as cchn_sap_het,
       sum(case when han_cchn is not null and han_cchn < ? then 1 else 0 end) as cchn_het_han
     from nhan_su ${dieu}`,
    ngay, hetHan, ngay, ...tham,
  )

  const theoTrinhDo = await tatCa(
    env,
    `select coalesce(trinh_do, 'khac') as trinh_do, count(*) as sl
       from nhan_su ${dieu} group by coalesce(trinh_do, 'khac')`,
    ...tham,
  )

  return {
    tong: Number(t?.tong ?? 0),
    theo_trinh_do: Object.fromEntries(theoTrinhDo.map((r) => [r.trinh_do, Number(r.sl)])),
    gioi_tinh: { nam: n0(t?.gt_nam), nu: n0(t?.gt_nu), khac: n0(t?.gt_khac) },
    loai: {
      chinh_thuc: n0(t?.l_chinh_thuc),
      hoc_viec: n0(t?.l_hoc_viec),
      thu_viec: n0(t?.l_thu_viec),
      khac: n0(t?.l_khac),
    },
    doi_tuong: { quan: n0(t?.dt_quan), ldhd: n0(t?.dt_ldhd), khac: n0(t?.dt_khac) },
    cchn: {
      da_co: n0(t?.cchn_da_co),
      chua_co: n0(t?.cchn_chua_co),
      sap_het: n0(t?.cchn_sap_het),
      het_han: n0(t?.cchn_het_han),
      so_ngay_canh_bao: ngayCchn,
    },
  }
}

/* ─────────────── giám sát trong kỳ ─────────────── */

const tiLeDat = (dat, tong) =>
  Number(tong) === 0 ? null : lamTron((Number(dat) / Number(tong)) * 100, 1)

async function thongKeGiamSat(env, tu, den, scopeSql, thamScope) {
  const dieu = `where thoi_gian_gs >= ? and thoi_gian_gs < ?${scopeSql}`
  const tham = [tu, den, ...thamScope]

  const t = await dongDau(
    env,
    `select count(*) as tong_so, sum(case when ket_qua = 'dat' then 1 else 0 end) as so_dat
       from giam_sat ${dieu}`,
    ...tham,
  )
  const theoCap = await tatCa(
    env,
    `select cap_giam_sat, count(*) as so_phieu,
            sum(case when ket_qua = 'dat' then 1 else 0 end) as so_dat
       from giam_sat ${dieu} group by cap_giam_sat`,
    ...tham,
  )

  return {
    tong_so: Number(t?.tong_so ?? 0),
    ti_le_dat: tiLeDat(t?.so_dat ?? 0, t?.tong_so ?? 0),
    theo_cap: sapXep(
      theoCap.map((r) => ({
        cap_giam_sat: r.cap_giam_sat,
        so_phieu: Number(r.so_phieu),
        ti_le_dat: tiLeDat(r.so_dat, r.so_phieu),
      })),
      (r) => r.cap_giam_sat,
    ),
  }
}

/* ─────────────── giám sát vệ sinh tay trong kỳ ─────────────── */

async function thongKeVeSinhTay(env, tu, den, scopeSql, thamScope) {
  const dieu = `where thoi_gian_gs >= ? and thoi_gian_gs < ?${scopeSql}`
  const tham = [tu, den, ...thamScope]

  const t = await dongDau(
    env,
    `select count(*) as tong_so,
            coalesce(sum(so_co_hoi), 0) as co_hoi,
            coalesce(sum(so_dat), 0) as dat
       from vst_phieu ${dieu}`,
    ...tham,
  )
  const theoCap = await tatCa(
    env,
    `select cap_giam_sat, count(*) as so_phieu,
            coalesce(sum(so_co_hoi), 0) as co_hoi,
            coalesce(sum(so_dat), 0) as dat
       from vst_phieu ${dieu} group by cap_giam_sat`,
    ...tham,
  )

  return {
    tong_so: Number(t?.tong_so ?? 0),
    co_hoi: Number(t?.co_hoi ?? 0),
    dat: Number(t?.dat ?? 0),
    // Tỉ lệ tuân thủ = số cơ hội ĐẠT / tổng số CƠ HỘI (khác giám sát: đạt/số phiếu)
    ti_le_tuan_thu: tiLeDat(t?.dat ?? 0, t?.co_hoi ?? 0),
    theo_cap: sapXep(
      theoCap.map((r) => ({
        cap_giam_sat: r.cap_giam_sat,
        so_phieu: Number(r.so_phieu),
        co_hoi: Number(r.co_hoi),
        ti_le_tuan_thu: tiLeDat(r.dat, r.co_hoi),
      })),
      (r) => r.cap_giam_sat,
    ),
  }
}

/* ─────────────── cảnh báo ─────────────── */

async function canhBaoCchn(env, scope, ngay, ngayCchn) {
  const rows = await tatCa(
    env,
    `select n.ho_ten, (d.ma || ' - ' || d.ten) as ten_don_vi, n.so_cchn, n.han_cchn
       from nhan_su n join don_vi d on d.id = n.don_vi_id
      where n.trang_thai = 'dang_lam' and n.han_cchn is not null and n.han_cchn <= ?
        ${scope === null ? '' : 'and n.don_vi_id = ?'}
      order by n.han_cchn
      limit 20`,
    themNgay(ngay, ngayCchn), ...(scope === null ? [] : [scope]),
  )
  return rows.map((r) => ({ ...r, con_lai: soNgay(ngay, r.han_cchn) }))
}

/**
 * Mốc thời gian nhân sự sắp/đã hết hạn: hợp đồng LĐHĐ, học việc, thử việc.
 * Mỗi loại có ngưỡng cảnh báo riêng trong Cấu hình → Tham số hệ thống.
 */
async function canhBaoHopDong(env, scope, ngay, nguong) {
  const LOAI = [
    { ma: 'hd', cot: 'hd_het_ngay', nhan: 'Hết hạn hợp đồng' },
    { ma: 'hoc_viec', cot: 'hoc_viec_den', nhan: 'Hết thời gian học việc' },
    { ma: 'thu_viec', cot: 'thu_viec_den', nhan: 'Hết thời gian thử việc' },
  ]

  const nhom = await Promise.all(
    LOAI.map(({ ma, cot, nhan }) =>
      tatCa(
        env,
        `select n.ho_ten, (d.ma || ' - ' || d.ten) as ten_don_vi, n.${cot} as ngay_het
           from nhan_su n join don_vi d on d.id = n.don_vi_id
          where n.trang_thai = 'dang_lam' and n.${cot} is not null and n.${cot} <= ?
            ${scope === null ? '' : 'and n.don_vi_id = ?'}
          order by n.${cot}
          limit 20`,
        themNgay(ngay, nguong[ma]), ...(scope === null ? [] : [scope]),
      ).then((rows) => rows.map((r) => ({ ...r, loai: ma, nhan, con_lai: soNgay(ngay, r.ngay_het) }))),
    ),
  )

  return sapXep(nhom.flat(), (r) => r.ngay_het).slice(0, 20)
}

async function canhBaoChuaNop(env, scope, thang, nam) {
  const rows = await tatCa(
    env,
    `select d.ten, coalesce(b.trang_thai, 'chua_tao') as trang_thai
       from don_vi d
       left join bao_cao_thang b on b.don_vi_id = d.id and b.thang = ? and b.nam = ?
      where d.active = 1 and d.bc_thang = 1 and ${DK_PHAI_BAO_CAO}
        and coalesce(b.trang_thai, 'chua_tao') in ('chua_tao','nhap','tra_lai')
        ${scope === null ? '' : 'and d.id = ?'}`,
    thang, nam, ...(scope === null ? [] : [scope]),
  )
  return sapXep(rows, (r) => r.ten)
}

async function canhBaoTiLeThap(env, tu, den, scopeSql, thamScope, nguong) {
  const rows = await tatCa(
    env,
    `select (d.ma || ' - ' || d.ten) as ten_don_vi, q.ten as ten_quy_trinh, count(*) as so_phieu,
            sum(case when g.ket_qua = 'dat' then 1 else 0 end) as so_dat
       from giam_sat g
       join don_vi d on d.id = g.don_vi_id
       join quy_trinh_ky_thuat q on q.id = g.quy_trinh_id
      where g.thoi_gian_gs >= ? and g.thoi_gian_gs < ?${scopeSql}
      group by d.ma, d.ten, q.ten
     having sum(case when g.ket_qua = 'dat' then 1 else 0 end) * 100.0 / count(*) < ?
      limit 10`,
    tu, den, ...thamScope, nguong,
  )
  return rows
    .map((r) => ({
      ten_don_vi: r.ten_don_vi,
      ten_quy_trinh: r.ten_quy_trinh,
      so_phieu: Number(r.so_phieu),
      ti_le_dat: tiLeDat(r.so_dat, r.so_phieu),
    }))
    .sort((a, b) => a.ti_le_dat - b.ti_le_dat)
}

/* ─────────────── biểu đồ ─────────────── */

/**
 * Đường xu hướng tỉ lệ đạt — HAI đường trên cùng trục mốc:
 *   - Giám sát quy trình kỹ thuật: tỉ lệ đạt = số phiếu đạt / số phiếu
 *   - Giám sát vệ sinh tay:        tỉ lệ tuân thủ = cơ hội đạt / tổng cơ hội
 * Mốc thời gian:
 *   - Xem một kỳ  -> chia theo TUẦN trong tháng (nhãn "Tuần 1..5"; ngày 29-31 gộp tuần 5)
 *   - Xem tất cả  -> chia theo THÁNG (nhãn "05/2026"), vì gộp mọi tháng vào
 *     "tuần 1..5" thì đường biểu diễn chẳng còn nghĩa gì.
 * Mốc không có phiếu vẫn được trả về (ti_le = null) để trục thời gian liền mạch
 * — trước đây chỉ có mốc nào có phiếu mới hiện, nên một khoa chỉ có 1 tháng có
 * phiếu thì biểu đồ chỉ còn đúng một chấm.
 */
async function xuHuongTuan(env, tu, den, scopeSql, thamScope, tatCaKy = false) {
  const moc = tatCaKy
    ? "substr(thoi_gian_gs, 1, 7)"
    : "min(5, (cast(substr(thoi_gian_gs, 9, 2) as integer) - 1) / 7 + 1)"
  const ngay = homNay()

  const [gs, vst] = await Promise.all([
    tatCa(
      env,
      `select ${moc} as moc,
              count(*) as so_phieu,
              sum(case when ket_qua = 'dat' then 1 else 0 end) as so_dat
         from giam_sat
        where thoi_gian_gs >= ? and thoi_gian_gs < ?${scopeSql}
        group by moc`,
      tu, den, ...thamScope,
    ),
    tatCa(
      env,
      `select ${moc} as moc,
              count(*) as so_phieu,
              coalesce(sum(so_co_hoi), 0) as co_hoi,
              coalesce(sum(so_dat), 0) as dat
         from vst_phieu
        where thoi_gian_gs >= ? and thoi_gian_gs < ?${scopeSql}
        group by moc`,
      tu, den, ...thamScope,
    ),
  ])
  const gsTheoMoc = new Map(gs.map((r) => [String(r.moc), r]))
  const vstTheoMoc = new Map(vst.map((r) => [String(r.moc), r]))

  // Dựng dãy mốc liền mạch.
  let cacMoc
  if (tatCaKy) {
    const coDuLieu = [...gsTheoMoc.keys(), ...vstTheoMoc.keys()].filter(Boolean).sort()
    if (!coDuLieu.length) return []
    const dau = coDuLieu[0]
    // Kéo tới tháng hiện tại để thấy cả những tháng gần đây chưa có phiếu
    const cuoi = [coDuLieu[coDuLieu.length - 1], ngay.slice(0, 7)].sort()[1]
    cacMoc = []
    let [y, m] = dau.split('-').map(Number)
    for (let k = 0; k < 120; k++) { // chặn an toàn 10 năm
      const ma = `${y}-${String(m).padStart(2, '0')}`
      cacMoc.push(ma)
      if (ma >= cuoi) break
      m += 1
      if (m > 12) { m = 1; y += 1 }
    }
  } else {
    // Số tuần của tháng (tháng 2 không nhuận chỉ có 4); tháng đang diễn ra thì
    // dừng ở tuần hiện tại, tháng tương lai thì không có tuần nào.
    const [y, m] = tu.split('-').map(Number)
    const soNgayThang = new Date(Date.UTC(y, m, 0)).getUTCDate()
    let soTuan = Math.min(5, Math.ceil(soNgayThang / 7))
    if (ngay.slice(0, 7) === tu.slice(0, 7)) soTuan = Math.min(5, Math.floor((Number(ngay.slice(8, 10)) - 1) / 7) + 1)
    else if (ngay < tu) soTuan = 0
    cacMoc = Array.from({ length: soTuan }, (_, i) => String(i + 1))
    if (!gs.length && !vst.length) return []
  }

  return cacMoc.map((ma) => {
    const g = gsTheoMoc.get(ma)
    const v = vstTheoMoc.get(ma)
    return {
      // Giữ nguyên khoá `tuan` cho tương thích; `nhan` mới là thứ client hiển thị
      tuan: tatCaKy ? null : Number(ma),
      nhan: tatCaKy ? `${ma.slice(5)}/${ma.slice(0, 4)}` : `Tuần ${ma}`,
      so_phieu: Number(g?.so_phieu ?? 0),
      ti_le: g ? tiLeDat(g.so_dat, g.so_phieu) : null,
      vst_so_phieu: Number(v?.so_phieu ?? 0),
      vst_ti_le: v ? tiLeDat(v.dat, v.co_hoi) : null,
    }
  })
}

/** Phân loại giám sát theo quy trình: 4 quy trình nhiều nhất + gộp "Khac". */
async function phanLoaiGiamSat(env, tu, den, scopeSql, thamScope) {
  const rows = await tatCa(
    env,
    `select q.ten, count(*) as sl
       from giam_sat g join quy_trinh_ky_thuat q on q.id = g.quy_trinh_id
      where g.thoi_gian_gs >= ? and g.thoi_gian_gs < ?${scopeSql}
      group by q.ten`,
    tu, den, ...thamScope,
  )

  const xep = rows
    .map((r) => ({ nhan: r.ten, gia_tri: Number(r.sl) }))
    .sort((a, b) => b.gia_tri - a.gia_tri || a.nhan.localeCompare(b.nhan, 'vi'))

  const top = xep.slice(0, 4)
  const conLai = xep.slice(4).reduce((s, r) => s + r.gia_tri, 0)
  return conLai > 0 ? [...top, { nhan: 'Khac', gia_tri: conLai }] : top
}
