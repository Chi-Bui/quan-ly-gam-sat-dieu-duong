// worker/rpc/nhan-su.js — hồ sơ điều dưỡng (khác bảng tài khoản nguoi_dung).
import { tatCa, dongDau, oDau, chay, loat } from '../lib/db.js'
import { LoiNghiepVu } from '../lib/loi.js'
import { doiVaiTro, laDDTruong, donViLoc } from '../lib/auth.js'
import { chuoi, idHoacNull, chua, sapXep } from '../lib/tien-ich.js'
import { cauGhiLog, soSanh, COT_THEO_DOI, TRUONG_THEO_DOI } from '../lib/nhat-ky.js'

const COT = `n.id, n.ho_ten, n.don_vi_id, (d.ma || ' - ' || d.ten) as ten_don_vi, d.ma as ma_don_vi,
  n.avatar_url, n.gioi_tinh, n.ngay_sinh, n.trinh_do, n.chuc_danh, n.so_cchn,
  n.ngay_cap_cchn, n.pham_vi_hanh_nghe, n.han_cchn, n.so_dien_thoai,
  n.bat_dau_cong_tac, n.doi_tuong, n.loai, n.hoc_viec_tu, n.hoc_viec_den,
  n.thu_viec_tu, n.thu_viec_den, n.hd_ky_ngay, n.hd_het_ngay, n.trang_thai, n.ghi_chu`

export async function ds_nhan_su(p, { env, actor }) {
  // ĐD trưởng bị khoá cứng vào đơn vị của mình, không nhận p_don_vi_id từ client
  const loc = donViLoc(actor, idHoacNull(p.p_don_vi_id))
  const trangThai = chuoi(p.p_trang_thai)
  const tuKhoa = chuoi(p.p_tu_khoa)

  const dieu = []
  const tham = []
  if (loc !== null) {
    dieu.push('n.don_vi_id = ?')
    tham.push(loc)
  }
  if (trangThai !== null) {
    dieu.push('n.trang_thai = ?')
    tham.push(trangThai)
  }

  const rows = await tatCa(
    env,
    `select ${COT} from nhan_su n join don_vi d on d.id = n.don_vi_id
     ${dieu.length ? `where ${dieu.join(' and ')}` : ''}`,
    ...tham,
  )

  // Lọc từ khoá ở tầng JS: LIKE của SQLite không bỏ qua hoa/thường với chữ có dấu
  const loc2 = tuKhoa
    ? rows.filter(
        (r) =>
          chua(r.ho_ten, tuKhoa) || chua(r.so_cchn, tuKhoa) || chua(r.so_dien_thoai, tuKhoa),
      )
    : rows

  return sapXep(loc2, (r) => r.ten_don_vi, (r) => r.ho_ten)
}

/** Danh sách rút gọn của MỘT khoa, dùng khi chọn người được giám sát. */
export async function ds_nhan_su_chon(p, { env, actor }) {
  doiVaiTro(actor, ['admin', 'phong_dd', 'dd_truong'])
  const rows = await tatCa(
    env,
    `select id, ho_ten, chuc_danh from nhan_su
      where don_vi_id = ? and trang_thai = 'dang_lam'`,
    idHoacNull(p.p_don_vi_id),
  )
  return sapXep(rows, (r) => r.ho_ten)
}

/**
 * Các mốc thời gian chỉ có nghĩa với đúng một Loại/Đối tượng. Lọc ở đây để
 * đổi Loại xong không còn sót dữ liệu cũ của loại trước.
 */
function mocThoiGian(d) {
  const loai = chuoi(d.loai)
  const doiTuong = chuoi(d.doi_tuong)
  return {
    loai,
    doiTuong,
    hoc_viec_tu: loai === 'hoc_viec' ? chuoi(d.hoc_viec_tu) : null,
    hoc_viec_den: loai === 'hoc_viec' ? chuoi(d.hoc_viec_den) : null,
    thu_viec_tu: loai === 'thu_viec' ? chuoi(d.thu_viec_tu) : null,
    thu_viec_den: loai === 'thu_viec' ? chuoi(d.thu_viec_den) : null,
    hd_ky_ngay: loai === 'chinh_thuc' && doiTuong === 'ldhd' ? chuoi(d.hd_ky_ngay) : null,
    hd_het_ngay: loai === 'chinh_thuc' && doiTuong === 'ldhd' ? chuoi(d.hd_het_ngay) : null,
  }
}

