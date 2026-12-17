import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './styles/tokens.css'
import './styles/app.css'

// Áp theme đã lưu trước khi render để tránh nháy màu.
const theme =
  localStorage.getItem('ctdd_theme') ||
  (window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
document.documentElement.dataset.theme = theme

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// Service worker: chỉ đăng ký ở bản build, để dev không vướng HMR của Vite.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  const daCoSW = Boolean(navigator.serviceWorker.controller)
  let dangTaiLai = false

  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).catch(() => {})
  })

  // Bản mới chiếm quyền -> tải lại một lần để dùng ngay (bỏ qua lần cài đầu tiên).
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!daCoSW || dangTaiLai) return
    dangTaiLai = true
    window.location.reload()
  })
}
