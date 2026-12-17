// worker/rpc/khoa-hoc.js — báo cáo Báo cáo khoa học (hội nghị) và Bài báo.
// Hai bảng cùng khuôn: mỗi dòng là một mục do đơn vị báo cáo, lọc theo khoảng
// kỳ của ngày báo cáo. Luật quyền giống NCKH / Sáng kiến: ĐD trưởng chỉ thấy
// và ghi được đơn vị mình; chỉ người tạo hoặc admin sửa/xoá.
import { tatCa, chay } from '../lib/db.js'
import { LoiNghiepVu } from '../lib/loi.js'
import { doiVaiTro, laDDTruong } from '../lib/auth.js'
import { batBuocBaoCao } from './danh-muc.js'
import { donViGhi, kiemQuyenSua } from './dtlt-nckh.js'
import { chuoi, idHoacNull, homNay, bayGio, dauThang, dauThangSau, sapXep } from '../lib/tien-ich.js'

/**
 * Dựng bộ ba RPC ds / luu / xoa cho một bảng báo cáo đơn vị.
 *   cot      các cột nội dung (ngoài don_vi_id, ngay_bao_cao, nguoi_bao_cao_id)
 *   batBuoc  cột bắt buộc nhập, kèm câu báo lỗi
 *   kiem     (tuỳ chọn) chuẩn hoá / kiểm tra giá trị: (cot, giaTri) => giaTri
 */
function bangBaoCao({ bang, coBaoCao, tenBaoCao, cot, batBuoc, kiem = (_, v) => v }) {
  async function ds(p, { env, actor }) {
    const dieu = []
    const tham = []
    if (laDDTruong(actor)) {
      dieu.push('b.don_vi_id = ?')
      tham.push(actor.don_vi_id)
    }
    const tuThang = Number(p.p_tu_thang)
    const tuNam = Number(p.p_tu_nam)
    const denThang = Number(p.p_den_thang)
    const denNam = Number(p.p_den_nam)
    const tu = Number.isInteger(tuThang) && Number.isInteger(tuNam) ? dauThang(tuNam, tuThang) : null
    const den =
      Number.isInteger(denThang) && Number.isInteger(denNam) ? dauThangSau(denNam, denThang) : null
    if (tu !== null && den !== null && den <= tu) {
      throw new LoiNghiepVu('Khoảng thời gian không hợp lệ: mốc đến trước mốc từ')
    }
    if (tu !== null) { dieu.push('b.ngay_bao_cao >= ?'); tham.push(tu) }
    if (den !== null) { dieu.push('b.ngay_bao_cao < ?'); tham.push(den) }

    const rows = await tatCa(
      env,
      `select b.id, b.ngay_bao_cao, u.ho_ten as nguoi_bao_cao, b.nguoi_bao_cao_id,
              b.don_vi_id, d.ma as ma_don_vi, (d.ma || ' - ' || d.ten) as ten_don_vi,
              ${cot.map((c) => `b.${c}`).join(', ')}
         from ${bang} b
         join don_vi d on d.id = b.don_vi_id
         left join nguoi_dung u on u.id = b.nguoi_bao_cao_id
       ${dieu.length ? `where ${dieu.join(' and ')}` : ''}`,
      ...tham,
    )
    return sapXep(rows, { lay: (r) => r.ngay_bao_cao, giam: true }, (r) => r.ten_don_vi)
  }

  async function luu(p, { env, actor }) {
    doiVaiTro(actor, ['admin', 'phong_dd', 'dd_truong'])
    const id = idHoacNull(p.p_id)
    const d = p.p_data || {}

    const donVi = donViGhi(actor, d)
    await batBuocBaoCao(env, donVi, coBaoCao, tenBaoCao)
    const giaTri = cot.map((c) => kiem(c, chuoi(d[c])))
    for (const [c, loi] of Object.entries(batBuoc)) {
      if (!giaTri[cot.indexOf(c)]) throw new LoiNghiepVu(loi)
    }
    const ngay = chuoi(d.ngay_bao_cao) ?? homNay()

    if (id === null) {
      const meta = await chay(
        env,
        `insert into ${bang} (don_vi_id, ngay_bao_cao, nguoi_bao_cao_id, ${cot.join(', ')})
         values (?, ?, ?, ${cot.map(() => '?').join(', ')})`,
        donVi, ngay, actor.id, ...giaTri,
      )
      return meta.last_row_id
    }

    await kiemQuyenSua(env, actor, bang, id, 'sửa')
    const meta = await chay(
      env,
      `update ${bang} set
         don_vi_id = ?, ngay_bao_cao = ?, ${cot.map((c) => `${c} = ?`).join(', ')}, updated_at = ?
       where id = ?`,
      donVi, ngay, ...giaTri, bayGio(), id,
    )
    if (!meta.changes) throw new LoiNghiepVu('Không tìm thấy báo cáo', 404)
    return id
  }

  async function xoa(p, { env, actor }) {
    doiVaiTro(actor, ['admin', 'phong_dd', 'dd_truong'])
    const id = idHoacNull(p.p_id)
    await kiemQuyenSua(env, actor, bang, id, 'xoá')
    await chay(env, `delete from ${bang} where id = ?`, id)
  }

  return { ds, luu, xoa }
}

