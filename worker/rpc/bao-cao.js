// worker/rpc/bao-cao.js — báo cáo tháng của đơn vị (EAV để chỉ số cấu hình
// được) và báo cáo tổng hợp toàn viện.
import { tatCa, dongDau, oDau, chay, loat, caiDatNhieu } from '../lib/db.js'
import { LoiNghiepVu } from '../lib/loi.js'
import { doiVaiTro, laDDTruong, laAdmin, donViLoc, batBuocChuSoHuu } from '../lib/auth.js'
import {
  batBuocBaoCao, DK_PHAI_BAO_CAO, demNhanLucBaoCao, CHUC_DANH_CLS_CHINH, CHUC_DANH_CLS_PHU,
} from './danh-muc.js'
import {
  chuoi, idHoacNull, soHoacNull, lamTron, bayGio, dauKy, dauKySau, sapXep, laNgayBaoCao,
} from '../lib/tien-ich.js'
import { DOI_TUONG_THU_DUNG, COT_TANG, COT_GIAM, conLai, laNoiTru } from '../../chung/thu-dung.js'

/** Danh sách tình trạng nộp báo cáo của các đơn vị trong kỳ. */
export async function ds_bao_cao(p, { env, actor }) {
  const thang = Number(p.p_thang)
  const nam = Number(p.p_nam)

  const rows = await tatCa(
    env,
    `select d.id as don_vi_id, d.ma, d.ten,
            b.id as bao_cao_id, coalesce(b.trang_thai, 'chua_tao') as trang_thai,
            b.nguoi_tao_id, b.ngay_nop, b.ngay_duyet, b.ghi_chu,
            un.ho_ten as nguoi_nop, ud.ho_ten as nguoi_duyet
       from don_vi d
       left join bao_cao_thang b on b.don_vi_id = d.id and b.thang = ? and b.nam = ?
       left join nguoi_dung un on un.id = b.nguoi_nop_id
       left join nguoi_dung ud on ud.id = b.nguoi_duyet_id
      where d.active = 1 and d.bc_thang = 1 and ${DK_PHAI_BAO_CAO}${laDDTruong(actor) ? ' and d.id = ?' : ''}`,
    thang, nam, ...(laDDTruong(actor) ? [actor.don_vi_id] : []),
  )
  return sapXep(rows, (r) => r.ten)
}

/**
 * Danh sách các báo cáo tháng ĐÃ TẠO (nháp/đã nộp/đã duyệt/trả lại) trong một
 * kỳ lọc — dùng cho màn quản lý với bộ lọc Tất cả / theo tháng / theo năm. Mỗi
 * dòng là một phiếu của một đơn vị trong một kỳ. Khác ds_bao_cao (liệt kê cả
 * đơn vị chưa tạo cho đúng MỘT kỳ), hàm này chỉ trả phiếu thực sự có.
 *   p_nam null            → tất cả các kỳ
 *   p_nam set, p_thang null → cả năm
 *   p_nam + p_thang set   → đúng một kỳ
 */
export async function ds_bao_cao_ky(p, { env, actor }) {
  const nam = p.p_nam === null || p.p_nam === undefined ? null : Number(p.p_nam)
  const thang = p.p_thang === null || p.p_thang === undefined ? null : Number(p.p_thang)

  const dieu = ['1 = 1']
  const tham = []
  if (laDDTruong(actor)) { dieu.push('d.id = ?'); tham.push(actor.don_vi_id) }
  if (nam !== null) { dieu.push('b.nam = ?'); tham.push(nam) }
  if (thang !== null) { dieu.push('b.thang = ?'); tham.push(thang) }

  const rows = await tatCa(
    env,
    `select d.id as don_vi_id, d.ma, d.ten,
            b.id as bao_cao_id, b.thang, b.nam, b.trang_thai,
            b.nguoi_tao_id, b.ngay_nop, b.ngay_duyet, b.ghi_chu,
            un.ho_ten as nguoi_nop, ud.ho_ten as nguoi_duyet
       from bao_cao_thang b
       join don_vi d on d.id = b.don_vi_id
       left join nguoi_dung un on un.id = b.nguoi_nop_id
       left join nguoi_dung ud on ud.id = b.nguoi_duyet_id
      where ${dieu.join(' and ')}`,
    ...tham,
  )

  // Kỳ mới nhất lên trước; cùng kỳ thì theo tên đơn vị.
  return sapXep(
    rows,
    { lay: (r) => r.nam, giam: true },
    { lay: (r) => r.thang, giam: true },
    (r) => r.ten,
  )
}

/**
 * Giá trị chỉ số của nhiều báo cáo tháng một lượt — cho popup xuất Excel.
 * Trả { [bao_cao_id]: { [ma chỉ số]: giá trị } }. ĐD trưởng chỉ đọc được
 * phiếu của đơn vị mình (phiếu khác bị bỏ qua, không báo lỗi).
 */
