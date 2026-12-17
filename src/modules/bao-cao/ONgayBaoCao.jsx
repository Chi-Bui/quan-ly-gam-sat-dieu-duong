// Ô "Ngày báo cáo" trong biểu mẫu báo cáo ngày: cho sửa ngày, nhưng không trùng
// ngày khoa đã có phiếu (trừ chính ngày gốc của phiếu đang sửa) và không vượt hôm nay.
import { Field } from '../../components/ui'
import NhapNgay from '../../components/NhapNgay'
import { isoNgay, ngay } from '../../lib/format'

/** Trả câu báo lỗi của ngày đã chọn, hoặc '' nếu hợp lệ. */
export function loiNgayBaoCao(d, { ngayDaCo, ngayGoc }) {
  if (!d) return 'Chưa nhập ngày báo cáo'
  if (d > isoNgay()) return 'Không báo cáo cho ngày chưa tới'
  if (d !== ngayGoc && ngayDaCo?.has(d)) return `Khoa đã có báo cáo ngày ${ngay(d)} — chọn ngày khác`
  return ''
}

export default function ONgayBaoCao({ value, onChange, ngayDaCo, ngayGoc }) {
  const loi = loiNgayBaoCao(value, { ngayDaCo, ngayGoc })
  return (
    <Field
      label="Ngày báo cáo"
      hint={loi ? <span style={{ color: 'var(--danger, #c0392b)' }}>{loi}</span> : 'Sửa được · không trùng ngày đã báo cáo'}
    >
      <NhapNgay value={value} onChange={(v) => v && onChange(v)} />
    </Field>
  )
}
