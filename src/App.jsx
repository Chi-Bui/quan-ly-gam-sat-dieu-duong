// src/App.jsx — router + chặn route theo vai trò.
import { useEffect, useState } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { QueryClient, QueryClientProvider, MutationCache } from '@tanstack/react-query'
import { AuthProvider, useAuth } from './auth/AuthContext'
import { ToastProvider } from './components/ToastContext'
import LoginPage from './auth/LoginPage'
import AppLayout from './layout/AppLayout'
import DashboardPage from './modules/dashboard/DashboardPage'
import NhanSuPage from './modules/nhan-su/NhanSuPage'
import VanBanPage from './modules/van-ban/VanBanPage'
import GiamSatPage from './modules/giam-sat/GiamSatPage'
import VeSinhTayPage from './modules/ve-sinh-tay/VeSinhTayPage'
import BaoCaoPage from './modules/bao-cao/BaoCaoPage'
import CauHinhPage from './modules/cau-hinh/CauHinhPage'
import TrangChuMobile from './modules/trang-chu/TrangChuMobile'

// Trang Tổng quan gom số liệu của gần như mọi module, nên bất kỳ thao tác ghi
// nào thành công cũng làm số liệu tổng quan cũ đi — đánh dấu lại ở một chỗ cho
// khỏi sót module nào quên gọi invalidate ['dashboard'].
const qc = new QueryClient({
  defaultOptions: { queries: { refetchOnWindowFocus: false, retry: 1, staleTime: 30_000 } },
  mutationCache: new MutationCache({
    onSuccess: () => qc.invalidateQueries({ queryKey: ['dashboard'] }),
  }),
})

/** Chặn route ở tầng UI. Backend (RPC) vẫn kiểm quyền độc lập. */
function CanRole({ roles, children }) {
  const { vaiTro } = useAuth()
  if (!roles.includes(vaiTro)) return <Navigate to="/" replace />
  return children
}

/** Màn hình điện thoại (cùng ngưỡng 860px với CSS .only-mobile). */
const MQ_MOBILE = '(max-width: 860px)'
function useLaMobile() {
  const [la, setLa] = useState(() => window.matchMedia(MQ_MOBILE).matches)
  useEffect(() => {
    const mq = window.matchMedia(MQ_MOBILE)
    const doi = () => setLa(mq.matches)
    mq.addEventListener('change', doi)
    return () => mq.removeEventListener('change', doi)
  }, [])
  return la
}

function Routing() {
  const { user } = useAuth()
  const laMobile = useLaMobile()
  if (!user) return <LoginPage />

  return (
    <Routes>
      <Route element={<AppLayout />}>
        {/* Điện thoại: trang chủ là lưới thẻ chức năng; Tổng quan nằm ở /tong-quan. */}
        <Route index element={laMobile ? <TrangChuMobile /> : <DashboardPage />} />
        <Route path="tong-quan" element={<DashboardPage />} />
        <Route
          path="nhan-su"
          element={
            <CanRole roles={['admin', 'phong_dd', 'dd_truong']}>
              <NhanSuPage />
            </CanRole>
          }
        />
        <Route path="van-ban" element={<VanBanPage />} />
        <Route
          path="giam-sat/*"
          element={
            <CanRole roles={['admin', 'phong_dd', 'dd_truong']}>
              <GiamSatPage />
            </CanRole>
          }
        />
        <Route
          path="ve-sinh-tay/*"
          element={
            <CanRole roles={['admin', 'phong_dd', 'dd_truong']}>
              <VeSinhTayPage />
            </CanRole>
          }
        />
        <Route path="bao-cao/*" element={<BaoCaoPage />} />
        <Route
          path="cau-hinh"
          element={
            <CanRole roles={['admin', 'phong_dd']}>
              <CauHinhPage />
            </CanRole>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}

export default function App() {
  return (
    <QueryClientProvider client={qc}>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routing />
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </QueryClientProvider>
  )
}
