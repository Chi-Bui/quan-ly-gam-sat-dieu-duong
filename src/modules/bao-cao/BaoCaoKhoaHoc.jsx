// src/modules/bao-cao/BaoCaoKhoaHoc.jsx
// 5g — Báo cáo khoa học của đơn vị (báo cáo trình bày tại hội nghị).
// Khung chung ở BangBaoCaoDonVi; RPC ở worker/rpc/khoa-hoc.js.
import { Presentation } from 'lucide-react'
import BangBaoCaoDonVi from './BangBaoCaoDonVi'

const CAU_HINH = {
  rpc: 'bao_cao_khoa_hoc',
  tieuDe: 'Báo cáo khoa học',
  donVi: 'báo cáo khoa học',
  tepExcel: 'bao-cao-khoa-hoc',
  truong: [
    { key: 'ten_bao_cao', nhan: 'Tên báo cáo', kieu: 'textarea', batBuoc: true, full: true, chinh: true, width: '30%' },
    { key: 'bao_cao_vien', nhan: 'Báo cáo viên', kieu: 'nhan_su', goiY: 'Người trình bày tại hội nghị', width: '13%' },
    { key: 'hoi_nghi', nhan: 'Báo cáo tại hội nghị', kieu: 'textarea', full: true, width: '22%' },
  ],
  the: [{ icon: Presentation, label: 'Báo cáo trong kỳ', tone: 'brand', dem: (rows) => rows.length }],
}

export default function BaoCaoKhoaHoc() {
  return <BangBaoCaoDonVi cauHinh={CAU_HINH} />
}