export async function gia_tri_bao_cao_thang(p, { env, actor }) {
  const ids = [...new Set((Array.isArray(p.p_ids) ? p.p_ids : []).map(idHoacNull).filter((x) => x !== null))]
  const kq = {}
  // D1 giới hạn số tham số mỗi câu lệnh → chia lô
  for (let i = 0; i < ids.length; i += 90) {
    const lo = ids.slice(i, i + 90)
    const dk = laDDTruong(actor) ? ' and b.don_vi_id = ?' : ''
    const rows = await tatCa(
      env,
      `select gt.bao_cao_thang_id, c.ma, gt.gia_tri_so, gt.gia_tri_text
         from bao_cao_gia_tri gt
         join bao_cao_thang b on b.id = gt.bao_cao_thang_id
         join chi_so_bao_cao c on c.id = gt.chi_so_id
        where gt.bao_cao_thang_id in (${lo.map(() => '?').join(', ')})${dk}`,
      ...lo, ...(laDDTruong(actor) ? [actor.don_vi_id] : []),
    )
    for (const o of rows) {
      const muc = (kq[o.bao_cao_thang_id] ??= {})
      muc[o.ma] = o.gia_tri_so !== null ? o.gia_tri_so : o.gia_tri_text
    }
  }
  return kq
}

/** Xoá một báo cáo tháng (kèm các giá trị chỉ số của nó). */
export async function xoa_bao_cao(p, { env, actor }) {
  doiVaiTro(actor, ['admin', 'phong_dd', 'dd_truong'])
  const id = idHoacNull(p.p_bao_cao_id)
  const bc = await dongDau(
    env, 'select trang_thai, nguoi_tao_id from bao_cao_thang where id = ?', id,
  )
  if (!bc) throw new LoiNghiepVu('Không tìm thấy báo cáo', 404)
  batBuocChuSoHuu(actor, bc.nguoi_tao_id, 'xoá báo cáo này')
  if (!laAdmin(actor) && ['da_nop', 'da_duyet'].includes(bc.trang_thai)) {
    throw new LoiNghiepVu('Báo cáo đã nộp/đã duyệt, không xoá được. Liên hệ Phòng Điều dưỡng.')
  }
  await chay(env, 'delete from bao_cao_gia_tri where bao_cao_thang_id = ?', id)
  await chay(env, 'delete from bao_cao_thang where id = ?', id)
}

/** Một báo cáo: phần đầu + giá trị theo danh mục chỉ số đang active. */
export async function lay_bao_cao(p, { env, actor }) {
  const donVi = donViLoc(actor, idHoacNull(p.p_don_vi_id))
  if (donVi === null) throw new LoiNghiepVu('Chưa chọn đơn vị')
  const thang = Number(p.p_thang)
  const nam = Number(p.p_nam)

  const bc = await dongDau(
    env,
    `select id, don_vi_id, thang, nam, trang_thai, nguoi_tao_id, ngay_nop, ngay_duyet, ghi_chu, noi_dung
       from bao_cao_thang where don_vi_id = ? and thang = ? and nam = ?`,
    donVi, thang, nam,
  )
  // noi_dung lưu dạng chuỗi JSON — trả về client dạng object cho dễ dùng.
  if (bc) {
    try {
      bc.noi_dung = bc.noi_dung ? JSON.parse(bc.noi_dung) : null
    } catch {
      bc.noi_dung = null
    }
  }

  const chiSo = await tatCa(
    env,
    `select c.id as chi_so_id, c.ma, c.ten, c.don_vi_tinh, c.nhom, c.kieu_du_lieu, c.thu_tu,
            gt.gia_tri_so, gt.gia_tri_text
       from chi_so_bao_cao c
       left join bao_cao_gia_tri gt on gt.chi_so_id = c.id and gt.bao_cao_thang_id = ?
      where c.active = 1`,
    bc?.id ?? null,
  )

  const dv = await dongDau(env, "select (ma || ' - ' || ten) as ten, khoi from don_vi where id = ?", donVi)
  return {
    don_vi_id: donVi,
    ten_don_vi: dv?.ten ?? '',
    khoi: dv?.khoi ?? null,
    bao_cao: bc ?? null,
    chi_so: sapXep(chiSo, (r) => r.nhom ?? '', (r) => r.thu_tu, (r) => r.ma),
  }
}

/**
 * Thu dung của đơn vị trong kỳ theo từng đối tượng: cộng dồn các cột tăng / giảm,
 * số cũ là của ngày đầu tiên, còn lại là của ngày cuối cùng có báo cáo.
 */
