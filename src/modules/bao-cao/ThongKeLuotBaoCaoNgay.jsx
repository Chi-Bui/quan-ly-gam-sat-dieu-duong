// src/modules/bao-cao/ThongKeLuotBaoCaoNgay.jsx
// Popup "Thống kê lượt báo cáo": đếm mỗi đơn vị (cả khối lâm sàng và cận lâm
// sàng) đã nộp bao nhiêu phiếu báo cáo ngày trong kỳ tháng. Kỳ tháng M tính từ
// ngày 26 tháng M−1 đến ngày 25 tháng M. Chỉ tính các ngày phải nộp báo cáo —
// bỏ ngày nghỉ lễ (lễ tự động + ngày nghỉ bổ sung) và thứ không phải báo cáo
// theo Cấu hình — nên phiếu lỡ nộp vào ngày lễ không được cộng vào.
import { useState, useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Download } from 'lucide-react'
import { rpc } from '../../lib/api'
import { Field, Loading, ErrorBox } from '../../components/ui'
import DataTable from '../../components/DataTable'
import ChonTimKiem from '../../components/ChonTimKiem'
import Modal from '../../components/Modal'
import { useToast } from '../../components/ToastContext'
import {
  isoNgay, ngay, so, phanTram, laNgayBaoCao, kyChuaHomNay, khoangKyBaoCao, DANH_SACH_THANG, DANH_SACH_NAM,
} from '../../lib/format'
import { KHOI_DON_VI } from '../../lib/constants'
import { useCaiDat } from '../../lib/hooks'

/** Mọi ngày trong [tu, den] dạng YYYY-MM-DD. */
function cacNgay(tu, den) {
  const ds = []
  for (let d = new Date(`${tu}T00:00:00`); isoNgay(d) <= den; d.setDate(d.getDate() + 1)) ds.push(isoNgay(d))
  return ds
}

// Khối lâm sàng (Nội, Ngoại) lên trước, CLS sau
const THU_TU_KHOI = { noi: 1, ngoai: 2, cls: 3 }

