// src/lib/constants.js — nhãn tiếng Việt cho các giá trị mã hoá trong DB.

/** Logo bệnh viện — đặt trong public/, dùng cho sidebar, đăng nhập, favicon. */
export const LOGO = '/logo.svg'

export const VAI_TRO = {
  admin: 'Quản trị hệ thống',
  phong_dd: 'Phòng Điều dưỡng',
  dd_truong: 'ĐD trưởng đơn vị',
  lanh_dao: 'Lãnh đạo',
}

export const CAP_GIAM_SAT = {
  don_vi: 'Khoa tự giám sát',
  cheo: 'Giám sát chéo',
  phong: 'Phòng ĐD giám sát',
}

/** Màu nhãn theo cấp giám sát, dùng chung ở mọi màn hình. */
export const MAU_CAP_GIAM_SAT = { phong: 'brand', cheo: 'warn', don_vi: 'info' }

/** Nhãn đơn vị thống nhất "MÃ - Tên" (vd "B11 - Hồi sức ngoại"); thiếu mã thì chỉ tên. */
export const tenDonVi = (d) => {
  if (!d) return ''
  const ma = String(d.ma ?? '').trim()
  const ten = String(d.ten ?? '').trim()
  return ma && ten ? `${ma} - ${ten}` : ten || ma
}

export const KHOI_DON_VI = {
  noi: 'Khối Nội',
  ngoai: 'Khối Ngoại',
  cls: 'Khối CLS',
  co_quan: 'Khối Cơ quan',
}

/** Thứ trong tuần theo ISO: 1 = Thứ 2 … 6 = Thứ 7, 7 = Chủ nhật. */
export const THU_TRONG_TUAN = [
  { v: 1, nhan: 'Thứ 2' },
  { v: 2, nhan: 'Thứ 3' },
  { v: 3, nhan: 'Thứ 4' },
  { v: 4, nhan: 'Thứ 5' },
  { v: 5, nhan: 'Thứ 6' },
  { v: 6, nhan: 'Thứ 7' },
  { v: 7, nhan: 'Chủ nhật' },
]

export const TRINH_DO = {
  TC: 'Trung cấp',
  CD: 'Cao đẳng',
  DH: 'Đại học',
  THS: 'Thạc sỹ',
  CK: 'CK1',
  THPT: 'THPT',
  KHAC: 'Khác',
}

/** Trình độ chuyên môn khai trên tài khoản người dùng (điền báo cáo tháng). */
export const TRINH_DO_ND = ['Thạc sỹ', 'CK1', 'Đại học', 'Cao đẳng', 'THPT', 'Khác']


export const CHUC_DANH = {
  DD: 'Điều dưỡng viên',
  DDT: 'Điều dưỡng trưởng',
  KTV: 'Kỹ thuật viên',
  KTVT: 'Kỹ thuật viên trưởng',
  YS: 'Y sĩ',
  TP: 'Trưởng phòng',

  // Chức danh bổ sung
  DD_NHA: 'Điều dưỡng nha',
  DD_GM: 'Điều dưỡng gây mê',
  DD_DC: 'Điều dưỡng dụng cụ',
  DD_HP:  'Điều dưỡng hậu phẫu',
  DD_PHO_KHOA: 'Điều dưỡng phó khoa',
  NV_THANH_TRUNG: 'Nhân viên thanh trùng',
  NV_DO_VAI: 'Nhân viên đồ vải',
  DD_GS: 'Điều dưỡng giám sát',
  DD_TN: 'Điều dưỡng trưởng nhóm',
  HL: 'Hộ lý',
  TKYK: 'Thư ký y khoa',
}


/** Mã chức danh cũ, giữ lại để hồ sơ lưu trước đây vẫn hiện đúng nhãn. */
export const CHUC_DANH_CU = {
  KHAC: 'Khác',
}

/** Nhãn chức danh để hiển thị; không nhận ra mã thì trả nguyên giá trị đã lưu. */
export const nhanChucDanh = (ma) => CHUC_DANH[ma] || CHUC_DANH_CU[ma] || ma || ''

export const DOI_TUONG_NHAN_SU = {
  quan: 'Quân',
  ldhd: 'LĐHĐ',
}

export const LOAI_NHAN_SU = {
  chinh_thuc: 'Chính thức',
  hoc_viec: 'Học việc',
  thu_viec: 'Thử việc',
}

export const TRANG_THAI_NHAN_SU = {
  dang_lam: 'Đang làm việc',
  nghi: 'Đã nghỉ',
}