async function thuDungTrongKy(env, donVi, tu, den) {
  const rows = await tatCa(
    env,
    `select t.* from bao_cao_ngay_thu_dung t
       join bao_cao_ngay b on b.id = t.bao_cao_id
      where b.don_vi_id = ? and b.ngay >= ? and b.ngay < ?
      order by b.ngay`,
    donVi, tu, den,
  )
  if (!rows.length) return null
  const cot = [...COT_TANG, ...COT_GIAM].map((c) => c.ma)
  return DOI_TUONG_THU_DUNG.map(({ ma }) => {
    const ds = rows.filter((r) => r.doi_tuong === ma)
    return {
      doi_tuong: ma,
      so_cu: ds[0]?.so_cu ?? 0,
      ...Object.fromEntries(cot.map((c) => [c, ds.reduce((t, r) => t + r[c], 0)])),
      con_lai: ds.length ? conLai(ds[ds.length - 1]) : 0,
    }
  })
}

/**
 * Tổng hợp số liệu báo cáo NGÀY của một đơn vị trong tháng, để gợi ý điền vào
 * báo cáo THÁNG (khối lâm sàng). Chỉ đọc, không ghi. Trả về các con số cộng dồn
 * cả kỳ + bản đồ `goi_y` theo mã chỉ số để biểu mẫu tự điền.
 */
export async function tong_hop_ngay_thang(p, { env, actor }) {
  const donVi = donViLoc(actor, idHoacNull(p.p_don_vi_id))
  if (donVi === null) throw new LoiNghiepVu('Chưa chọn đơn vị')
  const thang = Number(p.p_thang)
  const nam = Number(p.p_nam)
  const tu = dauKy(nam, thang)
  const den = dauKySau(nam, thang)

  const g = await dongDau(
    env,
    `select count(*) as so_ngay,
            coalesce(sum(so_bn_dieu_tri), 0)              as tong_bn,
            coalesce(sum(nb_csc1), 0)                     as tong_csc1,
            coalesce(sum(nb_csc2_3), 0)                   as tong_csc2_3,
            coalesce(sum(truc_tiep_cham_soc), 0)          as tong_truc_tiep,
            coalesce(sum(truc_tiep_cham_soc + vong_ngoai + dd_ngoai_tru), 0) as tong_co_mat,
            coalesce(sum(nghi_truc + nghi_phep + cong_tac), 0) as tong_vang
       from bao_cao_ngay
      where don_vi_id = ? and ngay >= ? and ngay < ?`,
    donVi, tu, den,
  )
  const soNgay = Number(g?.so_ngay ?? 0)
  const tongBn = Number(g?.tong_bn ?? 0)
  // NB chăm sóc cấp I trong tháng = số NB nội trú thu dung vào viện (đơn vị /
  // gia đình / chuyển viện đến) + chuyển khoa đến, lấy từ bảng biến động người
  // bệnh. Kỳ không có bảng này (phiếu cũ) thì cộng dồn cột "Số NB CSC1" như trước.
  const thuDung = await thuDungTrongKy(env, donVi, tu, den)
  const tongCsc1 = thuDung
    ? thuDung
        .filter((r) => laNoiTru(r.doi_tuong))
        .reduce((t, r) => t + COT_TANG.reduce((s, c) => s + Number(r[c.ma] ?? 0), 0), 0)
    : Number(g?.tong_csc1 ?? 0)
  const tongCsc23 = Number(g?.tong_csc2_3 ?? 0)
  const tongTrucTiep = Number(g?.tong_truc_tiep ?? 0)

  // Giường kế hoạch: lấy của ngày gần nhất có khai trong kỳ, không có thì lấy
  // theo danh mục đơn vị.
  const giuong = Number(
    (await oDau(
      env,
      `select giuong_ke_hoach from bao_cao_ngay
        where don_vi_id = ? and ngay >= ? and ngay < ? and giuong_ke_hoach > 0
        order by ngay desc limit 1`,
      donVi, tu, den,
    )) ?? (await oDau(env, 'select giuong_ke_hoach from don_vi where id = ?', donVi)) ?? 0,
  )
  const tongDd = await demNhanLucBaoCao(env, donVi)

  const tb = (a, b) => (b ? lamTron(a / b, 1) : null)
  const tbCensus = tb(tongBn, soNgay) // số người bệnh điều trị trung bình/ngày

  // Tỉ lệ ĐD/NB chỉ tính NGÀY THƯỜNG (Thứ 2 – Thứ 6), bỏ ngày nghỉ lễ chính thức
  // (nếu bật tự động) và ngày nghỉ bổ sung trong cấu hình — cuối tuần/lễ chỉ có
  // kíp trực nên kéo lệch tỉ lệ.
  const cd = await caiDatNhieu(env, ['bao_cao_ngay_nghi_le', 'bao_cao_ngay_le_tu_dong'])
  const dongNgay = await tatCa(
    env,
    `select ngay, so_bn_dieu_tri as bn, truc_tiep_cham_soc as dd
       from bao_cao_ngay
      where don_vi_id = ? and ngay >= ? and ngay < ?`,
    donVi, tu, den,
  )
  let soNgayThuong = 0, bnThuong = 0, ddThuong = 0
  for (const r of dongNgay) {
    if (!laNgayBaoCao(String(r.ngay).slice(0, 10), '1,2,3,4,5', cd.bao_cao_ngay_nghi_le,
      cd.bao_cao_ngay_le_tu_dong !== '0')) continue
    soNgayThuong++
    bnThuong += Number(r.bn ?? 0)
    ddThuong += Number(r.dd ?? 0)
  }

  return {
    thang, nam,
    so_ngay: soNgay,
    tong_bn_dieu_tri: tongBn, // cộng dồn = số ngày điều trị (patient-days)
    tong_csc1: tongCsc1,
    tong_csc2_3: tongCsc23,
    tong_truc_tiep_cs: tongTrucTiep,
    tb_bn_ngay: tbCensus,
    tb_truc_tiep_cs: tb(tongTrucTiep, soNgay),
    tb_co_mat: tb(Number(g?.tong_co_mat ?? 0), soNgay),
    tb_ti_le_dd_nb: tb(bnThuong, ddThuong), // 1 ĐD : x NB, chỉ ngày thường
    so_ngay_thuong: soNgayThuong,
    ti_le_giuong: giuong && tbCensus !== null ? lamTron((tbCensus / giuong) * 100, 1) : null,
    giuong_ke_hoach: giuong,
    tong_dd_hien_tai: tongDd,
    thu_dung: thuDung,
    // Gợi ý điền theo MÃ chỉ số của báo cáo tháng.
    goi_y: {
      NS01: tongDd,     // Tổng số điều dưỡng, hộ sinh, KTV
      CS02: tongBn,     // Số ngày điều trị
      CS03: tongCsc1,   // Số NB chăm sóc cấp I
      CS04: tongCsc23,  // Số NB chăm sóc cấp II (báo cáo ngày gộp cấp II–III)
    },
  }
}

