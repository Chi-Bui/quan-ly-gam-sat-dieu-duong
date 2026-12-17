// src/modules/van-ban/XemTaiLieu.jsx — mở tài liệu ngay trong app.
// PDF và ảnh xem trực tiếp trong hộp thoại. Word/Excel thì trình duyệt không
// dựng được, nên đưa nút tải về / mở tab mới thay vì để khung trắng.
import { Download, ExternalLink, FileWarning, X } from 'lucide-react'
import Modal from '../../components/Modal'

/**
 * Đuôi file lấy từ URL (bỏ ?query, #hash). PDF trên R2 được lưu dạng gzip nên
 * khoá có thêm '.gz' — bỏ đuôi đó đi để vẫn nhận ra định dạng thật.
 */
export const duoiFile = (url = '') =>
  String(url)
    .split(/[?#]/)[0]
    .replace(/\.gz$/i, '')
    .split('.')
    .pop()
    ?.toLowerCase() || ''

const ANH = ['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'svg']

/** Xem trực tiếp được trong app hay không — dùng cả ở danh sách để chọn nhãn nút. */
export const xemDuocTrongApp = (url) => {
  const d = duoiFile(url)
  return d === 'pdf' || ANH.includes(d)
}

export default function XemTaiLieu({ vanBan, onClose }) {
  if (!vanBan) return null
  const url = vanBan.file_url
  const duoi = duoiFile(url)
  const laAnh = ANH.includes(duoi)

  return (
    <Modal
      open
      wide
      title={vanBan.trich_yeu || 'Tài liệu'}
      onClose={onClose}
      footer={
        <>
          <a className="btn" href={url} download target="_blank" rel="noreferrer">
            <Download size={16} /> Tải về
          </a>
          <a className="btn" href={url} target="_blank" rel="noreferrer">
            <ExternalLink size={16} /> Mở tab mới
          </a>
          <button className="btn primary" onClick={onClose}>
            <X size={16} /> Đóng
          </button>
        </>
      }
    >
      <p className="small muted" style={{ marginTop: 0 }}>
        {vanBan.so_ky_hieu ? `Số ${vanBan.so_ky_hieu} · ` : ''}
        {vanBan.ten_co_quan || 'Chưa ghi cơ quan ban hành'} · Định dạng {duoi.toUpperCase() || '—'}
      </p>

      {duoi === 'pdf' && (
        <iframe className="doc-khung" src={`${url}#view=FitH`} title={vanBan.trich_yeu} />
      )}

      {laAnh && <img className="doc-anh" src={url} alt={vanBan.trich_yeu} />}

      {!xemDuocTrongApp(url) && (
        <div className="alert warn">
          <FileWarning size={17} />
          <span>
            Tệp <b>.{duoi || 'không rõ định dạng'}</b> không xem trực tiếp được trong ứng dụng. Dùng
            nút <b>Tải về</b> để mở bằng Word/Excel. Muốn xem thẳng trong app thì tải văn bản lên
            dưới dạng <b>PDF</b>.
          </span>
        </div>
      )}
    </Modal>
  )
}
