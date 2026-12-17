// chung/ve-sinh-tay.js — hằng số dùng CHUNG cho giao diện (src/) và máy chủ
// (worker/) của module Giám sát tuân thủ vệ sinh tay.
//
// Mô hình theo "cơ hội" (WHO 5 thời điểm), KHÁC giám sát quy trình kỹ thuật
// (chấm điểm): mỗi thời điểm chỉ nhận một trong ba trạng thái Đạt / Không đạt /
// Không áp dụng. Tỉ lệ tuân thủ = số Đạt / số Cơ hội (Không áp dụng không tính
// vào mẫu số). Hai bên phải hiểu giống hệt nhau nên chép về một mối ở đây.

/** 5 thời điểm vệ sinh tay theo Tổ chức Y tế Thế giới (WHO). */
export const THOI_DIEM_VST = [
  { so: 1, ten: 'Trước khi tiếp xúc người bệnh' },
  { so: 2, ten: 'Trước khi làm thủ thuật vô khuẩn' },
  { so: 3, ten: 'Sau khi tiếp xúc dịch tiết cơ thể' },
  { so: 4, ten: 'Sau khi tiếp xúc người bệnh' },
  { so: 5, ten: 'Sau khi tiếp xúc vật dụng xung quanh người bệnh' },
]

/** Đối tượng được giám sát (nhân viên y tế). */
export const DOI_TUONG_VST = {
  DD: 'Điều dưỡng',
  BS: 'Bác sỹ',
  KTV: 'Kỹ thuật viên',
  NVVS: 'Nhân viên vệ sinh',
  HV: 'Học viên',
  KHAC: 'Khác',
}

/** Ba trạng thái của một thời điểm. */
export const KET_QUA_THOI_DIEM = {
  dat: 'Đạt',
  khong_dat: 'Không đạt',
  khong_ap_dung: 'Không áp dụng',
}

/** Trạng thái được tính vào "cơ hội" (mẫu số của tỉ lệ tuân thủ). */
export const LA_CO_HOI = (kq) => kq === 'dat' || kq === 'khong_dat'