/** Đếm nhân sự đang làm theo trình độ × giới tính cho một nhóm chức danh. */
async function demTheoTrinhDo(env, donVi, chucDanh) {
  const rows = await tatCa(
    env,
    `select coalesce(trinh_do, '') as td,
            case when lower(coalesce(gioi_tinh, '')) = 'nam' then 'nam'
                 when lower(coalesce(gioi_tinh, '')) in ('nữ', 'nu') then 'nu'
                 else 'khac' end as g,
            count(*) as n
       from nhan_su
      where don_vi_id = ? and trang_thai = 'dang_lam'
        and coalesce(chuc_danh, '') in (${chucDanh.map(() => '?').join(', ')})
      group by td, g`,
    donVi, ...chucDanh,
  )
  const cap = ['SDH', 'DH', 'CD', 'TC', 'SC']
  const theo = Object.fromEntries(cap.map((k) => [k, { nam: 0, nu: 0 }]))
  let nam = 0, nu = 0, tong = 0
  for (const r of rows) {
    const n = Number(r.n)
    tong += n
    if (r.td && theo[r.td] && (r.g === 'nam' || r.g === 'nu')) {
      theo[r.td][r.g] += n
    }
    if (r.g === 'nam') nam += n
    else if (r.g === 'nu') nu += n
  }
  return { theo, nam, nu, tong }
}

/**
 * Cơ cấu nhân lực khối điều dưỡng của đơn vị (đang làm việc), phân theo trình độ
 * × giới tính — dùng để dựng bảng nhân lực khi xuất Word báo cáo tháng.
 *   - Khoa lâm sàng: dòng chính = ĐD/HS/KTV; dòng phụ = Y sĩ làm ĐD.
 *   - Khoa CLS: dòng chính = KTV/HS; dòng phụ = Y sĩ/ĐD làm KTV.
 * `tong` chỉ tính dòng chính (giữ nguyên ý nghĩa cũ), `tong_phu` là dòng phụ.
 */