/**
 * Ghi nhật ký nhưng KHÔNG để lỗi nhật ký chặn thao tác chính. Việc lưu hồ sơ
 * là bắt buộc; ghi vết chỉ là phụ trợ — nếu bảng nhan_su_log chưa có (CSDL chưa
 * chạy migration nhật ký) hoặc trục trặc, vẫn phải lưu được hồ sơ.
 */
async function ghiLogAnToan(env, cau) {
  try {
    await chay(env, ...cau)
  } catch (e) {
    console.error('Ghi nhật ký nhân sự thất bại (bỏ qua, không chặn lưu):', e?.message || e)
  }
}

export async function luu_nhan_su(p, { env, actor }) {
  doiVaiTro(actor, ['admin', 'phong_dd', 'dd_truong'])
  const id = idHoacNull(p.p_id)
  const d = p.p_data || {}

  const donVi = laDDTruong(actor) ? actor.don_vi_id : idHoacNull(d.don_vi_id)
  if (donVi === null) throw new LoiNghiepVu('Thiếu đơn vị của nhân sự')

  const hoTen = chuoi(d.ho_ten)
  if (!hoTen) throw new LoiNghiepVu('Thiếu họ tên')

  if (id !== null && laDDTruong(actor)) {
    const cu = await oDau(env, 'select don_vi_id from nhan_su where id = ?', id)
    if (cu !== actor.don_vi_id) {
      throw new LoiNghiepVu('Không có quyền sửa nhân sự của đơn vị khác', 403)
    }
  }

  const m = mocThoiGian(d)
  // Bản ghi dạng object (không phải mảng vị trí) để vừa dựng câu SQL vừa đem so
  // với bản cũ dựng nhật ký — hai đường dùng chung một nguồn, không lệch nhau.
  const banGhi = {
    ho_ten: hoTen,
    don_vi_id: donVi,
    avatar_url: chuoi(d.avatar_url),
    gioi_tinh: chuoi(d.gioi_tinh),
    ngay_sinh: chuoi(d.ngay_sinh),
    trinh_do: chuoi(d.trinh_do),
    chuc_danh: chuoi(d.chuc_danh),
    so_cchn: chuoi(d.so_cchn),
    ngay_cap_cchn: chuoi(d.ngay_cap_cchn),
    pham_vi_hanh_nghe: chuoi(d.pham_vi_hanh_nghe),
    han_cchn: chuoi(d.han_cchn),
    so_dien_thoai: chuoi(d.so_dien_thoai),
    bat_dau_cong_tac: chuoi(d.bat_dau_cong_tac),
    doi_tuong: m.doiTuong,
    loai: m.loai,
    hoc_viec_tu: m.hoc_viec_tu,
    hoc_viec_den: m.hoc_viec_den,
    thu_viec_tu: m.thu_viec_tu,
    thu_viec_den: m.thu_viec_den,
    hd_ky_ngay: m.hd_ky_ngay,
    hd_het_ngay: m.hd_het_ngay,
    trang_thai: chuoi(d.trang_thai) ?? 'dang_lam',
    ghi_chu: chuoi(d.ghi_chu),
  }
  const COT_GHI = [
    'ho_ten', 'don_vi_id', 'avatar_url', 'gioi_tinh', 'ngay_sinh', 'trinh_do', 'chuc_danh',
    'so_cchn', 'ngay_cap_cchn', 'pham_vi_hanh_nghe', 'han_cchn', 'so_dien_thoai',
    'bat_dau_cong_tac', 'doi_tuong', 'loai', 'hoc_viec_tu', 'hoc_viec_den',
    'thu_viec_tu', 'thu_viec_den', 'hd_ky_ngay', 'hd_het_ngay', 'trang_thai', 'ghi_chu',
  ]
  const gt = COT_GHI.map((c) => banGhi[c])

  if (id === null) {
    const meta = await chay(
      env,
      `insert into nhan_su
         (ho_ten, don_vi_id, avatar_url, gioi_tinh, ngay_sinh, trinh_do, chuc_danh, so_cchn,
          ngay_cap_cchn, pham_vi_hanh_nghe, han_cchn, so_dien_thoai, bat_dau_cong_tac,
          doi_tuong, loai, hoc_viec_tu, hoc_viec_den, thu_viec_tu, thu_viec_den,
          hd_ky_ngay, hd_het_ngay, trang_thai, ghi_chu)
       values (${gt.map(() => '?').join(', ')})`,
      ...gt,
    )
    await ghiLogAnToan(env, cauGhiLog(meta.last_row_id, 'them', actor, null, hoTen))
    return meta.last_row_id
  }

  // Đọc bản cũ TRƯỚC khi ghi đè để biết đúng những gì thay đổi
  const banCu = await dongDau(env, `select ${COT_THEO_DOI} from nhan_su where id = ?`, id)
  if (!banCu) throw new LoiNghiepVu('Không tìm thấy hồ sơ nhân sự', 404)
  const thayDoi = soSanh(banCu, banGhi)

  const lenhSua = [
    `update nhan_su set
       ho_ten = ?, don_vi_id = ?, avatar_url = ?, gioi_tinh = ?, ngay_sinh = ?, trinh_do = ?,
       chuc_danh = ?, so_cchn = ?, ngay_cap_cchn = ?, pham_vi_hanh_nghe = ?, han_cchn = ?,
       so_dien_thoai = ?, bat_dau_cong_tac = ?, doi_tuong = ?, loai = ?,
       hoc_viec_tu = ?, hoc_viec_den = ?, thu_viec_tu = ?, thu_viec_den = ?,
       hd_ky_ngay = ?, hd_het_ngay = ?, trang_thai = ?, ghi_chu = ?
     where id = ?`,
    ...gt, id,
  ]

  // Lưu hồ sơ TRƯỚC (bắt buộc phải xong), rồi mới ghi nhật ký (phụ trợ, không
  // chặn lưu). Bấm Lưu mà không đổi gì thì bỏ qua nhật ký cho khỏi đầy dòng rỗng.
  await chay(env, ...lenhSua)
  if (thayDoi.length) {
    await ghiLogAnToan(env, cauGhiLog(id, 'sua', actor, thayDoi, hoTen))
  }
  return id
}

