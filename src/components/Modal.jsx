// src/components/Modal.jsx — hộp thoại + hộp xác nhận.
import { useEffect } from 'react'
import { X, AlertTriangle, Check, Trash2 } from 'lucide-react'

export default function Modal({ open, title, onClose, children, footer, wide }) {
  useEffect(() => {
    if (!open) return
    const esc = (e) => e.key === 'Escape' && onClose?.()
    document.addEventListener('keydown', esc)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', esc)
      document.body.style.overflow = ''
    }
  }, [open, onClose])

  if (!open) return null

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <div className={`modal${wide ? ' wide' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
        <header className="modal-head">
          <h3>{title}</h3>
          <button className="btn ghost icon" onClick={onClose} aria-label="Đóng">
            <X size={18} />
          </button>
        </header>
        <div className="modal-body">{children}</div>
        {footer && <footer className="modal-foot">{footer}</footer>}
      </div>
    </div>
  )
}

export function XacNhan({ open, title = 'Xác nhận', message, onOk, onCancel, okText = 'Đồng ý', danger }) {
  return (
    <Modal
      open={open}
      title={title}
      onClose={onCancel}
      footer={
        <>
          <button className="btn" onClick={onCancel}>
            <X size={16} /> Huỷ
          </button>
          <button className={`btn ${danger ? 'danger' : 'primary'}`} onClick={onOk}>
            {danger ? <Trash2 size={16} /> : <Check size={16} />} {okText}
          </button>
        </>
      }
    >
      <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
        {danger && <AlertTriangle size={21} style={{ color: 'var(--danger)', flexShrink: 0 }} />}
        <div>{message}</div>
      </div>
    </Modal>
  )
}