export async function co_cau_nhan_luc(p, { env, actor }) {
  const donVi = donViLoc(actor, idHoacNull(p.p_don_vi_id))
  if (donVi === null) throw new LoiNghiepVu('Chưa chọn đơn vị')
  const dv = await dongDau(env, 'select khoi, giuong_ke_hoach, so_bac_sy from don_vi where id = ?', donVi)
  const laCls = dv?.khoi === 'cls'
  const chinh = laCls ? CHUC_DANH_CLS_CHINH : ['DD', 'DDT', 'HS', 'HST', 'KTV', 'KTVT']
  const phu = laCls ? CHUC_DANH_CLS_PHU : ['YS']

  const c = await demTheoTrinhDo(env, donVi, chinh)
  const f = await demTheoTrinhDo(env, donVi, phu)
  return {
    ...c,
    theo_phu: f.theo,
    tong_phu: f.tong,
    giuong_ke_hoach: Number(dv?.giuong_ke_hoach ?? 0),
    so_bac_sy: Number(dv?.so_bac_sy ?? 0),
  }
}

/**
 * Số liệu Đào tạo liên tục + Nghiên cứu khoa học + Sáng kiến của đơn vị trong tháng báo cáo
 * (theo ngày báo cáo của từng bản ghi) — để điền mục II.2 / II.3 báo cáo tháng.
 */
async function daoTaoNckhThang(env, donVi, tu, den) {
  const dt = await dongDau(
    env,
    `select count(*) as so_lop, coalesce(sum(so_nguoi), 0) as so_nguoi,
            coalesce(sum(gio_tin_chi), 0) as gio_tin_chi
       from bao_cao_dtlt
      where don_vi_id = ? and ngay_bao_cao >= ? and ngay_bao_cao < ?`,
    donVi, tu, den,
  )
  const nckh = await tatCa(
    env,
    `select ten_de_tai, chu_nhiem, cap_thuc_hien, trang_thai, ngay_bat_dau, ngay_ket_thuc
       from bao_cao_nckh
      where don_vi_id = ? and ngay_bao_cao >= ? and ngay_bao_cao < ?`,
    donVi, tu, den,
  )
  const sangKien = await tatCa(
    env,
    `select ten_sang_kien, tac_gia_chinh, cap_cong_nhan, xep_loai, dang_ky, hoi_thao, dat_giai
       from bao_cao_sang_kien
      where don_vi_id = ? and ngay_bao_cao >= ? and ngay_bao_cao < ?`,
    donVi, tu, den,
  )
  const khoaHoc = await tatCa(
    env,
    `select ten_bao_cao, hoi_nghi, bao_cao_vien, ngay_bao_cao
       from bao_cao_khoa_hoc
      where don_vi_id = ? and ngay_bao_cao >= ? and ngay_bao_cao < ?`,
    donVi, tu, den,
  )
  const baiBao = await tatCa(
    env,
    `select ten_bai_bao, tap_chi, tac_gia, vai_tro, ngay_dang
       from bao_cao_bai_bao
      where don_vi_id = ? and ngay_bao_cao >= ? and ngay_bao_cao < ?`,
    donVi, tu, den,
  )
  return {
    khoa_hoc: sapXep(khoaHoc, (r) => r.ten_bao_cao),
    bai_bao: sapXep(baiBao, (r) => r.ten_bai_bao),
    dao_tao: {
      so_lop: Number(dt?.so_lop ?? 0),
      so_nguoi: Number(dt?.so_nguoi ?? 0),
      gio_tin_chi: lamTron(Number(dt?.gio_tin_chi ?? 0), 1),
    },
    nckh: sapXep(nckh, (r) => r.ten_de_tai),
    sang_kien: sapXep(sangKien, (r) => r.ten_sang_kien),
  }
}

/** Đào tạo liên tục + NCKH trong tháng báo cáo (dùng cho mọi khối). */
export async function tong_hop_dtlt_nckh_thang(p, { env, actor }) {
  const donVi = donViLoc(actor, idHoacNull(p.p_don_vi_id))
  if (donVi === null) throw new LoiNghiepVu('Chưa chọn đơn vị')
  const thang = Number(p.p_thang)
  const nam = Number(p.p_nam)
  return { thang, nam, ...(await daoTaoNckhThang(env, donVi, dauKy(nam, thang), dauKySau(nam, thang))) }
}

/**
 * Tổng hợp cho báo cáo tháng khối cận lâm sàng (chỉ đọc): nhân lực trung bình /
 * ngày và DVKT thực hiện / từ chối, cộng dồn từ báo cáo ngày trong tháng.
 */
