// src/modules/cau-hinh/NguoiDungExcel.jsx
// Hộp thoại nhập danh sách tài khoản từ Excel / CSV / JSON — chỉ dành cho admin.
// Cùng mạch với nhập danh mục đơn vị: đọc file ở client → chuẩn hoá → validate
// → PREVIEW → mới gọi RPC. Khớp theo `Tên đăng nhập`: đã có thì cập nhật, chưa
// có thì thêm.
import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Download, Upload, FileJson, FileSpreadsheet, CheckCircle2, AlertTriangle, ShieldAlert } from 'lucide-react'
import Modal from '../../components/Modal'
import { Badge } from '../../components/ui'
import { rpc } from '../../lib/api'
import { useAuth } from '../../auth/AuthContext'
import { useToast } from '../../components/ToastContext'
import { VAI_TRO } from '../../lib/constants'
import { docFileNguoiDung, kiemTraDanhSach, xuatMauNguoiDung } from './nguoiDungIO'

/**
 * Số dòng gửi mỗi lượt gọi RPC.
 *
 * Băm mật khẩu PBKDF2 25.000 vòng tốn khoảng 4 ms CPU, mà mỗi lượt gọi trên gói
 * Workers Free chỉ được 10 ms. Gửi cả trăm dòng một phát là chắc chắn bị cắt
 * giữa chừng, nên chia lô nhỏ và gọi nhiều lần — chậm hơn vài giây nhưng chạy
 * được trên mọi gói. Dòng không đổi mật khẩu gần như không tốn CPU, nhưng cứ
 * chia đều cho đơn giản.
 */
const LO_MOI_LUOT = 2

