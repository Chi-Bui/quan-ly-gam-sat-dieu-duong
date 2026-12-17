// src/modules/nhan-su/ImportExcel.jsx
// Import nhân sự từ Excel: tải file mẫu → đọc bằng SheetJS ở client → map cột →
// validate → PREVIEW → mới gọi RPC insert. Báo rõ từng dòng lỗi.
import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Download, Upload, CheckCircle2, AlertTriangle } from 'lucide-react'
import Modal from '../../components/Modal'
import { Badge } from '../../components/ui'
import { rpc } from '../../lib/api'
import { useAuth } from '../../auth/AuthContext'
import { useToast } from '../../components/ToastContext'
import { ngay } from '../../lib/format'
import { TRINH_DO, LOAI_NHAN_SU, DOI_TUONG_NHAN_SU } from '../../lib/constants'
import { chuanDong, kiemTraDanhSach, locTruocKhiGui } from './nhanSuIO'

/** Gặp hồ sơ trùng tên trong cùng khoa thì làm gì. */
const KHI_TRUNG = [
  {
    id: 'them',
    nhan: 'Vẫn thêm mới',
    mo_ta: 'Giữ cả hai — dùng khi khoa thật sự có hai người trùng tên',
  },
  {
    id: 'bo_qua',
    nhan: 'Bỏ qua dòng trùng',
    mo_ta: 'Chỉ thêm người chưa có; hồ sơ đang có giữ nguyên',
  },
  {
    id: 'ghi_de',
    nhan: 'Ghi đè hồ sơ cũ',
    mo_ta: 'Cập nhật hồ sơ đang có bằng số liệu trong file',
  },
]

const MAU = [
  {
    'Họ và tên': 'Nguyễn Thị A',
    'Mã đơn vị': 'A27',
    'Giới tính': 'Nữ',
    'Ngày sinh': '1995-04-20',
    'Trình độ': 'Đại học',
    'Chức danh': 'Điều dưỡng viên',
    'Số CCHN': '001234/BYT-CCHN',
    'Ngày cấp CCHN': '2020-06-15',
    'Phạm vi hành nghề': 'Chăm sóc người bệnh',
    'Hạn CCHN': '2030-06-15',
    'Số điện thoại': '0912345678',
    'Bắt đầu công tác': '06/2020',
    'Đối tượng': 'LĐHĐ',
    Loại: 'Chính thức',
    'Ngày bắt đầu học việc': '',
    'Ngày kết thúc học việc': '',
    'Ngày bắt đầu thử việc': '',
    'Ngày kết thúc thử việc': '',
    'Ngày ký hợp đồng': '2020-06-01',
    'Ngày hết hợp đồng': '2026-06-01',
    'Trạng thái': 'Đang làm việc',
    'Ghi chú': '',
  },
]

