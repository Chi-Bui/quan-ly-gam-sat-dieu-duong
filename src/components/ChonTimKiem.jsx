// src/components/ChonTimKiem.jsx — hộp chọn có ô gõ để lọc (combobox).
// Dùng thay <select> ở các bộ lọc/danh mục dài (72 đơn vị, danh mục quy trình…):
// vẫn là danh sách chọn sẵn, nhưng gõ vài chữ là thu gọn danh sách ngay.
// Bỏ dấu khi so khớp nên gõ "hoi suc" cũng ra "Hồi sức".
import { useState, useRef, useEffect, useMemo, useId } from 'react'
import { ChevronDown, X } from 'lucide-react'
import { boDau } from '../lib/format'

/**
 * @param value      giá trị đang chọn ('' = tuỳ chọn đầu tiên / tất cả)
 * @param onChange   nhận giá trị mới (chuỗi, giống <select>)
 * @param options    [{ value, label }] — value '' được coi là mục "tất cả"
 * @param placeholder chữ mờ khi chưa chọn gì
 * @param disabled
 * @param style      style cho khung ngoài (đặt minWidth như <select> cũ)
 */
export default function ChonTimKiem({
  value = '',
  onChange,
  options = [],
  placeholder = 'Chọn…',
  disabled = false,
  style,
}) {
  const [mo, setMo] = useState(false)
  const [tim, setTim] = useState('')
  const [sang, datSangState] = useState(0) // dòng đang sáng, phục vụ phím mũi tên
  const sangRef = useRef(0) // bản mới nhất, tránh đọc phải state cũ khi gõ nhanh
  const boc = useRef(null)
  const oNhap = useRef(null)
  const dsRef = useRef(null)
  const id = useId()

  const datSang = (n) => {
    sangRef.current = n
    datSangState(n)
  }

  const daChon = options.find((o) => String(o.value) === String(value))
  const loc = useMemo(() => {
    const k = boDau(tim.trim())
    if (!k) return options
    return options.filter((o) => boDau(String(o.label)).includes(k))
  }, [options, tim])

  // Đóng khi bấm ra ngoài — không dùng onBlur vì bấm vào dòng cũng làm mất focus.
  useEffect(() => {
    if (!mo) return
    const ngoai = (e) => {
      if (boc.current && !boc.current.contains(e.target)) setMo(false)
    }
    document.addEventListener('mousedown', ngoai)
    return () => document.removeEventListener('mousedown', ngoai)
  }, [mo])

  // Giữ dòng đang sáng luôn nằm trong tầm nhìn.
  useEffect(() => {
    if (!mo || !dsRef.current) return
    dsRef.current.querySelector('[data-sang="1"]')?.scrollIntoView({ block: 'nearest' })
  }, [mo, sang, loc])

  const bat = () => {
    if (disabled) return
    setTim('')
    datSang(Math.max(0, loc.findIndex((o) => String(o.value) === String(value))))
    setMo(true)
    requestAnimationFrame(() => oNhap.current?.select())
  }

  const chon = (o) => {
    onChange(String(o.value))
    setMo(false)
    setTim('')
  }

  const phim = (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      if (!mo) return bat()
      const b = e.key === 'ArrowDown' ? sangRef.current + 1 : sangRef.current - 1
      datSang(Math.min(loc.length - 1, Math.max(0, b)))
    } else if (e.key === 'Enter') {
      if (mo && loc[sangRef.current]) {
        e.preventDefault()
        chon(loc[sangRef.current])
      }
    } else if (e.key === 'Escape') {
      setMo(false)
      setTim('')
    }
  }

  return (
    <div className={`combo${mo ? ' mo' : ''}`} ref={boc} style={style}>
      <input
        ref={oNhap}
        className="input combo-o"
        role="combobox"
        aria-expanded={mo}
        aria-controls={id}
        autoComplete="off"
        disabled={disabled}
        placeholder={placeholder}
        value={mo ? tim : daChon?.label ?? ''}
        onChange={(e) => {
          setTim(e.target.value)
          datSang(0)
          if (!mo) setMo(true)
        }}
        onMouseDown={() => !mo && bat()}
        onKeyDown={phim}
      />
      {!disabled && value !== '' && options.some((o) => o.value === '') && (
        <button
          type="button"
          className="combo-xoa"
          title="Bỏ lọc"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            onChange('')
            setMo(false)
          }}
        >
          <X size={14} />
        </button>
      )}
      <ChevronDown size={15} className="combo-mui" />

      {mo && (
        <div className="combo-menu" id={id} role="listbox" ref={dsRef}>
          {loc.length === 0 && <div className="combo-trong">Không có mục nào khớp</div>}
          {loc.map((o, i) => (
            <div
              key={String(o.value)}
              role="option"
              aria-selected={String(o.value) === String(value)}
              data-sang={i === sang ? '1' : '0'}
              className={`combo-opt${i === sang ? ' sang' : ''}${
                String(o.value) === String(value) ? ' chon' : ''
              }`}
              onMouseEnter={() => datSang(i)}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => chon(o)}
            >
              {o.label}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
