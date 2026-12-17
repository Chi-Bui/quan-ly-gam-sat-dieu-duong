// worker/rpc/bao-cao-ngay.js — báo cáo ngày của đơn vị (khối lâm sàng và khối
// cận lâm sàng). Phiếu CLS dùng chung bảng bao_cao_ngay cho phần nhân lực, còn
// hai bảng "Thực hiện DVKT" / "Từ chối DVKT" nằm ở bao_cao_ngay_dvkt.
import { tatCa, dongDau, oDau, loat, chay } from '../lib/db.js'
import { LoiNghiepVu } from '../lib/loi.js'
import { doiVaiTro, laDDTruong, donViLoc, batBuocChuSoHuu } from '../lib/auth.js'
import { batBuocBaoCao, DK_PHAI_BAO_CAO, SQL_DEM_NHAN_LUC, demNhanLucBaoCao } from './danh-muc.js'
import { chuoi, nguyenDuong, idHoacNull, homNay, bayGio, sapXep } from '../lib/tien-ich.js'
import {
  DOI_TUONG_THU_DUNG, COT_TANG, COT_GIAM, conLai, laNoiTru, tongNoiTru,
} from '../../chung/thu-dung.js'

/** Khối lâm sàng = khoa khối Nội + khối Ngoại. */
const KHOI = {
  lam_sang: ['noi', 'ngoai'],
  cls: ['cls'],
}

/** Gắn danh sách DVKT (thực hiện / từ chối) vào từng phiếu CLS đã có. */
async function ganDvkt(env, rows) {
  // Số KTV làm việc luôn tính theo danh sách nhân sự hiện tại (tong_dd − vắng),
  // không dùng số chốt lúc lưu phiếu — để khớp cột "Tổng KTV" và bảng tháng.
  for (const r of rows) {
    if (!r.bao_cao_id) continue
    const vang = Number(r.nghi_truc ?? 0) + Number(r.nghi_phep ?? 0) + Number(r.cong_tac ?? 0)
    r.truc_tiep_cham_soc = Math.max(Number(r.tong_dd ?? 0) - vang, 0)
  }
  const ids = rows.map((r) => r.bao_cao_id).filter(Boolean)
  for (const r of rows) {
    r.dvkt_thuc_hien = []
    r.dvkt_tu_choi = []
  }
  if (!ids.length) return rows
  const theoId = new Map(rows.filter((r) => r.bao_cao_id).map((r) => [r.bao_cao_id, r]))
  // D1 giới hạn 100 tham số mỗi câu — chia lô cho chắc.
  for (let i = 0; i < ids.length; i += 90) {
    const lo = ids.slice(i, i + 90)
    const ct = await tatCa(
      env,
      `select bao_cao_id, loai, ten_dvkt, noi_tru, ngoai_tru, ghi_chu, khoa_chi_dinh, ly_do
         from bao_cao_ngay_dvkt
        where bao_cao_id in (${lo.map(() => '?').join(', ')})
        order by bao_cao_id, loai, thu_tu, id`,
      ...lo,
    )
    for (const d of ct) {
      const r = theoId.get(d.bao_cao_id)
      if (r) r[d.loai === 'tu_choi' ? 'dvkt_tu_choi' : 'dvkt_thuc_hien'].push(d)
    }
  }
  return rows
}

/** Chuẩn hoá các dòng DVKT gửi lên: bỏ dòng không có tên. */
function docDongDvkt(ds, loai) {
  return (Array.isArray(ds) ? ds : [])
    .map((d) => ({
      loai,
      ten_dvkt: chuoi(d?.ten_dvkt),
      noi_tru: nguyenDuong(d?.noi_tru),
      ngoai_tru: nguyenDuong(d?.ngoai_tru),
      ghi_chu: loai === 'thuc_hien' ? chuoi(d?.ghi_chu) : null,
      khoa_chi_dinh: loai === 'tu_choi' ? chuoi(d?.khoa_chi_dinh) : null,
      ly_do: loai === 'tu_choi' ? chuoi(d?.ly_do) : null,
    }))
    .filter((d) => d.ten_dvkt)
}

