// src/lib/thongTin.js — tên bệnh viện / phòng do quản trị viên đặt (bảng cai_dat).
//
// Hook useThongTin() cho component; tenBenhVien() / tenPhong() cho chỗ không
// phải component (xuất Word), đọc giá trị đã nạp gần nhất.
import { useQuery } from '@tanstack/react-query'
import { rpc } from './api'

let hienTai = { ten_benh_vien: 'Bệnh viện', ten_phong: 'Phòng Điều dưỡng', can_khoi_tao: false }

export const tenBenhVien = () => hienTai.ten_benh_vien
export const tenPhong = () => hienTai.ten_phong

export const KHOA_THONG_TIN = ['thong_tin_he_thong']

export function useThongTin() {
  const q = useQuery({
    queryKey: KHOA_THONG_TIN,
    queryFn: async () => {
      const r = await rpc('thong_tin_he_thong')
      hienTai = { ...hienTai, ...r }
      document.title = `Điều dưỡng số — ${hienTai.ten_benh_vien}`
      return hienTai
    },
    staleTime: 5 * 60 * 1000,
  })
  return { ...hienTai, ...(q.data || {}), dangTai: q.isPending, loi: q.error }
}