export async function tong_hop_cls_thang(p, { env, actor }) {
  const donVi = donViLoc(actor, idHoacNull(p.p_don_vi_id))
  if (donVi === null) throw new LoiNghiepVu('Chưa chọn đơn vị')
  const thang = Number(p.p_thang)
  const nam = Number(p.p_nam)
  const tu = dauKy(nam, thang)
  const den = dauKySau(nam, thang)

  // Số KTV làm việc mỗi ngày = tổng KTV theo danh sách nhân sự hiện tại − vắng
  // (khớp cột "Làm việc" của báo cáo ngày), không dùng số chốt lúc lưu phiếu.
  const tongKtv = await demNhanLucBaoCao(env, donVi)
  const ngayRows = await tatCa(
    env,
    `select nghi_truc + nghi_phep + cong_tac as vang
       from bao_cao_ngay
      where don_vi_id = ? and ngay >= ? and ngay < ?`,
    donVi, tu, den,
  )
  const soNgay = ngayRows.length
  const g = {
    tong_vang: ngayRows.reduce((t, r) => t + Number(r.vang ?? 0), 0),
    tong_lam_viec: ngayRows.reduce((t, r) => t + Math.max(tongKtv - Number(r.vang ?? 0), 0), 0),
  }
  const tb = (a) => (soNgay ? lamTron(Number(a) / soNgay, 1) : null)

  const thucHien = await tatCa(
    env,
    `select x.ten_dvkt, sum(x.noi_tru) as noi_tru, sum(x.ngoai_tru) as ngoai_tru
       from bao_cao_ngay_dvkt x
       join bao_cao_ngay b on b.id = x.bao_cao_id
      where b.don_vi_id = ? and b.ngay >= ? and b.ngay < ? and x.loai = 'thuc_hien'
      group by lower(x.ten_dvkt)`,
    donVi, tu, den,
  )
  const tuChoi = await tatCa(
    env,
    `select x.ten_dvkt, coalesce(x.khoa_chi_dinh, '') as khoa_chi_dinh,
            coalesce(x.ly_do, '') as ly_do,
            sum(x.noi_tru) as noi_tru, sum(x.ngoai_tru) as ngoai_tru
       from bao_cao_ngay_dvkt x
       join bao_cao_ngay b on b.id = x.bao_cao_id
      where b.don_vi_id = ? and b.ngay >= ? and b.ngay < ? and x.loai = 'tu_choi'
      group by lower(x.ten_dvkt), coalesce(x.khoa_chi_dinh, ''), lower(coalesce(x.ly_do, ''))`,
    donVi, tu, den,
  )

  const soNguyen = (r) => ({ ...r, noi_tru: Number(r.noi_tru), ngoai_tru: Number(r.ngoai_tru) })
  return {
    thang, nam,
    so_ngay: soNgay,
    tb_lam_viec: tb(g?.tong_lam_viec ?? 0),
    tb_vang: tb(g?.tong_vang ?? 0),
    thuc_hien: sapXep(thucHien.map(soNguyen), (r) => r.ten_dvkt),
    tu_choi: sapXep(tuChoi.map(soNguyen), (r) => r.ten_dvkt, (r) => r.khoa_chi_dinh),
  }
}

/** Lưu nháp (chỉ khi trạng thái nhap / tra_lai). */
export async function luu_bao_cao(p, { env, actor }) {
  doiVaiTro(actor, ['admin', 'phong_dd', 'dd_truong'])
  const donVi = donViLoc(actor, idHoacNull(p.p_don_vi_id))
  if (donVi === null) throw new LoiNghiepVu('Chưa chọn đơn vị')
  await batBuocBaoCao(env, donVi, 'bc_thang', 'báo cáo tháng')

  const thang = Number(p.p_thang)
  const nam = Number(p.p_nam)
  const ghiChu = chuoi(p.p_ghi_chu)
  // Cả khối nội dung theo mẫu (mục I–V, Bảng A, C6...) gộp thành một JSON.
  const noiDung =
    p.p_noi_dung === undefined || p.p_noi_dung === null ? null : JSON.stringify(p.p_noi_dung)

  const cu = await dongDau(
    env,
    'select id, trang_thai, nguoi_tao_id from bao_cao_thang where don_vi_id = ? and thang = ? and nam = ?',
    donVi, thang, nam,
  )

  let baoCaoId
  if (!cu) {
    const dong = await dongDau(
      env,
      `insert into bao_cao_thang (don_vi_id, thang, nam, trang_thai, nguoi_tao_id, ghi_chu, noi_dung)
       values (?, ?, ?, 'nhap', ?, ?, ?) returning id`,
      donVi, thang, nam, actor.id, ghiChu, noiDung,
    )
    baoCaoId = dong.id
  } else {
    // Chỉ người tạo phiếu hoặc admin mới sửa được nội dung.
    batBuocChuSoHuu(actor, cu.nguoi_tao_id, 'sửa báo cáo này')
    if (!laAdmin(actor) && cu.trang_thai === 'da_duyet') {
      throw new LoiNghiepVu(
        'Báo cáo đã duyệt, không sửa được. Liên hệ Phòng Điều dưỡng để trả lại.',
      )
    }
    if (!laAdmin(actor) && cu.trang_thai === 'da_nop') {
      throw new LoiNghiepVu('Báo cáo đã nộp, chờ Phòng Điều dưỡng duyệt hoặc trả lại')
    }
    baoCaoId = cu.id
    // coalesce: khoá nào không gửi (null) thì giữ nguyên giá trị cũ.
    if (ghiChu !== null || noiDung !== null) {
      await chay(
        env,
        'update bao_cao_thang set ghi_chu = coalesce(?, ghi_chu), noi_dung = coalesce(?, noi_dung) where id = ?',
        ghiChu, noiDung, baoCaoId,
      )
    }
  }

  // Khối CLS: tên DVKT nhập tay ở bảng sửa tay chưa có trong danh mục → thêm vào
  // danh mục (như báo cáo ngày) để lần sau gợi ý chọn được.
  const clsSua = p.p_noi_dung?.cls_sua || {}
  const tenDvkt = [...new Map(
    [...(Array.isArray(clsSua.thuc_hien) ? clsSua.thuc_hien : []), ...(Array.isArray(clsSua.tu_choi) ? clsSua.tu_choi : [])]
      .map((d) => chuoi(d?.ten_dvkt))
      .filter((t) => t && /\p{L}/u.test(t))
      .map((t) => [t.toLowerCase(), t]),
  ).values()]
  if (tenDvkt.length) {
    await loat(env, tenDvkt.map((ten) => ['insert or ignore into danh_muc_dvkt (ten) values (?)', ten]))
  }

  const giaTri = Array.isArray(p.p_gia_tri) ? p.p_gia_tri : []
  if (giaTri.length) {
    await loat(
      env,
      giaTri.map((g) => [
        `insert into bao_cao_gia_tri (bao_cao_thang_id, chi_so_id, gia_tri_so, gia_tri_text)
         values (?, ?, ?, ?)
         on conflict (bao_cao_thang_id, chi_so_id) do update
           set gia_tri_so = excluded.gia_tri_so, gia_tri_text = excluded.gia_tri_text`,
        baoCaoId, idHoacNull(g.chi_so_id), soHoacNull(g.gia_tri_so), chuoi(g.gia_tri_text),
      ]),
    )
  }

  return baoCaoId
}