const COT_THU_DUNG = [...COT_TANG, ...COT_GIAM].map((c) => c.ma)

/** Chuẩn hoá bảng biến động gửi lên: đủ mọi đối tượng, mỗi ô là số nguyên ≥ 0. */
function docThuDung(ds) {
  if (!Array.isArray(ds) || !ds.length) return null
  return DOI_TUONG_THU_DUNG.map(({ ma }) => {
    const d = ds.find((x) => x?.doi_tuong === ma) ?? {}
    return {
      doi_tuong: ma,
      so_cu: nguyenDuong(d.so_cu),
      ...Object.fromEntries(COT_THU_DUNG.map((c) => [c, nguyenDuong(d[c])])),
    }
  })
}

/** "Còn lại" của phiếu có bảng biến động gần nhất trước ngày đã cho. */
async function conLaiTruoc(env, donVi, ngay) {
  const bc = await dongDau(
    env,
    `select b.id, b.ngay from bao_cao_ngay b
      where b.don_vi_id = ? and b.ngay < ?
        and exists (select 1 from bao_cao_ngay_thu_dung t where t.bao_cao_id = b.id)
      order by b.ngay desc limit 1`,
    donVi, ngay,
  )
  if (!bc) return null
  const rows = await tatCa(env, 'select * from bao_cao_ngay_thu_dung where bao_cao_id = ?', bc.id)
  return {
    ngay: bc.ngay,
    con_lai: Object.fromEntries(rows.map((r) => [r.doi_tuong, Math.max(conLai(r), 0)])),
  }
}

/**
 * Sửa / xoá một phiếu làm đổi "Còn lại", nên tính lại số cũ và số NB nội trú của
 * các phiếu từ ngày đó trở đi để chuỗi số liệu không bị đứt.
 */
async function noiLaiThuDung(env, donVi, tuNgay) {
  const dong = await tatCa(
    env,
    `select t.*, b.so_bn_dieu_tri
       from bao_cao_ngay_thu_dung t
       join bao_cao_ngay b on b.id = t.bao_cao_id
      where b.don_vi_id = ? and b.ngay >= ?
      order by b.ngay, t.id`,
    donVi, tuNgay,
  )
  const theoPhieu = new Map()
  for (const r of dong) theoPhieu.set(r.bao_cao_id, [...(theoPhieu.get(r.bao_cao_id) ?? []), r])

  let ton = (await conLaiTruoc(env, donVi, tuNgay))?.con_lai ?? null
  const lenh = []
  for (const [id, ds] of theoPhieu) {
    const sau = {}
    let noiTru = 0
    for (const r of ds) {
      const soCu = ton ? ton[r.doi_tuong] ?? 0 : r.so_cu
      if (soCu !== r.so_cu) {
        lenh.push(['update bao_cao_ngay_thu_dung set so_cu = ? where id = ?', soCu, r.id])
      }
      sau[r.doi_tuong] = Math.max(conLai({ ...r, so_cu: soCu }), 0)
      if (laNoiTru(r.doi_tuong)) noiTru += sau[r.doi_tuong]
    }
    if (noiTru !== ds[0].so_bn_dieu_tri) {
      lenh.push(['update bao_cao_ngay set so_bn_dieu_tri = ? where id = ?', noiTru, id])
    }
    ton = sau
  }
  if (lenh.length) await loat(env, lenh)
}

/** Bảng biến động của một ngày + "Còn lại" của phiếu liền trước để làm số cũ. */
export async function thu_dung_ngay(p, { env, actor }) {
  const donVi = donViLoc(actor, idHoacNull(p.p_don_vi_id))
  const ngay = chuoi(p.p_ngay)
  if (donVi === null || !ngay) throw new LoiNghiepVu('Thiếu khoa hoặc ngày báo cáo')
  const hienTai = await tatCa(
    env,
    `select t.* from bao_cao_ngay_thu_dung t
       join bao_cao_ngay b on b.id = t.bao_cao_id
      where b.don_vi_id = ? and b.ngay = ?`,
    donVi, ngay,
  )
  return { hien_tai: hienTai, truoc: await conLaiTruoc(env, donVi, ngay) }
}

