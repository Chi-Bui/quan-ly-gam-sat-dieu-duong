// src/modules/bao-cao/BaoCaoPage.jsx
// Module 5 — Báo cáo. Menu là các THẺ (không phải tab) để còn chỗ mô tả ngắn
// từng loại báo cáo, và để thêm loại mới không làm thanh tab tràn ngang.
//   5a. Báo cáo tổng hợp Phòng ĐD   (/bao-cao/tong-hop)  — admin / phong_dd / lanh_dao
//   5b. Báo cáo ngày                (/bao-cao/ngay, /bao-cao/ngay/nhap/:donViId)
//   5c. Báo cáo tháng của đơn vị    (/bao-cao, /bao-cao/nhap/:donViId)
//   5d. Đào tạo liên tục            (/bao-cao/dao-tao)
//   5e. Nghiên cứu khoa học         (/bao-cao/nghien-cuu)
//   5f. Sáng kiến, cải tiến         (/bao-cao/sang-kien)
//   5g. Báo cáo khoa học            (/bao-cao/khoa-hoc)
//   5h. Bài báo                     (/bao-cao/bai-bao)
import { Routes, Route, NavLink, useLocation, Navigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  Layers, CalendarCheck, FileSpreadsheet, GraduationCap, FlaskConical, Lightbulb, Presentation, Newspaper,
} from 'lucide-react'
import { useAuth } from '../../auth/AuthContext'
import { rpc } from '../../lib/api'
import { so } from '../../lib/format'
import DanhSachBaoCao from './DanhSachBaoCao'
import FormBaoCaoThang from './FormBaoCaoThang'
import BaoCaoTongHop from './BaoCaoTongHop'
import BaoCaoNgay, { TrangNhapBaoCaoNgay } from './BaoCaoNgay'
import DaoTaoLienTuc from './DaoTaoLienTuc'
import NghienCuuKhoaHoc from './NghienCuuKhoaHoc'
import SangKien from './SangKien'
import BaoCaoKhoaHoc from './BaoCaoKhoaHoc'
import BaiBao from './BaiBao'
import { AN_BAO_CAO_NGAY_THANG } from '../../lib/tinhNang'

const TAT_CA = ['admin', 'phong_dd', 'dd_truong', 'lanh_dao']

const MUC_DAY_DU = [
  {
    to: '/bao-cao/tong-hop',
    ngayThang: true,
    nhan: 'Báo cáo tổng hợp',
    mo_ta: 'Chỉ số toàn viện theo kỳ',
    icon: Layers,
    roles: ['admin', 'phong_dd', 'lanh_dao'],
    chiDesktop: true, // thẻ này chỉ hiện trên desktop, ẩn trên mobile
  },
  {
    to: '/bao-cao/ngay',
    ngayThang: true,
    nhan: 'Báo cáo ngày',
    mo_ta: 'Nhân lực và người bệnh trong ngày',
    icon: CalendarCheck,
    roles: TAT_CA,
  },
  {
    // Trên mobile trang /bao-cao là màn hình menu (chỉ 5 thẻ), nội dung báo cáo
    // tháng nằm ở /bao-cao/thang — bấm thẻ mới mở ra.
    to: '/bao-cao/thang',
    ngayThang: true,
    nhan: 'Báo cáo tháng',
    mo_ta: 'Đơn vị nộp, Phòng ĐD duyệt',
    icon: FileSpreadsheet,
    roles: TAT_CA,
  },
  {
    to: '/bao-cao/dao-tao',
    nhan: 'Đào tạo liên tục',
    mo_ta: 'Lượt đào tạo, người tham gia, giờ tín chỉ',
    icon: GraduationCap,
    roles: TAT_CA,
    dem: 'dao_tao',
  },
  {
    to: '/bao-cao/nghien-cuu',
    nhan: 'Nghiên cứu khoa học',
    mo_ta: 'Đề tài, chủ nhiệm và tiến độ',
    icon: FlaskConical,
    roles: TAT_CA,
    dem: 'nghien_cuu',
  },
  {
    to: '/bao-cao/sang-kien',
    nhan: 'Sáng kiến, cải tiến',
    mo_ta: 'Tác giả, cấp công nhận, xếp loại',
    icon: Lightbulb,
    roles: TAT_CA,
    dem: 'sang_kien',
  },
  {
    to: '/bao-cao/khoa-hoc',
    nhan: 'Báo cáo khoa học',
    mo_ta: 'Báo cáo tại hội nghị',
    icon: Presentation,
    roles: TAT_CA,
    dem: 'khoa_hoc',
  },
  {
    to: '/bao-cao/bai-bao',
    nhan: 'Bài báo',
    mo_ta: 'Tạp chí, vai trò, ngày đăng',
    icon: Newspaper,
    roles: TAT_CA,
    dem: 'bai_bao',
  },
]