/**
 * Chuyển khoa (đổi đơn vị) cho MỘT hồ sơ nhân sự.
 *   - admin / phong_dd : chuyển bất kỳ hồ sơ nào sang bất kỳ đơn vị nào.
 *   - dd_truong        : chỉ chuyển hồ sơ ĐANG thuộc đơn vị mình sang đơn vị
 *                        khác (đưa nhân viên đi khỏi khoa). Sau khi chuyển, hồ
 *                        sơ thuộc khoa mới nên ĐD trưởng khoa cũ không còn thấy
 *                        hay sửa được nữa — đúng như một lần điều chuyển thật.
 * Ghi nhật ký hành động 'chuyen_khoa' kèm thay đổi đơn vị để tra được ai đã
 * chuyển, từ khoa nào sang khoa nào.
 */
export async function chuyen_khoa_nhan_su(p, { env, actor }) {
  doiVaiTro(actor, ['admin', 'phong_dd', 'dd_truong'])
  const id = idHoacNull(p.p_id)
  if (id === null) throw new LoiNghiepVu('Thiếu mã hồ sơ nhân sự')
  const donViMoi = idHoacNull(p.p_don_vi_id)
  if (donViMoi === null) throw new LoiNghiepVu('Chưa chọn đơn vị chuyển đến')

  const ho = await dongDau(env, 'select ho_ten, don_vi_id from nhan_su where id = ?', id)
  if (!ho) throw new LoiNghiepVu('Không tìm thấy hồ sơ nhân sự', 404)

  if (laDDTruong(actor) && ho.don_vi_id !== actor.don_vi_id) {
    throw new LoiNghiepVu('Không có quyền chuyển khoa nhân sự của đơn vị khác', 403)
  }
  if (donViMoi === ho.don_vi_id) throw new LoiNghiepVu('Nhân sự đã thuộc đơn vị này')

  const coDonVi = await oDau(env, 'select id from don_vi where id = ?', donViMoi)
  if (coDonVi === null) throw new LoiNghiepVu('Đơn vị chuyển đến không tồn tại', 404)

  await loat(env, [
    ['update nhan_su set don_vi_id = ? where id = ?', donViMoi, id],
    cauGhiLog(id, 'chuyen_khoa', actor,
      [{ truong: 'don_vi_id', cu: String(ho.don_vi_id), moi: String(donViMoi) }], ho.ho_ten),
  ])
  return id
}