export const TRANG_THAI_BAO_CAO = {
  chua_tao: 'Chưa lập',
  nhap: 'Bản nháp',
  da_nop: 'Đã nộp',
  da_duyet: 'Đã duyệt',
  tra_lai: 'Bị trả lại',
}

export const MAU_TRANG_THAI_BAO_CAO = {
  chua_tao: 'muted',
  nhap: 'info',
  da_nop: 'warn',
  da_duyet: 'ok',
  tra_lai: 'danger',
}

// Báo cáo đào tạo liên tục
export const HINH_THUC_DAO_TAO = {
  tap_huan: 'Tập huấn',
  hoi_thao: 'Hội thảo / Hội nghị',
  sinh_hoat_cm: 'Sinh hoạt chuyên môn',
  tai_cho: 'Đào tạo tại chỗ / cầm tay chỉ việc',
  truc_tuyen: 'Trực tuyến (E-learning)',
  khac: 'Khác',
}

// Báo cáo nghiên cứu khoa học
export const TRANG_THAI_DE_TAI = {
  dang_ky: 'Đăng ký',
  dang_thuc_hien: 'Đang thực hiện',
  nghiem_thu: 'Đã nghiệm thu',
  tam_dung: 'Tạm dừng',
}

/** Cấp thực hiện đề tài NCKH (cột bao_cao_nckh.cap_thuc_hien). */
export const CAP_DE_TAI = {
  co_so: 'Cấp cơ sở',
  hoc_vien: 'Cấp Học viện',
  bo: 'Cấp Bộ',
  nha_nuoc: 'Cấp Nhà nước',
}

/** Giải đạt được khi sáng kiến tham gia hội thao (bao_cao_sang_kien.dat_giai). */
export const DAT_GIAI_HOI_THAO = {
  xuat_sac: 'Xuất sắc',
  nhat: 'Nhất',
  nhi: 'Nhì',
  ba: 'Ba',
  khuyen_khich: 'Khuyến khích',
  khong_dat: 'Không đạt giải',
}

/** Vai trò của tác giả (thuộc đơn vị) trong bài báo (bao_cao_bai_bao.vai_tro). */
export const VAI_TRO_BAI_BAO = {
  chinh: 'Tác giả chính',
  tham_gia: 'Tham gia',
}

export const MAU_TRANG_THAI_DE_TAI = {
  dang_ky: 'info',
  dang_thuc_hien: 'warn',
  nghiem_thu: 'ok',
  tam_dung: 'muted',
}

export const LOAI_VAN_BAN = {
  luat: 'Luật',
  nghi_dinh: 'Nghị định',
  thong_tu: 'Thông tư',
  quyet_dinh: 'Quyết định',
  cong_van: 'Công văn',
  huong_dan: 'Hướng dẫn',
  ke_hoach: 'Kế hoạch',
  quy_trinh: 'Quy trình',
  khac: 'Khác',
}

export const CAP_CO_QUAN = {
  trung_uong: 'Trung ương',
  bo: 'Bộ / Cục',
  so: 'Sở',
  benh_vien: 'Bệnh viện',
}

export const LINH_VUC_VAN_BAN = [
  'Chăm sóc người bệnh',
  'Kiểm soát nhiễm khuẩn',
  'An toàn người bệnh',
  'Quản lý điều dưỡng',
  'Đào tạo — nghiên cứu',
  'Dinh dưỡng — tiết chế',
  'Khác',
]

export const KIEU_DU_LIEU_CHI_SO = {
  so: 'Số',
  ti_le: 'Tỉ lệ (%)',
  text: 'Văn bản',
}

/** Menu bên trái — `roles` là danh sách vai trò được nhìn thấy mục đó. */
export const MENU = [
  { to: '/', nhan: 'Tổng quan', icon: 'LayoutDashboard', roles: ['admin', 'phong_dd', 'dd_truong', 'lanh_dao'] },
  { to: '/nhan-su', nhan: 'Nhân sự', icon: 'Users', roles: ['admin', 'phong_dd', 'dd_truong'] },
  { to: '/van-ban', nhan: 'Văn bản', icon: 'FileText', roles: ['admin', 'phong_dd', 'dd_truong', 'lanh_dao'] },
  { to: '/giam-sat', nhan: 'Giám sát', icon: 'ClipboardCheck', roles: ['admin', 'phong_dd', 'dd_truong'] },
  { to: '/bao-cao', nhan: 'Báo cáo', icon: 'BarChart3', roles: ['admin', 'phong_dd', 'dd_truong', 'lanh_dao'] },
  { to: '/cau-hinh', nhan: 'Cấu hình', icon: 'Settings', roles: ['admin', 'phong_dd'] },
]