/** Tên DVKT hợp lệ để gợi ý: phải có chữ — bỏ các mục chỉ là số (số lượng gõ nhầm vào cột tên). */
export const laTenDvkt = (t) => /\p{L}/u.test(String(t ?? ''))

/** Danh mục DVKT để gợi ý khi nhập phiếu CLS — chỉ tên kỹ thuật, không lấy số. */
export async function ds_dvkt(p, { env }) {
  const rows = await tatCa(env, 'select id, ten from danh_muc_dvkt where active = 1')
  return sapXep(rows.filter((r) => laTenDvkt(r.ten)), (r) => r.ten)
}

/**
 * Danh sách đơn vị theo khối + số liệu báo cáo ngày đó (có thì hiện, chưa thì
 * để trống). Tổng số điều dưỡng lấy trực tiếp từ hồ sơ nhân sự đang làm việc.
 */
export async function ds_bao_cao_ngay(p, { env, actor }) {
  const ngay = chuoi(p.p_ngay)
  if (!ngay) throw new LoiNghiepVu('Thiếu ngày báo cáo')

  const khoi = KHOI[p.p_khoi ?? 'lam_sang'] ?? null
  // Chỉ liệt kê đơn vị được cấu hình phải nộp báo cáo ngày
  const dieu = ['d.active = 1', 'd.bc_ngay = 1', DK_PHAI_BAO_CAO]
  const tham = [ngay]
  if (laDDTruong(actor)) {
    dieu.push('d.id = ?')
    tham.push(actor.don_vi_id)
  }
  if (khoi) dieu.push(`d.khoi in (${khoi.map(() => '?').join(', ')})`)

  const rows = await tatCa(
    env,
    `select d.id as don_vi_id, d.ma, d.ten, d.khoi,
            d.giuong_ke_hoach as giuong_ke_hoach_dv,
            b.id as bao_cao_id, b.nguoi_bao_cao_id, u.ho_ten as nguoi_bao_cao,
            ${SQL_DEM_NHAN_LUC} as tong_dd,
            b.nghi_truc, b.nghi_phep, b.cong_tac, b.vong_ngoai, b.truc_tiep_cham_soc,
            b.so_bn_dieu_tri, b.giuong_ke_hoach, b.nb_csc1, b.nb_csc2_3, b.y_kien,
            b.dd_ngoai_tru, b.so_bn_ngoai_tru
       from don_vi d
       left join bao_cao_ngay b on b.don_vi_id = d.id and b.ngay = ?
       left join nguoi_dung u on u.id = b.nguoi_bao_cao_id
      where ${dieu.join(' and ')}`,
    ...tham, ...(khoi ?? []),
  )

  const kq = sapXep(rows, (r) => r.khoi, (r) => r.ten)
  return p.p_khoi === 'cls' ? ganDvkt(env, kq) : kq
}

/**
 * Danh sách các báo cáo ngày ĐÃ NỘP trong một khoảng ngày (dùng cho màn quản
 * lý báo cáo ngày với bộ lọc Tất cả / theo tháng / theo khoảng). Mỗi dòng là
 * một phiếu của một khoa trong một ngày. Khác với ds_bao_cao_ngay (liệt kê cả
 * khoa chưa nộp cho đúng MỘT ngày), hàm này chỉ trả phiếu thực sự có.
 * p_tu / p_den để trống nghĩa là không giới hạn (Tất cả).
 */
