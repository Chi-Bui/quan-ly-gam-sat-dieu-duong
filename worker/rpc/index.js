// worker/rpc/index.js — bảng tra tên RPC -> hàm xử lý.
//
// Tên giữ NGUYÊN như các hàm Postgres cũ, nên frontend gọi `rpc('ds_nhan_su',…)`
// không phải sửa gì. Bảng liệt kê tường minh: chỉ hàm có tên ở đây mới gọi
// được từ ngoài, dù module có export thêm gì đi nữa.

import { dang_nhap, doi_mat_khau, cap_nhat_ho_so, ho_so_toi } from './auth.js'
import { thong_tin_he_thong, khoi_tao_he_thong } from './khoi-tao.js'
import {
  ds_nguoi_dung, luu_nguoi_dung, xoa_nguoi_dung, xoa_han_nguoi_dung, import_nguoi_dung,
} from './nguoi-dung.js'
import {
  luu_don_vi, xoa_don_vi, import_don_vi, luu_co_quan, xoa_co_quan,
  luu_quy_trinh, xoa_quy_trinh, luu_bang_kiem, luu_chi_so, xoa_chi_so, luu_cai_dat,
  luu_cau_hinh_bao_cao,
} from './danh-muc.js'
import {
  ds_nhan_su, ds_nhan_su_chon, luu_nhan_su, xoa_nhan_su,
  cap_nhat_nhan_su_hang_loat, xoa_nhan_su_hang_loat, import_nhan_su,
  chuyen_khoa_nhan_su, ds_nhat_ky_nhan_su,
} from './nhan-su.js'
import {
  ds_bao_cao_ngay, ds_bao_cao_ngay_ky, luu_bao_cao_ngay, xoa_bao_cao_ngay, ds_dvkt, thu_dung_ngay,
} from './bao-cao-ngay.js'
import { ds_van_ban, luu_van_ban, xoa_van_ban } from './van-ban.js'
import {
  ds_giam_sat, chi_tiet_giam_sat, luu_giam_sat, xoa_giam_sat, thong_ke_giam_sat,
} from './giam-sat.js'
import {
  ds_vst, chi_tiet_vst, luu_vst, xoa_vst, thong_ke_vst,
} from './ve-sinh-tay.js'
import {
  ds_bao_cao, ds_bao_cao_ky, gia_tri_bao_cao_thang, xoa_bao_cao, lay_bao_cao, luu_bao_cao,
  nop_bao_cao, duyet_bao_cao, bao_cao_tong_hop, tong_hop_ngay_thang, co_cau_nhan_luc,
  tong_hop_cls_thang, tong_hop_dtlt_nckh_thang,
} from './bao-cao.js'
import {
  ds_bao_cao_dtlt, luu_bao_cao_dtlt, xoa_bao_cao_dtlt,
  ds_bao_cao_nckh, luu_bao_cao_nckh, xoa_bao_cao_nckh,
} from './dtlt-nckh.js'
import {
  ds_bao_cao_sang_kien, luu_bao_cao_sang_kien, xoa_bao_cao_sang_kien,
} from './sang-kien.js'
import {
  ds_bao_cao_khoa_hoc, luu_bao_cao_khoa_hoc, xoa_bao_cao_khoa_hoc,
  ds_bao_cao_bai_bao, luu_bao_cao_bai_bao, xoa_bao_cao_bai_bao, dem_bao_cao_nam,
} from './khoa-hoc.js'
import { dashboard } from './dashboard.js'
import { import_vst_qlcl } from './qlcl.js'

export const HAM = {
  // auth
  dang_nhap, doi_mat_khau, cap_nhat_ho_so, ho_so_toi,
  // khởi tạo bản mẫu
  thong_tin_he_thong, khoi_tao_he_thong,
  // tài khoản
  ds_nguoi_dung, luu_nguoi_dung, xoa_nguoi_dung, xoa_han_nguoi_dung, import_nguoi_dung,
  // danh mục
  luu_don_vi, xoa_don_vi, import_don_vi, luu_co_quan, xoa_co_quan,
  luu_quy_trinh, xoa_quy_trinh, luu_bang_kiem, luu_chi_so, xoa_chi_so, luu_cai_dat,
  luu_cau_hinh_bao_cao,
  // nhân sự
  ds_nhan_su, ds_nhan_su_chon, luu_nhan_su, xoa_nhan_su,
  cap_nhat_nhan_su_hang_loat, xoa_nhan_su_hang_loat, import_nhan_su,
  chuyen_khoa_nhan_su, ds_nhat_ky_nhan_su,
  // báo cáo ngày
  ds_bao_cao_ngay, ds_bao_cao_ngay_ky, luu_bao_cao_ngay, xoa_bao_cao_ngay, ds_dvkt, thu_dung_ngay,
  // văn bản
  ds_van_ban, luu_van_ban, xoa_van_ban,
  // giám sát
  ds_giam_sat, chi_tiet_giam_sat, luu_giam_sat, xoa_giam_sat, thong_ke_giam_sat,
  // giám sát vệ sinh tay
  ds_vst, chi_tiet_vst, luu_vst, xoa_vst, thong_ke_vst,
  // báo cáo tháng
  ds_bao_cao, ds_bao_cao_ky, gia_tri_bao_cao_thang, xoa_bao_cao, lay_bao_cao, luu_bao_cao,
  nop_bao_cao, duyet_bao_cao, bao_cao_tong_hop, tong_hop_ngay_thang, co_cau_nhan_luc,
  tong_hop_cls_thang, tong_hop_dtlt_nckh_thang,
  // đào tạo liên tục / nghiên cứu khoa học
  ds_bao_cao_dtlt, luu_bao_cao_dtlt, xoa_bao_cao_dtlt,
  ds_bao_cao_nckh, luu_bao_cao_nckh, xoa_bao_cao_nckh,
  // sáng kiến, cải tiến
  ds_bao_cao_sang_kien, luu_bao_cao_sang_kien, xoa_bao_cao_sang_kien,
  // báo cáo khoa học (hội nghị) / bài báo
  ds_bao_cao_khoa_hoc, luu_bao_cao_khoa_hoc, xoa_bao_cao_khoa_hoc,
  ds_bao_cao_bai_bao, luu_bao_cao_bai_bao, xoa_bao_cao_bai_bao,
  // số lượng trên thẻ menu Báo cáo
  dem_bao_cao_nam,
  // trang chủ
  dashboard,
  // đồng bộ dữ liệu từ QLCL-v3
  import_vst_qlcl,
}

/** Gọi được khi chưa đăng nhập. */
export const CONG_KHAI = new Set(['dang_nhap', 'thong_tin_he_thong', 'khoi_tao_he_thong'])
