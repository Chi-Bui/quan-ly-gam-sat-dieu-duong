// src/components/NhapNgay.jsx — ô nhập NGÀY dạng dd/mm/yyyy (giờ Việt Nam).
//
// Gõ tay hoàn toàn, KHÔNG mở bảng chọn lịch. Tự chèn dấu "/" khi gõ và chỉ nhận
// chữ số. value / onChange vẫn dùng chuỗi ISO 'YYYY-MM-DD' hệt input[type=date]
// cũ, nên mọi chỗ gọi và toàn bộ backend không phải sửa gì thêm — chỉ thay thẻ.
import { useState, useEffect } from 'react'
import { isoSangVn, vnSangIso } from '../lib/format'

/** Đưa chuỗi người dùng gõ về khuôn dd/mm/yyyy, tự chèn "/". */
function khuonNgay(raw) {
  const s = String(raw ?? '')
  const d = s.replace(/\D/g, '').slice(0, 8)
  let ra = d
  if (d.length > 4) ra = `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}`
  else if (d.length > 2) ra = `${d.slice(0, 2)}/${d.slice(2)}`
  // Giữ dấu "/" người dùng vừa gõ ngay sau đúng 2 hoặc 4 chữ số (gõ tiếp cho mượt)
  if (/\/$/.test(s) && (d.length === 2 || d.length === 4)) ra += '/'
  return ra
}

export default function NhapNgay({
  value,
  onChange,
  disabled,
  className = 'input',
  placeholder = 'dd/mm/yyyy',
  ...rest
}) {
  const [text, setText] = useState(() => isoSangVn(value))

  // Đồng bộ khi value bên ngoài đổi (nạp lại form, tự chỉnh…) NHƯNG không xoá
  // chữ đang gõ dở: chỉ nạp lại khi ngày mà value biểu thị khác ngày text đang có.
  useEffect(() => {
    if ((vnSangIso(text) || '') !== (value || '')) setText(isoSangVn(value))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value])

  const doi = (e) => {
    const s = khuonNgay(e.target.value)
    setText(s)
    onChange(vnSangIso(s) || '')
  }

  return (
    <input
      type="text"
      inputMode="numeric"
      autoComplete="off"
      className={className}
      placeholder={placeholder}
      disabled={disabled}
      value={text}
      onChange={doi}
      {...rest}
    />
  )
}