/** Nhật ký thay đổi của một hồ sơ, mới nhất lên đầu. */
export async function ds_nhat_ky_nhan_su(p, { env, actor }) {
  doiVaiTro(actor, ['admin', 'phong_dd', 'dd_truong'])
  const id = idHoacNull(p.p_nhan_su_id)
  if (id === null) throw new LoiNghiepVu('Thiếu mã hồ sơ nhân sự')

  // ĐD trưởng chỉ xem được nhật ký hồ sơ đơn vị mình. Hồ sơ đã xoá hẳn thì
  // không còn đơn vị để đối chiếu -> chỉ admin/phòng ĐD xem được.
  if (laDDTruong(actor)) {
    const dv = await oDau(env, 'select don_vi_id from nhan_su where id = ?', id)
    if (dv !== actor.don_vi_id) {
      throw new LoiNghiepVu('Không có quyền xem nhật ký hồ sơ của đơn vị khác', 403)
    }
  }

  const rows = await tatCa(
    env,
    `select l.id, l.nhan_su_id, l.ho_ten, l.hanh_dong, l.thay_doi, l.thoi_diem,
            coalesce(u.ho_ten, l.nguoi_thao_tac) as nguoi_thao_tac
       from nhan_su_log l
       left join nguoi_dung u on u.id = l.nguoi_dung_id
      where l.nhan_su_id = ?
      order by l.thoi_diem desc, l.id desc`,
    id,
  )

  return rows.map((r) => {
    let thayDoi = []
    try {
      const v = r.thay_doi ? JSON.parse(r.thay_doi) : []
      if (Array.isArray(v)) thayDoi = v
    } catch {
      thayDoi = [] // dữ liệu hỏng thì coi như không có, không làm sập trang
    }
    return { ...r, thay_doi: thayDoi }
  })
}

/**
 * Trả 'da_xoa' | 'da_chuyen_nghi'.
 * admin/phong_dd xoá hẳn mọi hồ sơ; phiếu giám sát cũ được giữ lại, tên người
 * được giám sát chuyển thành tên tự do để báo cáo cũ không đổi số liệu.
 * ĐD trưởng chỉ xoá hẳn được hồ sơ chưa có phiếu giám sát, còn lại chuyển "Đã nghỉ".
 */
export async function xoa_nhan_su(p, { env, actor }) {
  doiVaiTro(actor, ['admin', 'phong_dd', 'dd_truong'])
  const id = idHoacNull(p.p_id)

  const ho = await dongDau(env, 'select ho_ten, don_vi_id from nhan_su where id = ?', id)
  if (!ho) throw new LoiNghiepVu('Không tìm thấy hồ sơ nhân sự', 404)
  if (laDDTruong(actor) && ho.don_vi_id !== actor.don_vi_id) {
    throw new LoiNghiepVu('Không có quyền xoá nhân sự của đơn vị khác', 403)
  }

  const coPhieu = Number(await oDau(env, 'select count(*) from giam_sat where nhan_su_id = ?', id)) > 0
  if (coPhieu) {
    if (laDDTruong(actor)) {
      await loat(env, [
        ["update nhan_su set trang_thai = 'nghi' where id = ?", id],
        cauGhiLog(id, 'chuyen_nghi', actor,
          [{ truong: 'trang_thai', cu: 'dang_lam', moi: 'nghi' }], ho.ho_ten),
      ])
      return 'da_chuyen_nghi'
    }
    await chay(
      env,
      `update giam_sat
          set nguoi_duoc_gs = coalesce(nullif(nguoi_duoc_gs, ''), ?), nhan_su_id = null
        where nhan_su_id = ?`,
      ho.ho_ten, id,
    )
  }

  // Nhật ký ghi TRƯỚC khi xoá: nhan_su_log không đặt khoá ngoại nên dòng log
  // sống sót, đó mới là lúc cần tra "ai đã xoá hồ sơ này".
  await loat(env, [
    cauGhiLog(id, 'xoa', actor, null, ho.ho_ten),
    ['delete from nhan_su where id = ?', id],
  ])
  return 'da_xoa'
}

