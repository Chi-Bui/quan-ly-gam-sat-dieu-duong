// chung/thu-dung.js — bảng "Biến động người bệnh" (thu dung) của báo cáo ngày khối
// lâm sàng. Dùng chung cho biểu mẫu (src) và phần lưu / tổng hợp (worker).

/** Đối tượng người bệnh; noiTru = tính vào dòng "Cộng nội trú". */
export const DOI_TUONG_THU_DUNG = [
  { ma: 'bhyt_quan', ten: 'BHYT Quân', noiTru: true },
  { ma: 'chinh_sach', ten: 'Chính sách', noiTru: true },
  { ma: 'bhtq', ten: 'BHTQ', noiTru: true },
  { ma: 'bh_thuong', ten: 'BH thường', noiTru: true },
  { ma: 'dan', ten: 'Dân', noiTru: true },
  { ma: 'q_te', ten: 'Q tế', noiTru: true },
  { ma: 'khac', ten: 'Khác', noiTru: true },
  { ma: 'dt_ket_hop', ten: 'ĐT Kết hợp', noiTru: false },
  { ma: 'ngoai_tru', ten: 'Ngoại trú', noiTru: false },
  { ma: 'dt_tyc', ten: 'ĐT TYC', noiTru: false },
  { ma: 'dt_b_dong', ten: 'ĐT B. động', noiTru: false },
]

export const COT_TANG = [
  { ma: 'den_don_vi', ten: 'Đơn vị đến' },
  { ma: 'den_gia_dinh', ten: 'Gia đình đến' },
  { ma: 'den_chuyen_vien', ten: 'Chuyển viện đến' },
  { ma: 'den_chuyen_khoa', ten: 'Chuyển khoa đến' },
]

export const COT_GIAM = [
  { ma: 'di_khoi', ten: 'Khỏi' },
  { ma: 'di_chuyen_vien', ten: 'Chuyển viện' },
  { ma: 'di_chuyen_khoa', ten: 'Chuyển khoa' },
  { ma: 'di_nang_xin_ve', ten: 'Nặng xin về' },
  { ma: 'di_tu_vong', ten: 'Tử vong' },
  { ma: 'di_khac', ten: 'Khác' },
]

const n0 = (v) => Number(v) || 0
const cong = (r, cot) => cot.reduce((t, c) => t + n0(r[c.ma]), 0)

export const congTang = (r) => cong(r, COT_TANG)
export const congGiam = (r) => cong(r, COT_GIAM)
/** Còn lại = số cũ + cộng tăng − cộng giảm. */
export const conLai = (r) => n0(r.so_cu) + congTang(r) - congGiam(r)

export const laNoiTru = (ma) => DOI_TUONG_THU_DUNG.some((d) => d.ma === ma && d.noiTru)
/** Số NB điều trị nội trú của phiếu = tổng "Còn lại" các dòng nội trú. */
export const tongNoiTru = (ds) => ds.filter((r) => laNoiTru(r.doi_tuong)).reduce((t, r) => t + conLai(r), 0)
