// src/modules/cau-hinh/DonViExcel.jsx
// Hộp thoại nhập danh mục đơn vị từ Excel / JSON — chỉ dành cho admin.
// Cùng mạch với import nhân sự: đọc file ở client → chuẩn hoá → validate →
// PREVIEW → mới gọi RPC. Khớp theo cột `ma`: đã có thì cập nhật, chưa có thì thêm.
import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Download, Upload, FileJson, FileSpreadsheet, CheckCircle2, AlertTriangle } from 'lucide-react'
import Modal from '../../components/Modal'
import { Badge } from '../../components/ui'
import { rpc } from '../../lib/api'
import { useAuth } from '../../auth/AuthContext'
import { useToast } from '../../components/ToastContext'
import { KHOI_DON_VI } from '../../lib/constants'
import { docFileDonVi, kiemTraDanhSach, xuatDonViExcel } from './donViIO'

export default function NhapDonVi({ open, onClose, donVi = [] }) {
  const { user } = useAuth()
  const toast = useToast()
  const qc = useQueryClient()
  const [rows, setRows] = useState([])
  const [ketQua, setKetQua] = useState(null)
  const [dangGui, setDangGui] = useState(false)
  const [tenFile, setTenFile] = useState('')

  const doc = async (file) => {
    setKetQua(null)
    setTenFile(file.name)
    try {
      const maDaCo = new Set(donVi.map((d) => String(d.ma).toUpperCase()))
      const data = kiemTraDanhSach(await docFileDonVi(file), maDaCo)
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
      const hopLe = rows.filter((r) => !r._loi)
      const kq = await rpc('import_don_vi', {
        p_actor_id: user.id,
        p_rows: hopLe.map(({ _dong, _loi, _moi, ...r }) => r),
      })
      setKetQua(kq)
      qc.invalidateQueries({ queryKey: ['don_vi'] })
      toast.ok(`Đã thêm ${kq.them} và cập nhật ${kq.cap_nhat} đơn vị`)
    } catch (e) {
      toast.loi(e)
    } finally {
      setDangGui(false)
    }
  }

  const dong = () => {
    setRows([])
    setKetQua(null)
    setTenFile('')
    onClose()
  }

  const taiMau = () =>
    xuatDonViExcel(
      donVi.length
        ? donVi
        : [{
            ma: 'A1', ten: 'Khoa Nội tim mạch', khoi: 'noi',
giuong_ke_hoach: 40, so_ky_thuat_vien: 8, so_dieu_duong: 20,
ghi_chu: '', active: true,
          }],
      'mau-danh-muc-don-vi.xlsx',
    )

  const soLoi = rows.filter((r) => r._loi).length
  const soHopLe = rows.length - soLoi
  const soMoi = rows.filter((r) => !r._loi && r._moi).length

  return (
    <Modal
      open={open}
      title="Nhập danh mục đơn vị từ Excel / JSON"
      onClose={dong}
      wide
      footer={
        <>
          <button className="btn" onClick={dong}>
            Đóng
          </button>
          <button
            className="btn primary"
            onClick={gui}
            disabled={dangGui || soHopLe <= 0 || Boolean(ketQua)}
          >
            <Upload size={16} />
            {dangGui ? 'Đang nhập…' : `Nhập ${soHopLe} dòng hợp lệ`}
          </button>
        </>
      }
    >
      <div className="alert info mb">
        <AlertTriangle size={17} />
        <span>
          Khớp theo cột <b>Mã</b>: mã đã có thì <b>cập nhật</b>, mã mới thì <b>thêm</b> — không xoá
          đơn vị nào. Cột <b>Khối</b> nhận cả nhãn tiếng Việt (
          {Object.values(KHOI_DON_VI).join(', ')}) lẫn mã ({Object.keys(KHOI_DON_VI).join(', ')}).
          File tải về từ nút <b>Xuất Excel</b> nhập lại được ngay, không phải sửa cột.
        </span>
      </div>

      <div className="btn-row mb">
        <button className="btn" onClick={taiMau}>
          <Download size={16} /> Tải file mẫu (.xlsx)
        </button>
        <label className="btn primary" style={{ cursor: 'pointer' }}>
          <Upload size={16} /> Chọn file
          <input
            type="file"
            accept=".xlsx,.xls,.csv,.json"
            hidden
            onChange={(e) => e.target.files[0] && doc(e.target.files[0])}
          />
        </label>
        {tenFile && (
          <span className="small muted" style={{ alignSelf: 'center' }}>
            {tenFile}
          </span>
        )}
      </div>

      {ketQua && (
        <div className={`alert ${ketQua.loi?.length ? 'warn' : 'ok'} mb`}>
          <CheckCircle2 size={17} />
          <span>
            Đã thêm <b>{ketQua.them}</b> đơn vị, cập nhật <b>{ketQua.cap_nhat}</b> đơn vị.
            {ketQua.loi?.length > 0 && (
              <>
                {' '}
                <b>{ketQua.loi.length}</b> dòng lỗi:
                <ul style={{ margin: '6px 0 0 16px' }}>
                  {ketQua.loi.map((l, i) => (
                    <li key={i}>
                      Dòng {l.dong} ({l.ma}): {l.loi}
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
            <Badge tone="brand">{soMoi} thêm mới</Badge>{' '}
            <Badge tone="info">{soHopLe - soMoi} cập nhật</Badge>{' '}
            {soLoi > 0 && <Badge tone="danger">{soLoi} lỗi</Badge>}
          </p>
          <div className="table-wrap" style={{ maxHeight: 340, overflowY: 'auto' }}>
            <table className="tbl">
              <thead>
                <tr>
                  <th>Dòng</th>
                  <th>Mã</th>
                  <th>Tên đơn vị</th>
                  <th>Khối</th>
                  <th className="num">Giường KH</th>
                  <th className="num">Kỹ thuật viên</th>
                  <th className="num">Điều dưỡng</th>
                  <th>Trạng thái</th>
                  <th>Kết quả</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r._dong} style={r._loi ? { background: 'var(--danger-soft)' } : undefined}>
                    <td>{r._dong}</td>
                    <td>
                      <code>{r.ma || '—'}</code>
                    </td>
                    <td>{r.ten || <span className="muted">(trống)</span>}</td>
                    <td>{KHOI_DON_VI[r.khoi] || r.khoi || '—'}</td>
                    <td className="num">
                      {r.giuong_ke_hoach === undefined ? (
                        <span className="muted" title="Không có trong file — giữ nguyên số đang có">
                          giữ nguyên
                        </span>
                      ) : (
                        r.giuong_ke_hoach
                      )}
                    </td>
                    <td className="num">
                      {r.so_ky_thuat_vien === undefined ? (
                        <span className="muted" title="Không có trong file — giữ nguyên số đang có">
                          giữ nguyên
                        </span>
                      ) : (
                        r.so_ky_thuat_vien
                      )}
                    </td>
                    <td className="num">
  {r.so_dieu_duong === undefined ? (
    <span className="muted" title="Không có trong file — giữ nguyên số đang có">
      giữ nguyên
    </span>
  ) : (
    r.so_dieu_duong
  )}
</td>
                    <td>{r.active ? 'Đang dùng' : 'Đã ẩn'}</td>
                    <td>
                      {r._loi ? (
                        <Badge tone="danger">{r._loi}</Badge>
                      ) : r._moi ? (
                        <Badge tone="brand">Thêm mới</Badge>
                      ) : (
                        <Badge tone="info">Cập nhật</Badge>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {!rows.length && !ketQua && (
        <p className="small muted" style={{ marginBottom: 0 }}>
          <FileSpreadsheet size={13} style={{ verticalAlign: -2 }} /> Excel/CSV: dòng đầu là tiêu đề,
          cần ít nhất hai cột <b>Mã</b> và <b>Tên đơn vị</b>.{' '}
          <FileJson size={13} style={{ verticalAlign: -2 }} /> JSON: mảng các object{' '}
          <code>{'{ ma, ten, khoi, giuong_ke_hoach, so_ky_thuat_vien, so_dieu_duong, ghi_chu, active }'}</code>.
        </p>
      )}
    </Modal>
  )
}