/**
 * Xoá HÀNG LOẠT hồ sơ theo đúng bộ lọc đang xem (đơn vị + trạng thái).
 * Client gửi bộ lọc chứ không gửi danh sách id: server tự tìm lại đúng tập hồ
 * sơ nên không xoá nhầm dòng vừa có người khác thêm/sửa.
 *
 * Mỗi hồ sơ xử lý y hệt nút xoá từng dòng:
 *   - còn phiếu giám sát + ĐD trưởng  -> chuyển "Đã nghỉ" (giữ vết cho đơn vị)
 *   - còn phiếu giám sát + admin/phòng -> gỡ liên kết, tên giữ lại trong phiếu
 *   - chưa có phiếu nào               -> xoá hẳn
 *
 * Xoá toàn viện (không chọn đơn vị) CHỈ admin làm được — mất trắng hồ sơ của
 * 72 khoa là việc không sửa lại được bằng thao tác nào trong app.
 */
export async function xoa_nhan_su_hang_loat(p, { env, actor }) {
  doiVaiTro(actor, ['admin', 'phong_dd', 'dd_truong'])

  const loc = donViLoc(actor, idHoacNull(p.p_don_vi_id))
  if (loc === null && actor.vai_tro !== 'admin') {
    throw new LoiNghiepVu(
      'Chỉ tài khoản quản trị mới xoá được toàn viện. Hãy chọn một đơn vị cụ thể.',
      403,
    )
  }

  const dieu = []
  const tham = []
  if (loc !== null) {
    dieu.push('n.don_vi_id = ?')
    tham.push(loc)
  }
  const trangThai = chuoi(p.p_trang_thai)
  if (trangThai !== null) {
    dieu.push('n.trang_thai = ?')
    tham.push(trangThai)
  }

  const ds = await tatCa(
    env,
    `select n.id, n.ho_ten,
            exists (select 1 from giam_sat g where g.nhan_su_id = n.id) as co_giam_sat
       from nhan_su n
     ${dieu.length ? `where ${dieu.join(' and ')}` : ''}`,
    ...tham,
  )
  if (!ds.length) return { da_xoa: 0, da_chuyen_nghi: 0 }

  const cauLenh = []
  let daXoa = 0
  let daChuyenNghi = 0

  for (const n of ds) {
    if (n.co_giam_sat && laDDTruong(actor)) {
      cauLenh.push(["update nhan_su set trang_thai = 'nghi' where id = ?", n.id])
      cauLenh.push(cauGhiLog(n.id, 'chuyen_nghi', actor,
        [{ truong: 'trang_thai', cu: 'dang_lam', moi: 'nghi' }], n.ho_ten))
      daChuyenNghi++
      continue
    }
    if (n.co_giam_sat) {
      cauLenh.push([
        `update giam_sat
            set nguoi_duoc_gs = coalesce(nullif(nguoi_duoc_gs, ''), ?), nhan_su_id = null
          where nhan_su_id = ?`,
        n.ho_ten, n.id,
      ])
    }
    cauLenh.push(cauGhiLog(n.id, 'xoa', actor, null, n.ho_ten))
    cauLenh.push(['delete from nhan_su where id = ?', n.id])
    daXoa++
  }

  // D1 giới hạn số câu lệnh mỗi lô, mà đây có thể là vài nghìn hồ sơ
  const CO_LO = 200
  for (let i = 0; i < cauLenh.length; i += CO_LO) {
    await loat(env, cauLenh.slice(i, i + CO_LO))
  }

  return { da_xoa: daXoa, da_chuyen_nghi: daChuyenNghi }
}

/**
 * Cập nhật hàng loạt một số trường của nhiều hồ sơ cùng lúc.
 * Chỉ đổi trường CÓ trong p_data (khoá vắng mặt = giữ nguyên), nên gọi với
 * {"doi_tuong":"quan"} thì các trường khác không bị xoá trắng.
 */
