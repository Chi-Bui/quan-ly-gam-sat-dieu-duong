// src/modules/giam-sat/AnhMinhChung.jsx
// Cột "Hình ảnh minh chứng" của một mục bảng kiểm.
//
// Người giám sát đứng ngay tại giường bệnh nên đường vào chính là CHỤP THẲNG
// bằng camera sau (input capture="environment"); nút thứ hai lấy ảnh có sẵn
// trong máy cho lúc chụp trước rồi mới ngồi nhập phiếu.
//
// Ảnh được nén ngay trên máy (cạnh dài 1280px, JPEG) rồi mới tải lên bucket R2
// riêng 'anh-minh-chung/'. Ảnh gốc 3–8 MB của điện thoại không bao giờ rời máy.
import { useState } from 'react'
import { Camera, ImagePlus, X } from 'lucide-react'
import { taiTepLen } from '../../lib/api'
import { nenAnhMinhChung } from '../../lib/anh'
import { useToast } from '../../components/ToastContext'

export const SO_ANH_TOI_DA = 6

/** Tiền tố kho ảnh minh chứng — phải khớp TIEN_TO_ANH của worker/lib/tep.js. */
const TIEN_TO = 'anh-minh-chung/'

export default function AnhMinhChung({
  anh = [], nhan, onChange, onBusy, chiXem = false, toiDa = SO_ANH_TOI_DA,
}) {
  const toast = useToast()
  const [dangTai, setDangTai] = useState(false)

  const them = async (files) => {
    const con = toiDa - anh.length
    if (con <= 0) {
      toast.loi(`Mỗi mục chỉ kèm tối đa ${toiDa} ảnh`)
      return
    }
    if (files.length > con) toast.loi(`Chỉ nhận thêm ${con} ảnh cho mục này`)

    setDangTai(true)
    onBusy?.(true)
    try {
      const moi = []
      for (const file of files.slice(0, con)) {
        const nen = await nenAnhMinhChung(file)
        moi.push(await taiTepLen(nen, TIEN_TO))
      }
      // Nhận hàm cập nhật để hai lần chọn ảnh liên tiếp không đè mất nhau
      onChange((cu = []) => [...cu, ...moi].slice(0, toiDa))
    } catch (e) {
      toast.loi(e)
    } finally {
      setDangTai(false)
      onBusy?.(false)
    }
  }

  const xoa = (url) => onChange((cu = []) => cu.filter((u) => u !== url))

  return (
    <div className="minh-chung">
      {anh.length > 0 && (
        <div className="mc-anh">
          {anh.map((url) => (
            <span key={url} className="mc-o">
              <a href={url} target="_blank" rel="noreferrer" title="Xem ảnh cỡ lớn">
                <img src={url} alt={`Minh chứng ${nhan}`} loading="lazy" />
              </a>
              {!chiXem && (
                <button
                  className="mc-xoa"
                  onClick={() => xoa(url)}
                  title="Bỏ ảnh"
                  aria-label={`Bỏ ảnh minh chứng mục ${nhan}`}
                >
                  <X size={11} />
                </button>
              )}
            </span>
          ))}
        </div>
      )}

      {!chiXem && (
        <div className="mc-nut">
          <NutChonAnh
            nhan={`Chụp ảnh minh chứng mục ${nhan}`}
            capture
            dangTai={dangTai}
            day={anh.length >= toiDa}
            toiDa={toiDa}
            onChon={them}
          >
            <Camera size={15} />
          </NutChonAnh>
          <NutChonAnh
            nhan={`Thêm ảnh có sẵn cho mục ${nhan}`}
            dangTai={dangTai}
            day={anh.length >= toiDa}
            toiDa={toiDa}
            onChon={them}
          >
            <ImagePlus size={15} />
          </NutChonAnh>
        </div>
      )}
    </div>
  )
}

/**
 * Nút bọc input file. `capture` mở thẳng camera sau trên điện thoại; trên máy
 * bàn thuộc tính này bị bỏ qua nên vẫn ra hộp thoại chọn file bình thường.
 */
function NutChonAnh({ nhan, capture = false, dangTai, day, toiDa, onChon, children }) {
  const khoa = dangTai || day
  return (
    <label
      className={`mc-them${khoa ? ' khoa' : ''}`}
      title={day ? `Đã đủ ${toiDa} ảnh` : nhan}
      aria-label={nhan}
    >
      {dangTai ? <span className="mc-cho" /> : children}
      <input
        type="file"
        accept="image/*"
        {...(capture ? { capture: 'environment' } : { multiple: true })}
        hidden
        disabled={khoa}
        onChange={(e) => {
          const files = [...(e.target.files || [])]
          e.target.value = '' // chọn lại đúng ảnh vừa rồi vẫn kích hoạt onChange
          if (files.length) onChon(files)
        }}
      />
    </label>
  )
}
