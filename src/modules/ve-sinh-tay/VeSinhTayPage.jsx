// src/modules/ve-sinh-tay/VeSinhTayPage.jsx
// Giám sát tuân thủ vệ sinh tay (WHO 5 thời điểm) — cơ hội VST, 2 cấp.
// Danh sách & thống kê đã GỘP vào mục Giám sát (/giam-sat); ở đây chỉ còn
// form chấm và xem phiếu. Vào thẳng /ve-sinh-tay hoặc /ve-sinh-tay/thong-ke
// sẽ chuyển về danh sách / thống kê gộp.
import { Routes, Route, Navigate } from 'react-router-dom'
import PhieuVST from './PhieuVST'
import XemPhieuVST from './XemPhieuVST'

export default function VeSinhTayPage() {
  return (
    <Routes>
      <Route index element={<Navigate to="/giam-sat?loai=co_hoi_vst" replace />} />
      <Route path="phieu/:id" element={<PhieuVST />} />
      <Route path="xem/:id" element={<XemPhieuVST />} />
      <Route path="thong-ke" element={<Navigate to="/giam-sat/thong-ke" replace />} />
    </Routes>
  )
}
