// src/modules/nhan-su/ChonAvatar.jsx
// Chọn ảnh đại diện: nén ngay ở máy (cắt vuông 512px, JPEG) rồi mới tải lên
// bucket `van-ban`, thư mục `avatar/`. Ảnh gốc từ điện thoại không bao giờ
// được tải lên — vừa tốn dung lượng vừa chậm khi mở danh sách.
import { useState } from 'react'
import { ImagePlus, Trash2, User } from 'lucide-react'
import { taiTepLen } from '../../lib/api'
import { nenAnhVuong } from '../../lib/anh'
import { useToast } from '../../components/ToastContext'

const kb = (n) => `${Math.round(n / 1024)} KB`

export default function ChonAvatar({ url, ten, onChange, onBusy }) {
  const toast = useToast()
  const [dangTai, setDangTai] = useState(false)
  const [ghiChu, setGhiChu] = useState('')

  const chon = async (file) => {
    setDangTai(true)
    onBusy?.(true)
    try {
      const nen = await nenAnhVuong(file)
      const duongDan = await taiTepLen(nen, 'avatar/')
      onChange(duongDan)
      setGhiChu(`Đã nén ${kb(file.size)} → ${kb(nen.size)}`)
    } catch (e) {
      toast.loi(e)
    } finally {
      setDangTai(false)
      onBusy?.(false)
    }
  }

  return (
    <div className="avatar-chon">
      {url ? (
        <img className="avatar" src={url} width={84} height={84} alt={ten || 'Ảnh đại diện'} />
      ) : (
        <span className="avatar trong" style={{ width: 84, height: 84 }}>
          <User size={40} />
        </span>
      )}

      <div>
        <div className="btn-row">
          <label className={`btn sm${dangTai ? ' ' : ''}`} style={{ cursor: dangTai ? 'wait' : 'pointer' }}>
            <ImagePlus size={15} /> {dangTai ? 'Đang xử lý…' : url ? 'Đổi ảnh' : 'Chọn ảnh'}
            <input
              type="file"
              accept="image/*"
              hidden
              disabled={dangTai}
              onChange={(e) => {
                const file = e.target.files?.[0]
                e.target.value = '' // chọn lại đúng file vừa rồi vẫn kích hoạt onChange
                if (file) chon(file)
              }}
            />
          </label>
          {url && (
            <button
              className="btn sm ghost"
              disabled={dangTai}
              onClick={() => {
                onChange('')
                setGhiChu('')
              }}
            >
              <Trash2 size={15} /> Bỏ ảnh
            </button>
          )}
        </div>
        <p className="small muted" style={{ margin: '6px 0 0' }}>
          {ghiChu || 'Ảnh được cắt vuông, thu về 512px và nén trước khi tải lên.'}
        </p>
      </div>
    </div>
  )
}
