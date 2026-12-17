// src/lib/hooks.js — hook dùng chung cho danh mục và tiện ích.
import { useQuery } from '@tanstack/react-query'
import { selectDanhMuc, layBangKiem } from './api'

/** Danh mục đơn vị. */
export const useDonVi = (activeOnly = true) =>
  useQuery({
    queryKey: ['don_vi', activeOnly],
    queryFn: () => selectDanhMuc('don_vi', { activeOnly }),
    staleTime: 5 * 60_000,
  })

export const useCoQuan = (activeOnly = true) =>
  useQuery({
    queryKey: ['co_quan', activeOnly],
    queryFn: () => selectDanhMuc('co_quan_ban_hanh', { activeOnly }),
    staleTime: 5 * 60_000,
  })

export const useQuyTrinh = (activeOnly = true) =>
  useQuery({
    queryKey: ['quy_trinh', activeOnly],
    queryFn: () => selectDanhMuc('quy_trinh_ky_thuat', { activeOnly }),
    staleTime: 5 * 60_000,
  })

export const useChiSo = (activeOnly = true) =>
  useQuery({
    queryKey: ['chi_so', activeOnly],
    queryFn: () => selectDanhMuc('chi_so_bao_cao', { activeOnly }),
    staleTime: 5 * 60_000,
  })

/** Bảng kiểm của một quy trình, sắp theo thu_tu. */
export const useBangKiem = (quyTrinhId) =>
  useQuery({
    queryKey: ['bang_kiem', quyTrinhId],
    enabled: Boolean(quyTrinhId),
    staleTime: 5 * 60_000,
    queryFn: () => layBangKiem(quyTrinhId),
  })

/** Cài đặt hệ thống dạng { khoa: gia_tri }. */
export const useCaiDat = () =>
  useQuery({
    queryKey: ['cai_dat'],
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const rows = await selectDanhMuc('cai_dat')
      return Object.fromEntries(rows.map((r) => [r.khoa, r.gia_tri]))
    },
  })