export async function ds_bao_cao_ngay_ky(p, { env, actor }) {
  const khoi = KHOI[p.p_khoi ?? 'lam_sang'] ?? null
  const dieu = ['1 = 1']
  const tham = []
  if (laDDTruong(actor)) {
    dieu.push('d.id = ?')
    tham.push(actor.don_vi_id)
  }
  if (khoi) {
    dieu.push(`d.khoi in (${khoi.map(() => '?').join(', ')})`)
    tham.push(...khoi)
  }
  const tu = chuoi(p.p_tu)
  const den = chuoi(p.p_den)
  if (tu) { dieu.push('b.ngay >= ?'); tham.push(tu) }
  if (den) { dieu.push('b.ngay <= ?'); tham.push(den) }

  const rows = await tatCa(
    env,
    `select d.id as don_vi_id, d.ma, d.ten, d.khoi,
            d.giuong_ke_hoach as giuong_ke_hoach_dv,
            b.id as bao_cao_id, b.ngay, b.nguoi_bao_cao_id, u.ho_ten as nguoi_bao_cao,
            ${SQL_DEM_NHAN_LUC} as tong_dd,
            b.nghi_truc, b.nghi_phep, b.cong_tac, b.vong_ngoai, b.truc_tiep_cham_soc,
            b.so_bn_dieu_tri, b.giuong_ke_hoach, b.nb_csc1, b.nb_csc2_3, b.y_kien,
            b.dd_ngoai_tru, b.so_bn_ngoai_tru
       from bao_cao_ngay b
       join don_vi d on d.id = b.don_vi_id
       left join nguoi_dung u on u.id = b.nguoi_bao_cao_id
      where ${dieu.join(' and ')}`,
    ...tham,
  )

  // Mới nhất lên trước; cùng ngày thì gom theo khối rồi tên khoa.
  const kq = sapXep(rows, { lay: (r) => r.ngay, giam: true }, (r) => r.khoi, (r) => r.ten)
  return p.p_khoi === 'cls' ? ganDvkt(env, kq) : kq
}

