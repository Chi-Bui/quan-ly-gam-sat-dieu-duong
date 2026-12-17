// worker/lib/nhat-ky.js — ghi nhật ký thay đổi hồ sơ nhân sự.
//
// Mọi lối sửa hồ sơ đều đi qua đây: sửa từng hồ sơ, cập nhật hàng loạt, nhập
// Excel, xoá. Chỉ ghi những trường THỰC SỰ đổi giá trị — sửa số điện thoại thì
// nhật ký chỉ một dòng số điện thoại, không phải cả 23 trường.
//
// Hàm trả về CÂU LỆNH chứ không tự chạy, để chỗ gọi nhét chung vào `loat()` với
// chính lệnh sửa: hoặc cả hai cùng vào, hoặc không có gì vào — không bao giờ có
// chuyện sửa xong mà mất dấu vết.

/** Những trường của hồ sơ nhân sự có theo dõi thay đổi. */
export const TRUONG_THEO_DOI = [
  'ho_ten', 'don_vi_id', 'gioi_tinh', 'ngay_sinh', 'trinh_do', 'chuc_danh',
  'so_cchn', 'ngay_cap_cchn', 'pham_vi_hanh_nghe', 'han_cchn', 'so_dien_thoai',
  'bat_dau_cong_tac', 'doi_tuong', 'loai', 'hoc_viec_tu', 'hoc_viec_den',
  'thu_viec_tu', 'thu_viec_den', 'hd_ky_ngay', 'hd_het_ngay', 'trang_thai',
  'ghi_chu', 'avatar_url',
]

/** Danh sách cột đọc lên để so sánh — dùng chung cho mọi chỗ gọi. */
export const COT_THEO_DOI = TRUONG_THEO_DOI.join(', ')

/**
 * So sánh hai bản ghi, trả về mảng những trường đổi giá trị.
 * `null`, `undefined` và chuỗi rỗng coi là như nhau: ô trống trên biểu mẫu lúc
 * là '' lúc là null tuỳ đường đi, không thể coi đó là một lần sửa.
 */
export function soSanh(cu = {}, moi = {}, truong = TRUONG_THEO_DOI) {
  const chuan = (v) => (v === null || v === undefined || v === '' ? null : String(v))
  const ra = []
  for (const t of truong) {
    if (!Object.prototype.hasOwnProperty.call(moi, t)) continue // không gửi lên = không đổi
    const a = chuan(cu[t])
    const b = chuan(moi[t])
    if (a !== b) ra.push({ truong: t, cu: a, moi: b })
  }
  return ra
}

/**
 * Câu lệnh ghi một dòng nhật ký, dạng [sql, ...tham] để nhét vào `loat()`.
 *
 * @param nhanSuId  id hồ sơ
 * @param hanhDong  them | sua | xoa | chuyen_nghi | nhap_excel
 * @param actor     người đang thao tác
 * @param thayDoi   mảng {truong, cu, moi} — bỏ trống với thêm mới / xoá
 * @param hoTen     tên hồ sơ, chụp lại để hồ sơ xoá rồi vẫn đọc được nhật ký
 */
export function cauGhiLog(nhanSuId, hanhDong, actor, thayDoi = null, hoTen = null) {
  return [
    `insert into nhan_su_log
       (nhan_su_id, ho_ten, hanh_dong, thay_doi, nguoi_dung_id, nguoi_thao_tac)
     values (?, ?, ?, ?, ?, ?)`,
    nhanSuId,
    hoTen,
    hanhDong,
    thayDoi && thayDoi.length ? JSON.stringify(thayDoi) : null,
    actor?.id ?? null,
    actor?.ho_ten ?? null,
  ]
}
