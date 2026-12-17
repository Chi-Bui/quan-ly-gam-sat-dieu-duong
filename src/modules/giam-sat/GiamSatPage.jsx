// src/modules/giam-sat/GiamSatPage.jsx
// Module 4 — Giám sát quy trình kỹ thuật (2 cấp).
// Route: /giam-sat (danh sách) · /giam-sat/phieu/:id (chấm) ·
//        /giam-sat/xem/:id (xem chi tiết dạng bảng kiểm) · /giam-sat/thong-ke
import { Routes, Route } from 'react-router-dom'
import DanhSachGiamSat from './DanhSachGiamSat'
import PhieuGiamSat from './PhieuGiamSat'
import ThongKeGiamSat from './ThongKeGiamSat'
import XemPhieuGiamSat from './XemPhieuGiamSat'

export default function GiamSatPage() {
  return (
    <Routes>
      <Route index element={<DanhSachGiamSat />} />
      <Route path="phieu/:id" element={<PhieuGiamSat />} />
      <Route path="xem/:id" element={<XemPhieuGiamSat />} />
      <Route path="thong-ke" element={<ThongKeGiamSat />} />
    </Routes>
  )
}
