// src/modules/trang-chu/TrangChuMobile.jsx — trang chủ trên điện thoại.
// Trên cùng là ảnh Bệnh viện, bên dưới là lưới thẻ 3 cột × 2 hàng cho các module
// chính. Chạm thẻ có mục con → mở trang mục con toàn màn hình (ẩn ảnh bìa), các
// mục hiện lần lượt; module chỉ có một màn hình thì vào thẳng. Trang mục con ghi
// trên URL (?muc=) nên nút Quay lại / Back trở về lưới thẻ.
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  LayoutDashboard, Users, FileText, ClipboardCheck, BarChart3, Settings, 
  ClipboardList, Droplets, PieChart, Building2, Landmark, ListChecks, Gauge, FileCog, UserCog,
  SlidersHorizontal, RefreshCw,
} from 'lucide-react'
import { useAuth } from '../../auth/AuthContext'
import { MENU, VAI_TRO } from '../../lib/constants'
import { MUC_BAO_CAO } from '../bao-cao/BaoCaoPage'
import { TABS_CAU_HINH } from '../cau-hinh/CauHinhPage'

const ANH_BIA = '/anh-bia.svg'

const ICON_CAU_HINH = {
  don_vi: Building2, co_quan: Landmark, quy_trinh: ListChecks, chi_so: Gauge,
  bao_cao: FileCog, nguoi_dung: UserCog, he_thong: SlidersHorizontal, dong_bo: RefreshCw,
}

/** Thông tin hiển thị + danh sách mục con của từng module (theo đường dẫn MENU). */
const MODULE = {
  '/': {
    nhan: 'Tổng quan', icon: LayoutDashboard, mau: 'c-xanh', vao: '/tong-quan',
  },
  '/nhan-su': {
    nhan: 'Nhân sự', icon: Users, mau: 'c-lam', vao: '/nhan-su',
  },
  '/van-ban': {
    nhan: 'Văn bản', icon: FileText, mau: 'c-cam', vao: '/van-ban',
  },
  '/giam-sat': {
    nhan: 'Giám sát', icon: ClipboardCheck, mau: 'c-brand',
    con: () => [
      { to: '/giam-sat', nhan: 'Tất cả phiếu giám sát', mo_ta: 'Quy trình kỹ thuật và vệ sinh tay', icon: ClipboardCheck },
      { to: '/giam-sat?loai=quy_trinh', nhan: 'Quy trình kỹ thuật', mo_ta: 'Chấm bảng kiểm quy trình', icon: ClipboardList },
      { to: '/giam-sat?loai=co_hoi_vst', nhan: 'Vệ sinh tay', mo_ta: 'Cơ hội VST theo 5 thời điểm', icon: Droplets },
      { to: '/giam-sat/thong-ke', nhan: 'Thống kê giám sát', mo_ta: 'Tỷ lệ đạt theo khoa, quy trình', icon: PieChart },
    ],
  },
  '/bao-cao': {
    nhan: 'Báo cáo', icon: BarChart3, mau: 'c-brand',
    con: (vaiTro) =>
      MUC_BAO_CAO.filter((m) => m.roles.includes(vaiTro) && !m.chiDesktop)
        .map(({ to, nhan, mo_ta, icon }) => ({ to, nhan, mo_ta, icon })),
  },
  '/cau-hinh': {
    nhan: 'Cấu hình', icon: Settings, mau: 'c-brand',
    con: () =>
      TABS_CAU_HINH.map((t) => ({ to: `/cau-hinh?tab=${t.id}`, nhan: t.nhan, icon: ICON_CAU_HINH[t.id] ?? Settings })),
  },
}

export default function TrangChuMobile() {
  const { user, vaiTro } = useAuth()
  const nav = useNavigate()
  const [sp, setSp] = useSearchParams()

  const dsModule = MENU.filter((m) => m.roles.includes(vaiTro) && MODULE[m.to])
    .map((m) => ({ key: m.to, ...MODULE[m.to] }))

  const mucMo = dsModule.find((m) => m.key === sp.get('muc'))
  const dsCon = mucMo?.con?.(vaiTro) ?? []

  const chamThe = (m) => {
    const con = m.con?.(vaiTro) ?? []
    if (con.length > 1) setSp({ muc: m.key }) // thêm vào lịch sử → Back về lưới thẻ
    else nav(con[0]?.to ?? m.vao)
  }
  const gio = new Date().getHours()
  const loiChao = gio < 11 ? 'Chào buổi sáng' : gio < 14 ? 'Chào buổi trưa' : gio < 18 ? 'Chào buổi chiều' : 'Chào buổi tối'

  // Đang mở một module: trang mục con chiếm trọn màn hình, không còn ảnh bìa.
  // Nút "Quay lại" ở thanh dưới (hoặc Back) trở về lưới thẻ.
  if (mucMo) {
    return (
      <div className="tc tc-trang-con">
        <div className="tc-bang-dau">
          <span className={`ico ${mucMo.mau}`}><mucMo.icon size={22} /></span>
          <b>{mucMo.nhan}</b>
        </div>
        <nav className="tc-luoi" aria-label={`Mục ${mucMo.nhan}`}>
          {dsCon.map((c, i) => (
            <Link
              key={c.to}
              to={c.to}
              className={`tc-the ${mucMo.mau}`}
              style={{ '--i': i }}
              title={c.mo_ta}
            >
              <span className="ico"><c.icon size={24} strokeWidth={1.9} /></span>
              <span className="nhan">{c.nhan}</span>
            </Link>
          ))}
        </nav>
      </div>
    )
  }

  return (
    <div className="tc">
      <div className="tc-bia">
        <img src={ANH_BIA} alt="Ảnh bìa" />
      </div>

      <div className="tc-chao">
        <b className="tc-loi-chao">{loiChao}, {user?.ho_ten}</b>
        <span className="muted small">
          {VAI_TRO[vaiTro] || vaiTro}{user?.ten_don_vi ? ` · ${user.ten_don_vi}` : ''}
        </span>
      </div>

      <nav className="tc-luoi" aria-label="Chức năng chính">
        {dsModule.map((m, i) => (
          <button
            key={m.key}
            type="button"
            className={`tc-the ${m.mau}`}
            style={{ '--i': i }}
            onClick={() => chamThe(m)}
          >
            <span className="ico"><m.icon size={26} strokeWidth={1.9} /></span>
            <span className="nhan">{m.nhan}</span>
          </button>
        ))}
      </nav>

    </div>
  )
}