const khoaHoc = bangBaoCao({
  bang: 'bao_cao_khoa_hoc',
  coBaoCao: 'bc_khoa_hoc',
  tenBaoCao: 'báo cáo khoa học',
  cot: ['ten_bao_cao', 'bao_cao_vien', 'hoi_nghi'],
  batBuoc: { ten_bao_cao: 'Thiếu tên báo cáo' },
})

const VAI_TRO = ['chinh', 'tham_gia']
const baiBao = bangBaoCao({
  bang: 'bao_cao_bai_bao',
  coBaoCao: 'bc_bai_bao',
  tenBaoCao: 'báo cáo bài báo',
  cot: ['ten_bai_bao', 'tac_gia', 'tap_chi', 'vai_tro', 'ngay_dang', 'link'],
  batBuoc: { ten_bai_bao: 'Thiếu tên bài báo' },
  kiem: (c, v) => {
    if (c === 'vai_tro' && v && !VAI_TRO.includes(v)) throw new LoiNghiepVu(`Vai trò không hợp lệ: ${v}`)
    if (c === 'link' && v && !/^https?:\/\//i.test(v)) return `https://${v}`
    return v
  },
})

export const ds_bao_cao_khoa_hoc = khoaHoc.ds
export const luu_bao_cao_khoa_hoc = khoaHoc.luu
export const xoa_bao_cao_khoa_hoc = khoaHoc.xoa
export const ds_bao_cao_bai_bao = baiBao.ds
export const luu_bao_cao_bai_bao = baiBao.luu
export const xoa_bao_cao_bai_bao = baiBao.xoa

/**
 * Số mục đã báo cáo trong NĂM p_nam của từng loại báo cáo hoạt động — hiện
 * trên thẻ menu Báo cáo. Tính theo ngày báo cáo; ĐD trưởng chỉ đếm khoa mình.
 */
const BANG_DEM = {
  dao_tao: 'bao_cao_dtlt',
  nghien_cuu: 'bao_cao_nckh',
  sang_kien: 'bao_cao_sang_kien',
  khoa_hoc: 'bao_cao_khoa_hoc',
  bai_bao: 'bao_cao_bai_bao',
}

export async function dem_bao_cao_nam(p, { env, actor }) {
  const nam = Number(p.p_nam)
  if (!Number.isInteger(nam)) throw new LoiNghiepVu('Thiếu năm')
  const tu = dauThang(nam, 1)
  const den = dauThang(nam + 1, 1)
  const loc = laDDTruong(actor) ? ' and don_vi_id = ?' : ''
  const thamLoc = laDDTruong(actor) ? [actor.don_vi_id] : []

  const dong = await tatCa(
    env,
    Object.entries(BANG_DEM)
      .map(
        ([k, bang]) =>
          `select '${k}' as loai, count(*) as so from ${bang}
            where ngay_bao_cao >= ? and ngay_bao_cao < ?${loc}`,
      )
      .join(' union all '),
    ...Object.keys(BANG_DEM).flatMap(() => [tu, den, ...thamLoc]),
  )
  return Object.fromEntries(dong.map((r) => [r.loai, Number(r.so)]))
}