export default function ThongKeLuotBaoCaoNgay({ userId, onClose }) {
  const toast = useToast()
  const [ky, setKy] = useState(kyChuaHomNay)
  const { tu, den } = khoangKyBaoCao(ky)
  const homNay = isoNgay()

  const { data: caiDat = {} } = useCaiDat()
  const { data, isPending, error } = useQuery({
    queryKey: ['bao_cao_ngay', 'thong_ke_luot', userId, tu, den],
    queryFn: async () => {
      const [donVi, phieu] = await Promise.all([
        // Đơn vị đang phải nộp báo cáo ngày (mọi khối)
        rpc('ds_bao_cao_ngay', { p_actor_id: userId, p_ngay: den, p_khoi: 'tat_ca' }),
        rpc('ds_bao_cao_ngay_ky', { p_actor_id: userId, p_khoi: 'tat_ca', p_tu: tu, p_den: den }),
      ])
      return { donVi, phieu }
    },
  })

  // Ngày phải nộp trong kỳ (bỏ ngày lễ / ngày nghỉ); kỳ chưa hết thì chỉ tính đến hôm nay
  const ngayPhaiNop = useMemo(
    () =>
      cacNgay(tu, den < homNay ? den : homNay).filter((d) =>
        laNgayBaoCao(d, caiDat.bao_cao_ngay_thu, caiDat.bao_cao_ngay_nghi_le, caiDat.bao_cao_ngay_le_tu_dong !== '0'),
      ),
    [tu, den, homNay, caiDat],
  )

  const thongKe = useMemo(() => {
    if (!data) return []
    const tinh = new Set(ngayPhaiNop)
    const theoDv = new Map()
    const them = (r) => {
      if (!theoDv.has(r.don_vi_id)) {
        theoDv.set(r.don_vi_id, { don_vi_id: r.don_vi_id, ma: r.ma, ten: r.ten, khoi: r.khoi, ngayNop: new Set() })
      }
      return theoDv.get(r.don_vi_id)
    }
    data.donVi.forEach(them)
    // Đơn vị đã thôi báo cáo nhưng vẫn có phiếu trong kỳ cũng được liệt kê
    for (const r of data.phieu) if (tinh.has(r.ngay)) them(r).ngayNop.add(r.ngay)
    const soNgay = ngayPhaiNop.length
    return [...theoDv.values()]
      .map((r) => ({
        ...r,
        so_luot: r.ngayNop.size,
        so_ngay: soNgay,
        so_thieu: Math.max(0, soNgay - r.ngayNop.size),
        ti_le: soNgay ? (r.ngayNop.size / soNgay) * 100 : null,
      }))
      .sort(
        (a, b) =>
          (THU_TU_KHOI[a.khoi] ?? 9) - (THU_TU_KHOI[b.khoi] ?? 9) || String(a.ten).localeCompare(String(b.ten), 'vi'),
      )
  }, [data, ngayPhaiNop])

  const xuat = async () => {
    if (!thongKe.length) return toast.loi('Không có đơn vị nào để thống kê')
    const XLSX = await import('xlsx')
    const wb = XLSX.utils.book_new()
    const tieuDe = [
      [`THỐNG KÊ LƯỢT BÁO CÁO NGÀY THÁNG ${ky.thang}/${ky.nam}`],
      [`Từ ngày ${ngay(tu)} đến ngày ${ngay(den)} · ${ngayPhaiNop.length} ngày phải báo cáo (không tính ngày nghỉ lễ)`],
      [],
    ]
    const ws = XLSX.utils.aoa_to_sheet([
      ...tieuDe,
      ['STT', 'Khối', 'Mã', 'Đơn vị', 'Số ngày phải báo cáo', 'Số lượt báo cáo', 'Số ngày chưa báo cáo', 'Tỷ lệ (%)'],
      ...thongKe.map((r, i) => [
        i + 1,
        KHOI_DON_VI[r.khoi] || r.khoi || '',
        r.ma || '',
        r.ten,
        r.so_ngay,
        r.so_luot,
        r.so_thieu,
        r.ti_le === null ? '' : Number(r.ti_le.toFixed(1)),
      ]),
    ])
    ws['!cols'] = [{ wch: 5 }, { wch: 12 }, { wch: 10 }, { wch: 36 }, { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 10 }]
    XLSX.utils.book_append_sheet(wb, ws, 'Thong ke luot')

    // Sheet phụ: lưới đơn vị × ngày, "x" = đã nộp, để trống = chưa nộp
    const luoi = XLSX.utils.aoa_to_sheet([
      ...tieuDe,
      ['Đơn vị', ...ngayPhaiNop.map((d) => d.slice(8, 10) + '/' + d.slice(5, 7)), 'Tổng'],
      ...thongKe.map((r) => [r.ten, ...ngayPhaiNop.map((d) => (r.ngayNop.has(d) ? 'x' : '')), r.so_luot]),
    ])
    luoi['!cols'] = [{ wch: 36 }, ...ngayPhaiNop.map(() => ({ wch: 6 })), { wch: 7 }]
    XLSX.utils.book_append_sheet(wb, luoi, 'Chi tiet theo ngay')

    XLSX.writeFile(wb, `thong-ke-luot-bao-cao-ngay-thang-${ky.thang}-${ky.nam}.xlsx`)
    toast.ok(`Đã xuất thống kê ${thongKe.length} đơn vị`)
  }

  const cols = [
    { key: 'khoi', nhan: 'Khối', width: '14%', render: (r) => KHOI_DON_VI[r.khoi] || r.khoi || '—' },
    {
      key: 'ten',
      nhan: 'Đơn vị',
      mobileTieuDe: true,
      timKiemThem: ['ma'],
      render: (r) => (
        <>
          <b>{r.ten}</b>
          <div className="small muted">{r.ma}</div>
        </>
      ),
    },
    { key: 'so_luot', nhan: 'Lượt báo cáo', num: true, width: '14%', render: (r) => `${so(r.so_luot)} / ${so(r.so_ngay)}` },
    { key: 'so_thieu', nhan: 'Chưa báo cáo', num: true, width: '14%', render: (r) => so(r.so_thieu) },
    {
      key: 'ti_le',
      nhan: 'Tỷ lệ',
      num: true,
      width: '12%',
      render: (r) => (r.ti_le === null ? '—' : phanTram(r.ti_le.toFixed(1))),
    },
  ]

  return (
    <Modal
      open
      wide
      title="Thống kê lượt báo cáo ngày"
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose}>
            Đóng
          </button>
          <button className="btn primary" disabled={isPending || !thongKe.length} onClick={xuat}>
            <Download size={16} /> Xuất Excel
          </button>
        </>
      }
    >
      <div className="form-grid">
        <Field label="Tháng">
          <ChonTimKiem
            value={ky.thang}
            onChange={(v) => setKy({ ...ky, thang: Number(v) })}
            options={DANH_SACH_THANG.map((t) => ({ value: t.v, label: t.t }))}
          />
        </Field>
        <Field label="Năm">
          <ChonTimKiem
            value={ky.nam}
            onChange={(v) => setKy({ ...ky, nam: Number(v) })}
            options={DANH_SACH_NAM.map((y) => ({ value: y, label: String(y) }))}
          />
        </Field>
        <p className="small muted" style={{ gridColumn: '1 / -1', margin: 0 }}>
          Kỳ báo cáo từ {ngay(tu)} đến {ngay(den)} · {ngayPhaiNop.length} ngày phải báo cáo
          {den > homNay ? ` (tính đến hôm nay ${ngay(homNay)})` : ''} — không tính ngày nghỉ lễ. Gồm cả khối lâm sàng
          và cận lâm sàng.
        </p>
      </div>
      <ErrorBox error={error} />
      {isPending ? (
        <Loading />
      ) : (
        <DataTable cols={cols} rows={thongKe} emptyText="Không có đơn vị nào phải báo cáo ngày" />
      )}
    </Modal>
  )
}