export async function nop_bao_cao(p, { env, actor }) {
  doiVaiTro(actor, ['admin', 'phong_dd', 'dd_truong'])
  const id = idHoacNull(p.p_bao_cao_id)

  const donVi = await oDau(env, 'select don_vi_id from bao_cao_thang where id = ?', id)
  if (donVi === null) throw new LoiNghiepVu('Không tìm thấy báo cáo', 404)
  if (laDDTruong(actor) && donVi !== actor.don_vi_id) {
    throw new LoiNghiepVu('Không có quyền nộp báo cáo của đơn vị khác', 403)
  }

  const meta = await chay(
    env,
    `update bao_cao_thang
        set trang_thai = 'da_nop', nguoi_nop_id = ?, ngay_nop = ?
      where id = ? and trang_thai in ('nhap','tra_lai')`,
    actor.id, bayGio(), id,
  )
  if (!meta.changes) throw new LoiNghiepVu('Báo cáo không ở trạng thái có thể nộp')
}

export async function duyet_bao_cao(p, { env, actor }) {
  doiVaiTro(actor, ['admin', 'phong_dd'])
  const duyet = Boolean(p.p_duyet)

  const meta = await chay(
    env,
    `update bao_cao_thang
        set trang_thai = ?, nguoi_duyet_id = ?, ngay_duyet = ?, ghi_chu = coalesce(?, ghi_chu)
      where id = ? and trang_thai in ('da_nop','da_duyet')`,
    duyet ? 'da_duyet' : 'tra_lai', actor.id, duyet ? bayGio() : null,
    chuoi(p.p_ghi_chu), idHoacNull(p.p_bao_cao_id),
  )
  if (!meta.changes) throw new LoiNghiepVu('Chỉ duyệt/trả lại được báo cáo đã nộp')
}