export async function cap_nhat_nhan_su_hang_loat(p, { env, actor }) {
  doiVaiTro(actor, ['admin', 'phong_dd', 'dd_truong'])

  const ids = (Array.isArray(p.p_ids) ? p.p_ids : []).map(idHoacNull).filter((v) => v !== null)
  if (!ids.length) throw new LoiNghiepVu('Chưa chọn hồ sơ nào')

  const d = p.p_data || {}
  const coKhoa = (k) => Object.prototype.hasOwnProperty.call(d, k)
  const dat = []
  const tham = []

  for (const k of ['doi_tuong', 'loai', 'pham_vi_hanh_nghe', 'ngay_cap_cchn', 'han_cchn']) {
    if (coKhoa(k)) {
      dat.push(`${k} = ?`)
      tham.push(chuoi(d[k]))
    }
  }
  if (!dat.length) throw new LoiNghiepVu('Chưa chọn trường nào để cập nhật')

  // Đổi Loại thì các mốc thời gian của loại cũ không còn ý nghĩa
  if (coKhoa('loai') && chuoi(d.loai) !== 'hoc_viec') dat.push('hoc_viec_tu = null', 'hoc_viec_den = null')
  if (coKhoa('loai') && chuoi(d.loai) !== 'thu_viec') dat.push('thu_viec_tu = null', 'thu_viec_den = null')
  if (coKhoa('loai') || coKhoa('doi_tuong')) {
    // coalesce(?, cot) = giá trị SAU khi cập nhật; SQLite tính vế phải trên dòng gốc
    const loaiMoi = coKhoa('loai') ? chuoi(d.loai) : null
    const dtMoi = coKhoa('doi_tuong') ? chuoi(d.doi_tuong) : null
    const dieu = "coalesce(?, loai) = 'chinh_thuc' and coalesce(?, doi_tuong) = 'ldhd'"
    dat.push(`hd_ky_ngay = case when ${dieu} then hd_ky_ngay else null end`)
    tham.push(loaiMoi, dtMoi)
    dat.push(`hd_het_ngay = case when ${dieu} then hd_het_ngay else null end`)
    tham.push(loaiMoi, dtMoi)
  }

  const cho = ids.map(() => '?').join(', ')
  const gioiHan = laDDTruong(actor) ? ' and don_vi_id = ?' : ''
  const thamLoc = [...ids, ...(laDDTruong(actor) ? [actor.don_vi_id] : [])]
  const dieuKien = `id in (${cho})${gioiHan}`

  // Câu update dùng biểu thức SQL (case when…) nên không đoán trước được giá
  // trị mới; đọc bản ghi trước và sau rồi so là cách duy nhất chắc chắn đúng.
  const doc = () =>
    tatCa(env, `select id, ${COT_THEO_DOI} from nhan_su where ${dieuKien}`, ...thamLoc)

  const truoc = new Map((await doc()).map((r) => [r.id, r]))
  const meta = await chay(
    env,
    `update nhan_su set ${dat.join(', ')} where ${dieuKien}`,
    ...tham, ...thamLoc,
  )
  const sau = await doc()

  const nhatKy = []
  for (const r of sau) {
    const thayDoi = soSanh(truoc.get(r.id) ?? {}, r, TRUONG_THEO_DOI)
    if (thayDoi.length) nhatKy.push(cauGhiLog(r.id, 'sua', actor, thayDoi, r.ho_ten))
  }
  for (let i = 0; i < nhatKy.length; i += 200) {
    await loat(env, nhatKy.slice(i, i + 200))
  }

  return meta.changes ?? 0
}

/* ─────────────── NHẬP EXCEL ─────────────── */

/** Cách xử lý khi hồ sơ trong file trùng tên với hồ sơ đã có trong cùng khoa. */
const KHI_TRUNG = ['them', 'bo_qua', 'ghi_de']

/** Khoá so trùng: cùng khoa + cùng họ tên (bỏ qua hoa/thường và khoảng trắng thừa). */
const khoaTrung = (hoTen, donViId) =>
  `${donViId}|${String(hoTen ?? '').normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase()}`