export default function ImportExcel({ open, onClose, donVi, khoaDonVi }) {
  const { user } = useAuth()
  const toast = useToast()
  const qc = useQueryClient()
  const [rows, setRows] = useState([])
  const [ketQua, setKetQua] = useState(null)
  const [dangGui, setDangGui] = useState(false)
  const [khiTrung, setKhiTrung] = useState('bo_qua')

  const maHopLe = new Set(donVi.map((d) => String(d.ma).toUpperCase()))

  const taiMau = async () => {
    const XLSX = await import('xlsx')
    const ws = XLSX.utils.json_to_sheet(MAU)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Nhan su')
    XLSX.writeFile(wb, 'mau-import-nhan-su.xlsx')
  }

  const docFile = async (file) => {
    setKetQua(null)
    try {
      const XLSX = await import('xlsx')
      // CSV phải đọc dạng chuỗi, đọc nhị phân thì SheetJS đoán sai bảng mã và
      // tiêu đề tiếng Việt ("Họ và tên", "Mã đơn vị") hỏng dấu, không map được cột.
      // cellDates: true -> ô ngày về thẳng Date, khỏi phụ thuộc XLSX.SSF
      // (bản ESM không phơi SSF ra namespace nên đọc số sê-ri sẽ hỏng).
      const wb = /\.csv$/i.test(file.name)
        ? XLSX.read(await file.text(), { type: 'string', cellDates: true })
        : XLSX.read(await file.arrayBuffer(), { cellDates: true })
      const raw = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '' })

      const data = kiemTraDanhSach(
        raw.map((r) => chuanDong(r, XLSX)),
        maHopLe,
        Boolean(khoaDonVi),
      )
      setRows(data)
      if (!data.length) toast.loi('File không có dòng dữ liệu nào')
    } catch (e) {
      setRows([])
      toast.loi(`Không đọc được file: ${e.message}`)
    }
  }

  const gui = async () => {
    setDangGui(true)
    try {
      const kq = await rpc('import_nhan_su', {
        p_actor_id: user.id,
        p_rows: rows.filter((r) => !r._loi).map(locTruocKhiGui),
        p_khi_trung: khiTrung,
      })
      setKetQua(kq)
      qc.invalidateQueries({ queryKey: ['nhan_su'] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
      toast.ok(
        [
          kq.da_them ? `thêm ${kq.da_them}` : '',
          kq.da_ghi_de ? `ghi đè ${kq.da_ghi_de}` : '',
          kq.da_bo_qua ? `bỏ qua ${kq.da_bo_qua}` : '',
        ].filter(Boolean).join(', ') || 'Không có hồ sơ nào được nhập',
      )
    } catch (e) {
      toast.loi(e)
    } finally {
      setDangGui(false)
    }
  }

  const dong = () => {
    setRows([])
    setKetQua(null)
    onClose()
  }

  const soLoi = rows.filter((r) => r._loi).length
  const soHopLe = rows.length - soLoi

  return (
    <Modal
      open={open}
      title="Import nhân sự từ Excel"
      onClose={dong}
      wide
      footer={
        <>
          <button className="btn" onClick={dong}>
            Đóng
          </button>
          <button className="btn primary" onClick={gui} disabled={dangGui || soHopLe <= 0 || Boolean(ketQua)}>
            <Upload size={16} /> {dangGui ? 'Đang nhập…' : `Nhập ${soHopLe} dòng hợp lệ`}
          </button>
        </>
      }
    >
      <div className="alert info mb">
        <AlertTriangle size={17} />
        <span>
          Tải file mẫu, điền dữ liệu rồi tải lên. Cột <b>Mã đơn vị</b> phải khớp mã trong danh mục
          {khoaDonVi ? ' (tài khoản của bạn bị khoá vào đơn vị mình nên cột này được bỏ qua)' : ''}.
          Ngày ghi dạng <code>dd/mm/yyyy</code> hoặc <code>yyyy-mm-dd</code>, riêng{' '}
          <b>Bắt đầu công tác</b> chỉ cần <code>mm/yyyy</code>. Trình độ, Chức danh, Đối tượng, Loại
          ghi bằng nhãn tiếng Việt hoặc mã đều được — file xuất từ nút <b>Xuất Excel</b> nhập lại
          được ngay.
        </span>
      </div>

      <div className="field mb">
        <label>Nếu trùng tên với hồ sơ đã có trong cùng khoa</label>
        <div className="btn-row" style={{ marginTop: 4 }}>
          {KHI_TRUNG.map((k) => (
            <button
              key={k.id}
              type="button"
              className={`btn sm${khiTrung === k.id ? ' primary' : ''}`}
              disabled={Boolean(ketQua)}
              onClick={() => setKhiTrung(k.id)}
            >
              {k.nhan}
            </button>
          ))}
        </div>
        <span className="hint">
          {KHI_TRUNG.find((k) => k.id === khiTrung)?.mo_ta}. So trùng theo <b>họ tên</b> trong{' '}
          <b>cùng một khoa</b>, không phân biệt hoa thường. Ghi đè chỉ đụng các cột có trong file —
          ảnh đại diện và dữ liệu Excel không có đều giữ nguyên.
        </span>
      </div>

      <div className="btn-row mb">
        <button className="btn" onClick={taiMau}>
          <Download size={16} /> Tải file mẫu
        </button>
        <label className="btn primary" style={{ cursor: 'pointer' }}>
          <Upload size={16} /> Chọn file Excel
          <input
            type="file"
            accept=".xlsx,.xls,.csv"
            hidden
            onChange={(e) => {
              const file = e.target.files?.[0]
              e.target.value = ''
              if (file) docFile(file)
            }}
          />
        </label>
      </div>

      {ketQua && (
        <div className={`alert ${ketQua.loi?.length ? 'warn' : 'ok'} mb`}>
          <CheckCircle2 size={17} />
          <span>
            Thêm mới <b>{ketQua.da_them ?? ketQua.thanh_cong}</b> hồ sơ
            {ketQua.da_ghi_de > 0 && <>, ghi đè <b>{ketQua.da_ghi_de}</b></>}
            {ketQua.da_bo_qua > 0 && <>, bỏ qua <b>{ketQua.da_bo_qua}</b> dòng trùng tên</>}.
            {ketQua.loi?.length > 0 && (
              <>
                {' '}
                <b>{ketQua.loi.length}</b> dòng lỗi:
                <ul style={{ margin: '6px 0 0 16px' }}>
                  {ketQua.loi.map((l, i) => (
                    <li key={i}>
                      Dòng {l.dong} ({l.ho_ten}): {l.loi}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </span>
        </div>
      )}

      {rows.length > 0 && !ketQua && (
        <>
          <p className="small muted">
            Xem trước {rows.length} dòng — <Badge tone="ok">{soHopLe} hợp lệ</Badge>{' '}
            {soLoi > 0 && <Badge tone="danger">{soLoi} lỗi</Badge>}
          </p>
          <div className="table-wrap" style={{ maxHeight: 340, overflowY: 'auto' }}>
            <table className="tbl">
              <thead>
                <tr>
                  <th>Dòng</th>
                  <th>Họ và tên</th>
                  <th>Đơn vị</th>
                  <th>Ngày sinh</th>
                  <th>Trình độ</th>
                  <th>Đối tượng / loại</th>
                  <th>Số CCHN</th>
                  <th>Hạn CCHN</th>
                  <th>Kết quả</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r._dong} style={r._loi ? { background: 'var(--danger-soft)' } : undefined}>
                    <td>{r._dong}</td>
                    <td>{r.ho_ten || <span className="muted">(trống)</span>}</td>
                    <td>{khoaDonVi ? '(đơn vị của bạn)' : r.ma_don_vi}</td>
                    <td className="nowrap">{ngay(r.ngay_sinh) || '—'}</td>
                    <td>{TRINH_DO[r.trinh_do] || r.trinh_do || '—'}</td>
                    <td className="nowrap">
                      {[DOI_TUONG_NHAN_SU[r.doi_tuong], LOAI_NHAN_SU[r.loai]].filter(Boolean).join(' · ') || '—'}
                    </td>
                    <td>{r.so_cchn}</td>
                    <td className="nowrap">{ngay(r.han_cchn) || '—'}</td>
                    <td>
                      {r._loi ? <Badge tone="danger">{r._loi}</Badge> : <Badge tone="ok">Hợp lệ</Badge>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </Modal>
  )
}
