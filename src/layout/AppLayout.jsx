// src/layout/AppLayout.jsx — sidebar 6 module + header. Menu render theo vai trò.
import { useState } from 'react'
import { NavLink, Outlet, useNavigate, useLocation } from 'react-router-dom'
import {
  LayoutDashboard, Users, FileText, ClipboardCheck, BarChart3, Settings,
  Menu, LogOut, Moon, Sun, KeyRound, UserCog, PanelLeft, Home, ArrowLeft,
} from 'lucide-react'
import { useAuth } from '../auth/AuthContext'
import { LOGO, MENU, VAI_TRO } from '../lib/constants'
import DoiMatKhau from './DoiMatKhau'
import ThongTinCaNhan from './ThongTinCaNhan'
import { useThongTin } from '../lib/thongTin'

const ICONS = { LayoutDashboard, Users, FileText, ClipboardCheck, BarChart3, Settings }

export default function AppLayout() {
  const { user, logout, vaiTro } = useAuth()
  const tt = useThongTin()
  const nav = useNavigate()
  const loc = useLocation()

  // "Vệ sinh tay" là một tab BÊN TRONG mục Giám sát -> giữ mục Giám sát sáng
  // khi đang ở các trang /ve-sinh-tay.
  const menuActive = (to, isActive) =>
    isActive || (to === '/giam-sat' && loc.pathname.startsWith('/ve-sinh-tay'))
    || (to === '/' && loc.pathname === '/tong-quan')
  const [moMenu, setMoMenu] = useState(false)
  // Thu gọn sidebar trên desktop (mobile dùng ngăn kéo moMenu, không dùng cờ này).
  const [anSidebar, setAnSidebar] = useState(
    () => localStorage.getItem('ctdd_an_sidebar') === '1',
  )
  const [moDoiMK, setMoDoiMK] = useState(false)
  const [moTTCN, setMoTTCN] = useState(false)
  const [toi, setToi] = useState(() => document.documentElement.dataset.theme === 'dark')

  const doiTheme = () => {
    const t = toi ? 'light' : 'dark'
    document.documentElement.dataset.theme = t
    localStorage.setItem('ctdd_theme', t)
    setToi(!toi)
  }

  const thoat = () => {
    logout()
    nav('/', { replace: true })
  }

  const doiAnSidebar = () => {
    const v = !anSidebar
    setAnSidebar(v)
    localStorage.setItem('ctdd_an_sidebar', v ? '1' : '0')
  }

  const menu = MENU.filter((m) => m.roles.includes(vaiTro))

  // Quay lại trang trước trong app; mở thẳng link (không có lịch sử) thì về trang chủ.
  const quayLai = () => {
    if ((window.history.state?.idx ?? 0) > 0) nav(-1)
    else nav('/', { replace: true })
  }

  return (
    <div className={`app${anSidebar ? ' sidebar-an' : ''}`}>
      {moMenu && <div className="scrim only-mobile" onClick={() => setMoMenu(false)} />}

      <aside className={`sidebar${moMenu ? ' open' : ''}`}>
        <div className="sidebar-brand">
          <img className="logo" src={LOGO} width={42} height={42} alt={tt.ten_benh_vien} />
          <div>
            <small className="tren">Hệ thống quản lý</small>
            Điều dưỡng số
            <small>{tt.ten_benh_vien}</small>
          </div>
        </div>

        <nav className="sidebar-nav">
          {menu.map((m) => {
            const Icon = ICONS[m.icon]
            return (
              <NavLink
                key={m.to}
                to={m.to}
                end={m.to === '/'}
                className={({ isActive }) => `nav-item${menuActive(m.to, isActive) ? ' active' : ''}`}
                onClick={() => setMoMenu(false)}
              >
                <Icon size={17} />
                {m.nhan}
              </NavLink>
            )
          })}
        </nav>

        <div className="sidebar-foot">
          {user?.ten_don_vi ? `Đơn vị: ${user.ten_don_vi}` : 'Phạm vi: toàn viện'}
        </div>
      </aside>

      <div className="main">
        <header className="header">
          <button className="btn ghost icon only-mobile" onClick={() => setMoMenu(true)} aria-label="Mở menu">
            <Menu size={19} />
          </button>
          <button
            className="btn ghost icon only-desktop"
            onClick={doiAnSidebar}
            title={anSidebar ? 'Hiện menu' : 'Ẩn menu'}
            aria-label={anSidebar ? 'Hiện menu' : 'Ẩn menu'}
          >
            <PanelLeft size={19} />
          </button>
          <img className="header-logo logo" src={LOGO} width={34} height={34} alt="" />
          <span className="spacer" />

          <div className="header-user">
            <b>{user?.ho_ten}</b>
            <span>{VAI_TRO[vaiTro] || vaiTro}</span>
          </div>

          <button className="btn ghost icon" onClick={doiTheme} title="Sáng / tối" aria-label="Đổi giao diện">
            {toi ? <Sun size={17} /> : <Moon size={17} />}
          </button>
          <button className="btn ghost icon" onClick={() => setMoTTCN(true)} title="Thông tin cá nhân" aria-label="Thông tin cá nhân">
            <UserCog size={17} />
          </button>
          <button className="btn ghost icon" onClick={() => setMoDoiMK(true)} title="Đổi mật khẩu" aria-label="Đổi mật khẩu">
            <KeyRound size={17} />
          </button>
          <button className="btn ghost icon" onClick={thoat} title="Đăng xuất" aria-label="Đăng xuất">
            <LogOut size={17} />
          </button>
        </header>

        <main className="content">
          <Outlet />
        </main>
      </div>

      {/* Thanh dưới (mobile): chỉ nút Trang chủ; đang ở trang con thì có thêm
          nút quay lại ngay cạnh. Các module khác vào từ lưới thẻ trang chủ. */}
      <nav className="tabbar tabbar-gon only-mobile">
        {(loc.pathname !== '/' || loc.search.includes('muc=')) && (
          <button className="tab-item" onClick={quayLai} aria-label="Quay lại">
            <span className="ico">
              <ArrowLeft size={20} />
            </span>
            <span>Quay lại</span>
          </button>
        )}
        <NavLink to="/" end className={({ isActive }) => `tab-item${isActive ? ' active' : ''}`}>
          <span className="ico">
            <Home size={20} />
          </span>
          <span>Trang chủ</span>
        </NavLink>
      </nav>

      <DoiMatKhau open={moDoiMK} onClose={() => setMoDoiMK(false)} />
      {moTTCN && <ThongTinCaNhan open onClose={() => setMoTTCN(false)} />}
    </div>
  )
}