export async function luu_bao_cao_ngay(p, { env, actor }) {
  doiVaiTro(actor, ['admin', 'phong_dd', 'dd_truong'])

  const donVi = laDDTruong(actor) ? actor.don_vi_id : idHoacNull(p.p_don_vi_id)
  if (laDDTruong(actor) && idHoacNull(p.p_don_vi_id) !== actor.don_vi_id) {
    throw new LoiNghiepVu('Không có quyền báo cáo thay khoa khác', 403)
  }
  if (donVi === null) throw new LoiNghiepVu('Chưa chọn khoa')

  const ngay = chuoi(p.p_ngay)
  if (!ngay) throw new LoiNghiepVu('Thiếu ngày báo cáo')
  // Cho báo bù ngày trước, không cho báo trước cho ngày chưa tới
  if (ngay > homNay()) throw new LoiNghiepVu('Không thể báo cáo cho ngày trong tương lai')
  await batBuocBaoCao(env, donVi, 'bc_ngay', 'báo cáo ngày')

  // p_ngay_cu: ngày gốc của phiếu đang sửa (trống = tạo phiếu mới). Mỗi khoa chỉ
  // có một phiếu mỗi ngày → tạo mới / đổi ngày sang ngày đã có phiếu thì báo trùng.
  const ngayCu = chuoi(p.p_ngay_cu)
  const cu = await dongDau(
    env, 'select nguoi_bao_cao_id from bao_cao_ngay where don_vi_id = ? and ngay = ?', donVi, ngay,
  )
  const doiNgay = Boolean(ngayCu) && ngayCu !== ngay
  if (cu && (!ngayCu || doiNgay)) {
    const [y, m, dd] = ngay.split('-')
    throw new LoiNghiepVu(`Khoa đã có báo cáo ngày ${dd}/${m}/${y} — chọn ngày khác`, 409)
  }
  // Phiếu đã có: chỉ người tạo hoặc admin mới sửa được.
  if (cu) batBuocChuSoHuu(actor, cu.nguoi_bao_cao_id, 'sửa báo cáo ngày')
  let idDoiNgay = null
  if (doiNgay) {
    const goc = await dongDau(
      env, 'select id, nguoi_bao_cao_id from bao_cao_ngay where don_vi_id = ? and ngay = ?', donVi, ngayCu,
    )
    if (!goc) throw new LoiNghiepVu('Không tìm thấy phiếu gốc để đổi ngày', 404)
    batBuocChuSoHuu(actor, goc.nguoi_bao_cao_id, 'sửa báo cáo ngày')
    idDoiNgay = goc.id
  }

  const d = p.p_data || {}
  // Ô giường để trống thì lấy số giường kế hoạch trong danh mục đơn vị
  const giuongDv = Number(
    await oDau(env, 'select giuong_ke_hoach from don_vi where id = ?', donVi),
  )
  const khoiDv = await oDau(env, 'select khoi from don_vi where id = ?', donVi)
  const laCls = khoiDv === 'cls'
  // Khoa CLS không có giường / người bệnh điều trị / vòng ngoài.
  const giuong = laCls ? 0 : nguyenDuong(d.giuong_ke_hoach) || nguyenDuong(giuongDv)

  const nghiTruc = nguyenDuong(d.nghi_truc)
  const nghiPhep = nguyenDuong(d.nghi_phep)
  const congTac = nguyenDuong(d.cong_tac)
  const vongNgoai = laCls ? 0 : nguyenDuong(d.vong_ngoai)
  const ddNgoaiTru = laCls ? 0 : nguyenDuong(d.dd_ngoai_tru)
  const bnNgoaiTru = laCls ? 0 : nguyenDuong(d.so_bn_ngoai_tru)

  // Có bảng biến động: số cũ lấy từ phiếu liền trước (không tin số gửi lên), số
  // NB nội trú = tổng còn lại. Phiếu cũ không có bảng thì giữ số nhập tay.
  // Đổi ngày: dời phiếu sang ngày mới TRƯỚC khi lấy "phiếu liền trước", để phiếu
  // không tự lấy chính nó làm số cũ; upsert bên dưới ghi số liệu vào chính phiếu đó.
  if (idDoiNgay) await chay(env, 'update bao_cao_ngay set ngay = ? where id = ?', ngay, idDoiNgay)
  const thuDung = laCls ? null : docThuDung(d.thu_dung)
  if (thuDung) {
    const truoc = await conLaiTruoc(env, donVi, ngay)
    if (truoc) for (const r of thuDung) r.so_cu = truoc.con_lai[r.doi_tuong] ?? 0
    const am = thuDung.find((r) => conLai(r) < 0)
    if (am) {
      // Trả phiếu về ngày cũ, không để dời dở dang.
      if (idDoiNgay) await chay(env, 'update bao_cao_ngay set ngay = ? where id = ?', ngayCu, idDoiNgay)
      const ten = DOI_TUONG_THU_DUNG.find((x) => x.ma === am.doi_tuong).ten
      throw new LoiNghiepVu(`Dòng "${ten}" có số giảm lớn hơn số cũ + số tăng`)
    }
  }
  const bnNoiTru = laCls ? 0 : thuDung ? tongNoiTru(thuDung) : nguyenDuong(d.so_bn_dieu_tri)

  // Số ĐD trực tiếp chăm sóc NB NỘI TRÚ = số có mặt − số vòng ngoài (lĩnh thuốc,
  // chạy ngoài...) − số ĐD chăm sóc ngoại trú. Tổng số ĐD lấy từ hồ sơ nhân sự đang làm việc, không nhập tay.
  // Với khoa CLS, cột này chốt "số KTV làm việc" (= tổng KTV − tổng vắng).
  const tongDd = await demNhanLucBaoCao(env, donVi)
  const trucTiep = Math.max(tongDd - nghiTruc - nghiPhep - congTac - vongNgoai - ddNgoaiTru, 0)

  const dong = await dongDau(
    env,
    `insert into bao_cao_ngay
       (don_vi_id, ngay, nguoi_bao_cao_id, nghi_truc, nghi_phep, cong_tac, vong_ngoai,
        truc_tiep_cham_soc, so_bn_dieu_tri, giuong_ke_hoach, nb_csc1, nb_csc2_3, y_kien,
        dd_ngoai_tru, so_bn_ngoai_tru)
     values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     on conflict (don_vi_id, ngay) do update set
       nghi_truc          = excluded.nghi_truc,
       nghi_phep          = excluded.nghi_phep,
       cong_tac           = excluded.cong_tac,
       vong_ngoai         = excluded.vong_ngoai,
       truc_tiep_cham_soc = excluded.truc_tiep_cham_soc,
       so_bn_dieu_tri     = excluded.so_bn_dieu_tri,
       giuong_ke_hoach    = excluded.giuong_ke_hoach,
       nb_csc1            = excluded.nb_csc1,
       nb_csc2_3          = excluded.nb_csc2_3,
       y_kien             = excluded.y_kien,
       dd_ngoai_tru       = excluded.dd_ngoai_tru,
       so_bn_ngoai_tru    = excluded.so_bn_ngoai_tru,
       updated_at         = ?
     returning id`,
    donVi, ngay, actor.id, nghiTruc, nghiPhep, congTac, vongNgoai, trucTiep,
    bnNoiTru, giuong,
    laCls ? 0 : nguyenDuong(d.nb_csc1), laCls ? 0 : nguyenDuong(d.nb_csc2_3), chuoi(d.y_kien),
    ddNgoaiTru, bnNgoaiTru,
    bayGio(),
  )

  if (thuDung) {
    const cot = ['doi_tuong', 'so_cu', ...COT_THU_DUNG]
    await loat(env, [
      ['delete from bao_cao_ngay_thu_dung where bao_cao_id = ?', dong.id],
      ...thuDung.map((r) => [
        `insert into bao_cao_ngay_thu_dung (bao_cao_id, ${cot.join(', ')})
         values (?, ${cot.map(() => '?').join(', ')})`,
        dong.id, ...cot.map((c) => r[c]),
      ]),
    ])
  }
  // Chuỗi số cũ/còn lại tính lại từ ngày sớm hơn (ngày gốc hoặc ngày mới).
  if (thuDung || doiNgay) {
    await noiLaiThuDung(env, donVi, doiNgay && ngayCu < ngay ? ngayCu : ngay)
  }

  if (laCls) {
    // Ghi đè toàn bộ bảng DVKT của phiếu, và bổ sung tên mới vào danh mục —
    // tất cả trong một lô để không bao giờ ghi dở dang.
    const dong2 = [
      ...docDongDvkt(d.dvkt_thuc_hien, 'thuc_hien'),
      ...docDongDvkt(d.dvkt_tu_choi, 'tu_choi'),
    ]
    const tenMoi = [...new Map(dong2.filter((x) => laTenDvkt(x.ten_dvkt)).map((x) => [x.ten_dvkt.toLowerCase(), x.ten_dvkt])).values()]
    await loat(env, [
      ['delete from bao_cao_ngay_dvkt where bao_cao_id = ?', dong.id],
      ...dong2.map((x, i) => [
        `insert into bao_cao_ngay_dvkt
           (bao_cao_id, loai, thu_tu, ten_dvkt, noi_tru, ngoai_tru, ghi_chu, khoa_chi_dinh, ly_do)
         values (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        dong.id, x.loai, i, x.ten_dvkt, x.noi_tru, x.ngoai_tru, x.ghi_chu, x.khoa_chi_dinh, x.ly_do,
      ]),
      ...tenMoi.map((ten) => ['insert or ignore into danh_muc_dvkt (ten) values (?)', ten]),
    ])
  }
  return dong.id
}

export async function xoa_bao_cao_ngay(p, { env, actor }) {
  doiVaiTro(actor, ['admin', 'phong_dd', 'dd_truong'])
  const id = idHoacNull(p.p_id)
  const cu = await dongDau(env, 'select nguoi_bao_cao_id, don_vi_id, ngay from bao_cao_ngay where id = ?', id)
  if (!cu) throw new LoiNghiepVu('Không tìm thấy báo cáo', 404)
  batBuocChuSoHuu(actor, cu.nguoi_bao_cao_id, 'xoá báo cáo ngày')
  await loat(env, [
    ['delete from bao_cao_ngay_dvkt where bao_cao_id = ?', id],
    ['delete from bao_cao_ngay_thu_dung where bao_cao_id = ?', id],
    ['delete from bao_cao_ngay where id = ?', id],
  ])
  await noiLaiThuDung(env, cu.don_vi_id, cu.ngay)
}