export default function NhapNguoiDung({ open, onClose, nguoiDung = [], donVi = [] }) {
  const { user } = useAuth()
  const toast = useToast()
  const qc = useQueryClient()
  const [rows, setRows] = useState([])
  const [ketQua, setKetQua] = useState(null)
  const [dangGui, setDangGui] = useState(false)
  const [xong, setXong] = useState(0) // số dòng đã gửi xong, để hiện tiến độ
  const [tenFile, setTenFile] = useState('')

  const doc = async (file) => {
    setKetQua(null)
    setTenFile(file.name)
    try {
      const userDaCo = new Set(nguoiDung.map((u) => String(u.username).toLowerCase()))
      const maDonVi = new Set(donVi.map((d) => String(d.ma).toUpperCase()))
      const data = kiemTraDanhSach(await docFileNguoiDung(file), userDaCo, maDonVi)
      setRows(data)
      if (!data.length) toast.loi('File không có dòng dữ liệu nào')
    } catch (e) {
      setRows([])
      toast.loi(`Không đọc được file: ${e.message}`)
    }
  }

  const gui = async () => {
    setDangGui(true)
    setXong(0)
    const hopLe = rows.filter((r) => !r._loi)
    const gop = { them: 0, cap_nhat: 0, loi: [] }
    try {
      for (let i = 0; i < hopLe.length; i += LO_MOI_LUOT) {
        const lo = hopLe.slice(i, i + LO_MOI_LUOT)
        const kq = await rpc('import_nguoi_dung', {
          p_actor_id: user.id,
          p_rows: lo.map(({ _loi, _moi, ...r }) => r), // giữ _dong để báo lỗi đúng dòng
        })
        gop.them += kq.them
        gop.cap_nhat += kq.cap_nhat
        gop.loi.push(...(kq.loi || []))
        setXong(Math.min(i + LO_MOI_LUOT, hopLe.length))
      }
      setKetQua(gop)
      qc.invalidateQueries({ queryKey: ['nguoi_dung'] })
      toast.ok(`Đã thêm ${gop.them} và cập nhật ${gop.cap_nhat} tài khoản`)
    } catch (e) {
      // Lỗi giữa chừng: các lô trước đã ghi rồi, phải nói rõ để không nhập lại mù
      setKetQua({ ...gop, dut_giua_chung: true })
      toast.loi(e)
    } finally {
      setDangGui(false)
    }
  }

  const dong = () => {
    setRows([])
    setKetQua(null)
    setTenFile('')
    setXong(0)
    onClose()
  }

  const soLoi = rows.filter((r) => r._loi).length
  const soHopLe = rows.length - soLoi
  const soMoi = rows.filter((r) => !r._loi && r._moi).length

  return (
    <Modal
      open={open}
      title="Nhập danh sách tài khoản từ Excel"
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
            {dangGui ? `Đang nhập ${xong}/${soHopLe}…` : `Nhập ${soHopLe} dòng hợp lệ`}
          </button>
        </>
      }
    >
      <div className="alert info mb">
        <AlertTriangle size={17} />
        <span>
          Khớp theo <b>Tên đăng nhập</b>: đã có thì <b>cập nhật</b>, chưa có thì <b>thêm</b> — không
          xoá tài khoản nào. Cột <b>Mã đơn vị</b> dùng mã khoa trong Cấu hình → Đơn vị (ví dụ A17),
          bắt buộc với vai trò ĐD trưởng. Cột <b>Vai trò</b> nhận cả nhãn tiếng Việt (
          {Object.values(VAI_TRO).join(', ')}) lẫn mã ({Object.keys(VAI_TRO).join(', ')}).
        </span>
      </div>

      <div className="alert warn mb">
        <ShieldAlert size={17} />
        <span>
          Cột <b>Mật khẩu</b> ghi mật khẩu dạng chữ thường đọc được, chỉ dùng lúc nhập — hệ thống
          băm lại rồi mới lưu. Nhập xong nên <b>xoá file</b> khỏi máy, và nhắc các khoa đổi mật khẩu
          ngay lần đăng nhập đầu. Với tài khoản đã có, để trống ô này thì mật khẩu cũ giữ nguyên.
        </span>
      </div>

      <div className="btn-row mb">
        <button className="btn" onClick={() => xuatMauNguoiDung(donVi)}>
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
        <div className={`alert ${ketQua.loi?.length || ketQua.dut_giua_chung ? 'warn' : 'ok'} mb`}>
          <CheckCircle2 size={17} />
          <span>
            Đã thêm <b>{ketQua.them}</b> tài khoản, cập nhật <b>{ketQua.cap_nhat}</b> tài khoản.
            {ketQua.dut_giua_chung && (
              <>
                {' '}
                <b>Lần nhập bị dừng giữa chừng</b> — số ở trên là phần đã ghi xong. Sửa lỗi rồi nhập
                lại chính file đó: những dòng đã vào sẽ được cập nhật chứ không nhân đôi.
              </>
            )}
            {ketQua.loi?.length > 0 && (
              <>
                {' '}
                <b>{ketQua.loi.length}</b> dòng lỗi:
                <ul style={{ margin: '6px 0 0 16px' }}>
                  {ketQua.loi.map((l, i) => (
                    <li key={i}>
                      Dòng {l.dong} ({l.username}): {l.loi}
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
                  <th>Tên đăng nhập</th>
                  <th>Họ và tên</th>
                  <th>Vai trò</th>
                  <th>Đơn vị</th>
                  <th>Mật khẩu</th>
                  <th>Kết quả</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r._dong} style={r._loi ? { background: 'var(--danger-soft)' } : undefined}>
                    <td>{r._dong}</td>
                    <td>
                      <code>{r.username || '—'}</code>
                    </td>
                    <td>{r.ho_ten || <span className="muted">(trống)</span>}</td>
                    <td>{VAI_TRO[r.vai_tro] || r.vai_tro || '—'}</td>
                    <td>{r.ma_don_vi || <span className="muted">Toàn viện</span>}</td>
                    <td>
                      {r.mat_khau ? (
                        <Badge tone={r._moi ? 'brand' : 'warn'}>{r._moi ? 'Đặt mới' : 'Đổi lại'}</Badge>
                      ) : (
                        <span className="muted" title="Không có trong file — giữ nguyên mật khẩu cũ">
                          giữ nguyên
                        </span>
                      )}
                    </td>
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
          cần ít nhất <b>Tên đăng nhập</b> và <b>Họ và tên</b>.{' '}
          <FileJson size={13} style={{ verticalAlign: -2 }} /> JSON: mảng các object{' '}
          <code>{'{ username, ho_ten, vai_tro, ma_don_vi, chuc_vu, mat_khau, active }'}</code>. Tải
          file mẫu ở trên để xem đủ cột và trang hướng dẫn.
        </p>
      )}
    </Modal>
  )
}
