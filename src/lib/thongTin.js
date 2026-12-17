// src/lib/thongTin.js — tên bệnh viện / phòng do quản trị viên đặt (bảng cai_dat).
//
// Hook useThongTin() cho component; tenBenhVien() / tenPhong() cho chỗ không
// phải component (xuất Word), đọc giá trị đã nạp gần nhất.
import { useQuery } from '@tanstack/react-query'
import { rpc } from './api'
import { LOGO } from './constants'

let hienTai = { ten_benh_vien: 'Bệnh viện', ten_phong: 'Phòng Điều dưỡng', logo_url: '', can_khoi_tao: false }

export const tenBenhVien = () => hienTai.ten_benh_vien
export const tenPhong = () => hienTai.ten_phong
/** Logo đang dùng: ảnh quản trị viên tải lên, hoặc logo mặc định của app. */
export const logoHienTai = () => hienTai.logo_url || LOGO

export const KHOA_THONG_TIN = ['thong_tin_he_thong']

export function useThongTin() {
  const q = useQuery({
    queryKey: KHOA_THONG_TIN,
    queryFn: async () => {
      const r = await rpc('thong_tin_he_thong')
      hienTai = { ...hienTai, ...r }
      document.title = `Điều dưỡng số — ${hienTai.ten_benh_vien}`
      // Biểu tượng tab trình duyệt theo logo bệnh viện
      const icon = document.querySelector('link[rel="icon"]')
      if (icon && hienTai.logo_url) icon.href = hienTai.logo_url
      return hienTai
    },
    staleTime: 5 * 60 * 1000,
  })
  const d = { ...hienTai, ...(q.data || {}) }
  return { ...d, logo: d.logo_url || LOGO, dangTai: q.isPending, loi: q.error }
}
