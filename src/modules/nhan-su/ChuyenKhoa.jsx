// src/modules/nhan-su/ChuyenKhoa.jsx
// Chuyển khoa (đổi đơn vị) cho một hồ sơ nhân sự.
//
// ĐD trưởng dùng nút này để điều chuyển nhân viên khoa mình sang khoa khác.
// Sau khi chuyển, hồ sơ thuộc khoa mới nên ĐD trưởng khoa cũ không còn thấy —
// server tự chặn chuyển hồ sơ của đơn vị khác, đây chỉ là lớp giao diện.
import { useState } from 'react'
import { ArrowRightLeft, Save, X } from 'lucide-react'
import Modal from '../../components/Modal'
import { Field } from '../../components/ui'
import ChonTimKiem from '../../components/ChonTimKiem'
import { tenDonVi } from '../../lib/constants'

export default function ChuyenKhoa({ nhanSu, donVi, onClose, onLuu, dangLuu }) {
  const [donViMoi, setDonViMoi] = useState('')
  const khoaHienTai = donVi.find((d) => d.id === nhanSu.don_vi_id)

  // Không cho chọn chính khoa đang ở — chuyển vào đúng khoa cũ là vô nghĩa.
  const luaChon = donVi
    .filter((d) => d.id !== nhanSu.don_vi_id)
    .map((d) => ({ value: d.id, label: tenDonVi(d) }))

  return (
    <Modal
      open
      title="Chuyển khoa"
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose}>
            <X size={16} /> Huỷ
          </button>
          <button
            className="btn primary"
            disabled={dangLuu || !donViMoi}
            onClick={() => onLuu(Number(donViMoi))}
          >
            <Save size={16} /> {dangLuu ? 'Đang chuyển…' : 'Chuyển khoa'}
          </button>
        </>
      }
    >
      <div className="alert info mb">
        <ArrowRightLeft size={17} />
        <span>
          Điều chuyển <b>{nhanSu.ho_ten}</b> sang một đơn vị khác. Sau khi chuyển, hồ sơ thuộc về
          đơn vị mới và sẽ hiển thị trong danh sách nhân sự của đơn vị đó.
        </span>
      </div>

      <div className="form-grid">
        <Field label="Đơn vị hiện tại">
          <input
            className="input"
            value={khoaHienTai ? `${khoaHienTai.ma} — ${khoaHienTai.ten}` : nhanSu.ten_don_vi || '—'}
            disabled
          />
        </Field>
        <Field label="Chuyển đến đơn vị" required>
          <ChonTimKiem
            value={donViMoi}
            onChange={setDonViMoi}
            placeholder="— Chọn đơn vị chuyển đến —"
            options={[{ value: '', label: '— Chọn đơn vị chuyển đến —' }, ...luaChon]}
          />
        </Field>
      </div>
    </Modal>
  )
}
