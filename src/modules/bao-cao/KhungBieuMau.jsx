// src/modules/bao-cao/KhungBieuMau.jsx
// Khung trang của biểu mẫu nhập báo cáo ngày: tiêu đề + nút quay lại ở đầu trang,
// nút thao tác ở cả đầu và cuối trang vì biểu mẫu dài, đỡ phải cuộn ngược lên.
import { ArrowLeft } from 'lucide-react'
import { Card } from '../../components/ui'

export default function KhungBieuMau({ title, onClose, footer, children }) {
  return (
    <>
      <div className="page-head">
        <button className="btn ghost icon" onClick={onClose} aria-label="Quay lại">
          <ArrowLeft size={19} />
        </button>
        <div>
          <h1>{title}</h1>
        </div>
        <span className="spacer" />
        <div className="btn-row">{footer}</div>
      </div>
      <Card>{children}</Card>
      <div className="btn-row mt" style={{ justifyContent: 'flex-end' }}>{footer}</div>
    </>
  )
}
