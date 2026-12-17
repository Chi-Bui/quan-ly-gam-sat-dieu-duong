// src/components/KyTen.jsx — bảng ký tay (signature pad) vẽ trên canvas.
// Ký được bằng chuột lẫn ngón tay/bút cảm ứng. Kết quả trả ra là ảnh PNG dạng
// data URL để lưu thẳng vào cột chu_ky của phiếu, không cần bucket riêng.
import { useRef, useEffect, useState } from 'react'
import { Eraser, Check } from 'lucide-react'

const CAO = 150 // chiều cao vùng ký (px CSS)

export default function KyTen({ value, onChange, disabled, hint }) {
  const canvasRef = useRef(null)
  const veRef = useRef(false) // đang vẽ nét
  const coNetRef = useRef(false) // đã có nét nào chưa (để biết khi nào xuất ảnh)
  const anhRef = useRef(value || '') // ảnh chữ ký hiện có, dùng khi phải vẽ lại canvas
  const [daKy, setDaKy] = useState(Boolean(value))

  // Canvas dùng độ phân giải theo devicePixelRatio cho nét ký không bị rỗ.
  // Đặt lại kích thước là canvas bị xoá trắng, nên luôn vẽ lại ảnh trong anhRef.
  const dungCanvas = () => {
    const c = canvasRef.current
    if (!c) return
    const dpr = window.devicePixelRatio || 1
    const w = c.clientWidth
    c.width = Math.round(w * dpr)
    c.height = Math.round(CAO * dpr)
    const ctx = c.getContext('2d')
    ctx.scale(dpr, dpr)
    ctx.lineWidth = 2
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.strokeStyle = '#111'
    if (anhRef.current) {
      const img = new Image()
      img.onload = () => ctx.drawImage(img, 0, 0, w, CAO)
      img.src = anhRef.current
    }
  }

  useEffect(() => {
    dungCanvas()
    const doKichThuoc = () => dungCanvas()
    window.addEventListener('resize', doKichThuoc)
    return () => window.removeEventListener('resize', doKichThuoc)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Chữ ký đến từ bên ngoài (mở lại phiếu cũ) mới phải vẽ lại — nét vừa ký thì
  // đã nằm sẵn trên canvas, vẽ lại chỉ làm nhoè và nháy hình.
  useEffect(() => {
    const v = value || ''
    if (v === anhRef.current) return
    anhRef.current = v
    coNetRef.current = Boolean(v)
    setDaKy(Boolean(v))
    dungCanvas()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value])

  const toaDo = (e) => {
    const r = canvasRef.current.getBoundingClientRect()
    const p = e.touches?.[0] ?? e
    return { x: p.clientX - r.left, y: p.clientY - r.top }
  }

  const batDau = (e) => {
    if (disabled) return
    e.preventDefault()
    veRef.current = true
    const ctx = canvasRef.current.getContext('2d')
    const { x, y } = toaDo(e)
    ctx.beginPath()
    ctx.moveTo(x, y)
  }

  const veTiep = (e) => {
    if (!veRef.current || disabled) return
    e.preventDefault()
    const ctx = canvasRef.current.getContext('2d')
    const { x, y } = toaDo(e)
    ctx.lineTo(x, y)
    ctx.stroke()
    coNetRef.current = true
  }

  const ketThuc = () => {
    if (!veRef.current) return
    veRef.current = false
    if (!coNetRef.current) return
    setDaKy(true)
    anhRef.current = canvasRef.current.toDataURL('image/png')
    onChange?.(anhRef.current)
  }

  const xoa = () => {
    const c = canvasRef.current
    c.getContext('2d').clearRect(0, 0, c.width, c.height)
    coNetRef.current = false
    anhRef.current = ''
    setDaKy(false)
    onChange?.('')
  }

  return (
    <div className="ky">
      <canvas
        ref={canvasRef}
        className="ky-bang"
        style={{ height: CAO, touchAction: 'none', cursor: disabled ? 'not-allowed' : 'crosshair' }}
        onMouseDown={batDau}
        onMouseMove={veTiep}
        onMouseUp={ketThuc}
        onMouseLeave={ketThuc}
        onTouchStart={batDau}
        onTouchMove={veTiep}
        onTouchEnd={ketThuc}
      />
      {!daKy && <span className="ky-mo">Ký tại đây</span>}

      <div className="ky-thanh">
        <span className="small muted">
          {daKy ? (
            <>
              <Check size={13} style={{ verticalAlign: -2, color: 'var(--ok)' }} /> Đã ký — lưu phiếu
              để ghi lại
            </>
          ) : (
            hint || 'Dùng chuột hoặc ngón tay ký vào khung trên'
          )}
        </span>
        <span className="spacer" style={{ flex: 1 }} />
        <button type="button" className="btn sm" onClick={xoa} disabled={disabled || !daKy}>
          <Eraser size={15} /> Ký lại
        </button>
      </div>
    </div>
  )
}