/** Gộp các báo cáo ĐÃ DUYỆT + số liệu giám sát trong kỳ. */
export async function bao_cao_tong_hop(p, { env, actor }) {
  doiVaiTro(actor, ['admin', 'phong_dd', 'lanh_dao'])
  const thang = Number(p.p_thang)
  const nam = Number(p.p_nam)
  const tu = dauKy(nam, thang)
  const den = dauKySau(nam, thang)

  const daDuyet = await tatCa(
    env,
    `select b.id, b.don_vi_id, (d.ma || ' - ' || d.ten) as ten_don_vi
       from bao_cao_thang b join don_vi d on d.id = b.don_vi_id
      where b.thang = ? and b.nam = ? and b.trang_thai = 'da_duyet' and d.bc_tong_hop = 1`,
    thang, nam,
  )
  const idDaDuyet = daDuyet.map((b) => b.id)
  const cho = idDaDuyet.length ? idDaDuyet.map(() => '?').join(', ') : 'null'

  const soDonViActive = Number(
    await oDau(env, 'select count(*) from don_vi where active = 1 and bc_tong_hop = 1'),
  )

  const chuaDuyet = await tatCa(
    env,
    `select d.ten, coalesce(b.trang_thai, 'chua_tao') as trang_thai
       from don_vi d
       left join bao_cao_thang b on b.don_vi_id = d.id and b.thang = ? and b.nam = ?
      where d.active = 1 and d.bc_tong_hop = 1
        and coalesce(b.trang_thai, 'chua_tao') <> 'da_duyet'`,
    thang, nam,
  )

  const chiSo = await tatCa(
    env,
    `select c.ma, c.ten, c.don_vi_tinh, c.nhom, c.thu_tu, c.kieu_du_lieu,
            count(gt.id) as so_don_vi_co_so_lieu,
            sum(gt.gia_tri_so) as tong,
            avg(gt.gia_tri_so) as trung_binh
       from chi_so_bao_cao c
       left join bao_cao_gia_tri gt
         on gt.chi_so_id = c.id and gt.bao_cao_thang_id in (${cho})
      where c.active = 1
      group by c.id, c.ma, c.ten, c.don_vi_tinh, c.nhom, c.thu_tu, c.kieu_du_lieu`,
    ...idDaDuyet,
  )

  // Bảng chéo đơn vị × chỉ số: gom ở tầng JS cho dễ đọc hơn jsonb_object_agg
  const oGiaTri = idDaDuyet.length
    ? await tatCa(
        env,
        `select gt.bao_cao_thang_id, c.ma, gt.gia_tri_so, gt.gia_tri_text
           from bao_cao_gia_tri gt
           join chi_so_bao_cao c on c.id = gt.chi_so_id and c.active = 1
          where gt.bao_cao_thang_id in (${cho})`,
        ...idDaDuyet,
      )
    : []

  const theoBaoCao = new Map(daDuyet.map((b) => [b.id, { ten_don_vi: b.ten_don_vi, gia_tri: {} }]))
  for (const o of oGiaTri) {
    const muc = theoBaoCao.get(o.bao_cao_thang_id)
    if (muc) muc.gia_tri[o.ma] = o.gia_tri_so !== null ? o.gia_tri_so : o.gia_tri_text
  }

  const gs = await dongDau(
    env,
    `select count(*) as tong_so, sum(case when ket_qua = 'dat' then 1 else 0 end) as so_dat
       from giam_sat where thoi_gian_gs >= ? and thoi_gian_gs < ?`,
    tu, den,
  )
  const gsTheoCap = await tatCa(
    env,
    `select cap_giam_sat, count(*) as so_phieu,
            sum(case when ket_qua = 'dat' then 1 else 0 end) as so_dat
       from giam_sat where thoi_gian_gs >= ? and thoi_gian_gs < ?
      group by cap_giam_sat`,
    tu, den,
  )
  const tiLe = (dat, tong) => (Number(tong) === 0 ? null : lamTron((Number(dat) / Number(tong)) * 100, 1))

  return {
    thang,
    nam,
    so_don_vi_da_duyet: daDuyet.length,
    so_don_vi_active: soDonViActive,
    don_vi_chua_duyet: sapXep(chuaDuyet, (r) => r.ten),
    chi_so: sapXep(chiSo, (r) => r.nhom ?? '', (r) => r.thu_tu).map((c) => ({
      ma: c.ma,
      ten: c.ten,
      don_vi_tinh: c.don_vi_tinh,
      nhom: c.nhom,
      thu_tu: c.thu_tu,
      kieu_du_lieu: c.kieu_du_lieu,
      so_don_vi_co_so_lieu: Number(c.so_don_vi_co_so_lieu),
      // Chỉ số tỉ lệ không cộng dồn được, chỉ xem trung bình
      tong: c.kieu_du_lieu === 'ti_le' ? null : c.tong,
      trung_binh: lamTron(c.trung_binh, 2),
    })),
    chi_tiet_don_vi: sapXep([...theoBaoCao.values()], (r) => r.ten_don_vi),
    giam_sat: {
      tong_so: Number(gs?.tong_so ?? 0),
      so_dat: Number(gs?.so_dat ?? 0),
      ti_le_dat: tiLe(gs?.so_dat ?? 0, gs?.tong_so ?? 0),
      theo_cap: gsTheoCap.map((r) => ({
        cap_giam_sat: r.cap_giam_sat,
        so_phieu: Number(r.so_phieu),
        ti_le_dat: tiLe(r.so_dat, r.so_phieu),
      })),
    },
  }
}