/** Cột mà file Excel phụ trách — ghi đè chỉ đụng đúng những cột này. */
const COT_NHAP = [
  'ho_ten', 'don_vi_id', 'gioi_tinh', 'ngay_sinh', 'trinh_do', 'chuc_danh', 'so_cchn',
  'ngay_cap_cchn', 'pham_vi_hanh_nghe', 'han_cchn', 'so_dien_thoai', 'bat_dau_cong_tac',
  'doi_tuong', 'loai', 'hoc_viec_tu', 'hoc_viec_den', 'thu_viec_tu', 'thu_viec_den',
  'hd_ky_ngay', 'hd_het_ngay', 'trang_thai', 'ghi_chu',
]

const DOI_TUONG_HOP_LE = ['quan', 'ldhd']
const LOAI_HOP_LE = ['chinh_thuc', 'hoc_viec', 'thu_viec']
const TRANG_THAI_HOP_LE = ['dang_lam', 'nghi']

// D1 tính MỖI truy vấn là một subrequest, mà Worker chỉ được 1000 subrequest cho
// một lượt gọi. Hỏi từng dòng thì quá 500 hồ sơ là gãy giữa chừng, nên toàn bộ
// lệnh ghi được gom thành lô — mỗi lô chỉ tốn một subrequest.
const CO_LO = 100

/**
 * Nhập Excel: p_rows = [{ho_ten, ma_don_vi|don_vi_id, gioi_tinh, ngay_sinh, ...}].
 *
 * p_khi_trung quyết định số phận hồ sơ TRÙNG TÊN trong cùng khoa:
 *   'them'   thêm mới bất kể (giữ nết cũ — hai người cùng tên vẫn là hai hồ sơ)
 *   'bo_qua' bỏ dòng đó, hồ sơ đang có giữ nguyên
 *   'ghi_de' cập nhật hồ sơ đang có bằng số liệu trong file
 *
 * Ghi đè chỉ đụng các cột trong file; ảnh đại diện và những gì Excel không có
 * đều giữ nguyên.
 */