/** Các loại báo cáo đang dùng (bản mẫu ẩn tổng hợp / ngày / tháng — src/lib/tinhNang.js). */
export const MUC_BAO_CAO = MUC_DAY_DU.filter((m) => !(AN_BAO_CAO_NGAY_THANG && m.ngayThang))

/** Trang mặc định của /bao-cao trên desktop. */
const MAC_DINH = AN_BAO_CAO_NGAY_THANG ? '/bao-cao/dao-tao' : '/bao-cao/thang'

const MUC = MUC_BAO_CAO

export default function BaoCaoPage() {
  const { user, vaiTro } = useAuth()
  const { pathname } = useLocation()
  // Biểu mẫu nhập báo cáo ngày / tháng là màn hình làm việc riêng, không kèm menu.
  const anMuc = pathname.includes('/nhap/')

  // Số mục đã báo cáo trong năm nay — hiện góc phải các thẻ có `dem`.
  const nam = new Date().getFullYear()
  const { data: dem = {} } = useQuery({
    queryKey: ['dem_bao_cao', user.id, nam],
    enabled: !anMuc,
    queryFn: () => rpc('dem_bao_cao_nam', { p_actor_id: user.id, p_nam: nam }),
  })

  return (
    <>
      {!anMuc && (
        // Mobile: đã chọn một loại báo cáo (từ trang chủ) thì vào thẳng màn hình đó,
        // ẩn lưới thẻ; chỉ trang /bao-cao gốc mới hiện lưới thẻ để chọn.
        <nav
          className={`the-muc-luoi${pathname.replace(/\/$/, '') !== '/bao-cao' ? ' only-desktop' : ''}`}
          aria-label="Các loại báo cáo"
        >
          {MUC.filter((m) => m.roles.includes(vaiTro)).map((m) => (
            <NavLink
              key={m.to}
              to={m.to}
              end
              className={({ isActive }) =>
                `the-muc${
                  isActive || (m.to === MAC_DINH && pathname === '/bao-cao') ? ' active' : ''
                }${m.chiDesktop ? ' only-desktop' : ''}`
              }
            >
              <span className="ico">
                <m.icon size={20} />
              </span>
              <span className="txt">
                <span className="nhan">{m.nhan}</span>
                <span className="mo-ta">{m.mo_ta}</span>
              </span>
              {m.dem && dem[m.dem] !== undefined && (
                <span className="dem" title={`${so(dem[m.dem])} mục trong năm ${nam}`}>
                  <b>{so(dem[m.dem])}</b>
                  <small>năm {nam}</small>
                </span>
              )}
            </NavLink>
          ))}
        </nav>
      )}

      <Routes>
        {/* Desktop: trang /bao-cao hiện luôn danh sách báo cáo tháng dưới menu.
            Mobile: ẩn nội dung này (chỉ còn menu thẻ), bấm thẻ "Báo cáo tháng"
            để mở /bao-cao/thang. */}
        <Route
          index
          element={
            <div className="only-desktop">
              {AN_BAO_CAO_NGAY_THANG ? <DaoTaoLienTuc /> : <DanhSachBaoCao />}
            </div>
          }
        />
        {AN_BAO_CAO_NGAY_THANG ? (
          // Báo cáo ngày / tháng / tổng hợp đang ẩn: đường dẫn cũ quay về /bao-cao
          <Route path="thang/*" element={<Navigate to="/bao-cao" replace />} />
        ) : (
          <Route path="thang" element={<DanhSachBaoCao />} />
        )}
        {AN_BAO_CAO_NGAY_THANG ? (
          <>
            <Route path="ngay/*" element={<Navigate to="/bao-cao" replace />} />
            <Route path="nhap/*" element={<Navigate to="/bao-cao" replace />} />
            <Route path="tong-hop" element={<Navigate to="/bao-cao" replace />} />
          </>
        ) : (
          <>
            <Route path="ngay" element={<BaoCaoNgay />} />
            <Route path="ngay/nhap/:donViId" element={<TrangNhapBaoCaoNgay />} />
            <Route path="nhap/:donViId" element={<FormBaoCaoThang />} />
            <Route path="tong-hop" element={<BaoCaoTongHop />} />
          </>
        )}
        <Route path="dao-tao" element={<DaoTaoLienTuc />} />
        <Route path="nghien-cuu" element={<NghienCuuKhoaHoc />} />
        <Route path="sang-kien" element={<SangKien />} />
        <Route path="khoa-hoc" element={<BaoCaoKhoaHoc />} />
        <Route path="bai-bao" element={<BaiBao />} />
      </Routes>
    </>
  )
}
