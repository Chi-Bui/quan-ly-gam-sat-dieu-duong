// src/components/ToastContext.jsx — thông báo ngắn ở đáy màn hình.
import { createContext, useContext, useState, useCallback, useRef } from 'react'
import { CheckCircle2, AlertCircle } from 'lucide-react'

const ToastCtx = createContext(null)

export function ToastProvider({ children }) {
  const [msg, setMsg] = useState(null)
  const timer = useRef(null)

  const show = useCallback((text, loi = false) => {
    setMsg({ text, loi })
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setMsg(null), loi ? 5200 : 3000)
  }, [])

  const api = useRef({
    ok: (t) => show(t, false),
    loi: (t) => show(typeof t === 'string' ? t : t?.message || 'Có lỗi xảy ra', true),
  }).current

  return (
    <ToastCtx.Provider value={api}>
      {children}
      {msg && (
        <div className={`toast${msg.loi ? ' err' : ''}`} role="status">
          {msg.loi ? <AlertCircle size={16} /> : <CheckCircle2 size={16} />}
          <span>{msg.text}</span>
        </div>
      )}
    </ToastCtx.Provider>
  )
}

export const useToast = () => useContext(ToastCtx)