export async function import_nhan_su(p, { env, actor }) {
  doiVaiTro(actor, ['admin', 'phong_dd', 'dd_truong'])
  const rows = Array.isArray(p.p_rows) ? p.p_rows : []
  const khiTrung = KHI_TRUNG.includes(p.p_khi_trung) ? p.p_khi_trung : 'them'

  // Đọc danh mục đơn vị MỘT lần thay vì tra theo từng dòng
  const donVi = await tatCa(env, 'select id, ma from don_vi')
  const theoMa = new Map(donVi.map((d) => [String(d.ma).trim().toUpperCase(), d.id]))
  const idCoThat = new Set(donVi.map((d) => d.id))

  // Hồ sơ đang có, chỉ cần khi phải so trùng
  const dangCo = new Map()
  if (khiTrung !== 'them') {
    for (const n of await tatCa(env, 'select id, ho_ten, don_vi_id from nhan_su')) {
      dangCo.set(khoaTrung(n.ho_ten, n.don_vi_id), n.id)
    }
  }

  const cauLenh = []
  const nhanDong = []          // cauLenh[i] thuộc về dòng nào, để báo lỗi đúng chỗ
  const loi = []
  let daThem = 0
  let daGhiDe = 0
  let daBoQua = 0

  for (let i = 0; i < rows.length; i++) {
    const r = rows[i] || {}
    const soDong = i + 1
    try {
      let donViId = actor.don_vi_id
      if (!laDDTruong(actor)) {
        donViId = idHoacNull(r.don_vi_id)
        if (donViId === null && chuoi(r.ma_don_vi)) {
          donViId = theoMa.get(String(r.ma_don_vi).trim().toUpperCase()) ?? null
        }
      }
      if (donViId === null || donViId === undefined || !idCoThat.has(donViId)) {
        throw new LoiNghiepVu(`Không tìm thấy đơn vị ${chuoi(r.ma_don_vi) ?? '(trống)'}`)
      }

      const hoTen = chuoi(r.ho_ten)
      if (!hoTen) throw new LoiNghiepVu('Thiếu họ tên')

      // Kiểm ràng buộc ngay tại đây: lô đã gửi đi mà hỏng thì cả lô cùng hỏng
      const m = mocThoiGian(r)
      if (m.doiTuong !== null && !DOI_TUONG_HOP_LE.includes(m.doiTuong)) {
        throw new LoiNghiepVu(`Đối tượng "${m.doiTuong}" không hợp lệ`)
      }
      if (m.loai !== null && !LOAI_HOP_LE.includes(m.loai)) {
        throw new LoiNghiepVu(`Loại "${m.loai}" không hợp lệ`)
      }
      const trangThai = chuoi(r.trang_thai) ?? 'dang_lam'
      if (!TRANG_THAI_HOP_LE.includes(trangThai)) {
        throw new LoiNghiepVu(`Trạng thái "${trangThai}" không hợp lệ`)
      }

      const gt = [
        hoTen, donViId, chuoi(r.gioi_tinh), chuoi(r.ngay_sinh), chuoi(r.trinh_do),
        chuoi(r.chuc_danh), chuoi(r.so_cchn), chuoi(r.ngay_cap_cchn),
        chuoi(r.pham_vi_hanh_nghe), chuoi(r.han_cchn), chuoi(r.so_dien_thoai),
        chuoi(r.bat_dau_cong_tac), m.doiTuong, m.loai,
        m.hoc_viec_tu, m.hoc_viec_den, m.thu_viec_tu, m.thu_viec_den,
        m.hd_ky_ngay, m.hd_het_ngay, trangThai, chuoi(r.ghi_chu),
      ]

      const khoa = khoaTrung(hoTen, donViId)
      const idCu = khiTrung === 'them' ? undefined : dangCo.get(khoa)

      if (idCu !== undefined) {
        if (khiTrung === 'bo_qua') {
          daBoQua++
          continue
        }
        cauLenh.push([
          `update nhan_su set ${COT_NHAP.map((c) => `${c} = ?`).join(', ')} where id = ?`,
          ...gt, idCu,
        ])
        nhanDong.push({ dong: soDong, ho_ten: hoTen, kieu: 'ghi_de', id: idCu })
        daGhiDe++
        continue
      }

      cauLenh.push([
        `insert into nhan_su (${COT_NHAP.join(', ')})
         values (${COT_NHAP.map(() => '?').join(', ')})`,
        ...gt,
      ])
      nhanDong.push({ dong: soDong, ho_ten: hoTen, kieu: 'them' })
      daThem++
      // Trùng ngay trong chính file cũng phải tính, không thì nhập hai lần một người
      if (khiTrung !== 'them') dangCo.set(khoa, -1)
    } catch (e) {
      loi.push({ dong: soDong, ho_ten: r.ho_ten ?? null, loi: e.message })
    }
  }

  // Ghi theo lô; lô nào hỏng thì báo đúng những dòng thuộc lô đó
  const nhatKy = []
  for (let i = 0; i < cauLenh.length; i += CO_LO) {
    const lo = cauLenh.slice(i, i + CO_LO)
    const nhan = nhanDong.slice(i, i + CO_LO)
    try {
      const kq = await loat(env, lo)
      // Dòng thêm mới chỉ biết id sau khi chạy: lấy từ meta của chính lô vừa ghi
      for (let j = 0; j < nhan.length; j++) {
        const n = nhan[j]
        const nsId = n.kieu === 'ghi_de' ? n.id : kq?.[j]?.meta?.last_row_id
        if (nsId) nhatKy.push(cauGhiLog(nsId, 'nhap_excel', actor, null, n.ho_ten))
      }
    } catch (e) {
      for (const n of nhan) {
        loi.push({ dong: n.dong, ho_ten: n.ho_ten, loi: e.message })
      }
      daThem = Math.max(daThem - lo.length, 0)
    }
  }

  // Nhật ký ghi sau, theo lô riêng: nhập Excel có thể vài trăm dòng, gộp chung
  // vào lô dữ liệu là vượt giới hạn số câu lệnh mỗi lô của D1.
  for (let i = 0; i < nhatKy.length; i += CO_LO) {
    await loat(env, nhatKy.slice(i, i + CO_LO))
  }

  return {
    thanh_cong: daThem + daGhiDe,
    da_them: daThem,
    da_ghi_de: daGhiDe,
    da_bo_qua: daBoQua,
    loi,
  }
}
