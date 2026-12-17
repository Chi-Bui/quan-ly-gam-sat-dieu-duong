// src/layout/DoiMatKhau.jsx — đổi mật khẩu qua RPC (hash phía server).
import { useState } from 'react'
import Modal from '../components/Modal'
import { Field } from '../components/ui'
import { rpc } from '../lib/api'
import { useAuth } from '../auth/AuthContext'
import { useToast } from '../components/ToastContext'

export default function DoiMatKhau({ open, onClose }) {
  const { user } = useAuth()
  const toast = useToast()
  const [cu, setCu] = useState('')
  const [moi, setMoi] = useState('')
  const [lai, setLai] = useState('')
  const [dangGui, setDangGui] = useState(false)

  const dong = () => {
    setCu(''); setMoi(''); setLai('')
    onClose()
  }

  const luu = async () => {
    if (moi !== lai) return toast.loi('Hai lần nhập mật khẩu mới không khớp')
    if (moi.length < 6) return toast.loi('Mật khẩu mới phải từ 6 ký tự trở lên')
    setDangGui(true)
    try {
      await rpc('doi_mat_khau', { p_actor_id: user.id, p_mat_khau_cu: cu, p_mat_khau_moi: moi })
      toast.ok('Đã đổi mật khẩu')
      dong()
    } catch (e) {
      toast.loi(/khong dung|không đúng/i.test(e.message) ? 'Mật khẩu hiện tại không đúng' : e.message)
    } finally {
      setDangGui(false)
    }
  }

  return (
    <Modal
      open={open}
      title="Đổi mật khẩu"
      onClose={dong}
      footer={
        <>
          <button className="btn" onClick={dong}>Huỷ</button>
          <button className="btn primary" onClick={luu} disabled={dangGui || !cu || !moi}>
            {dangGui ? 'Đang lưu…' : 'Lưu'}
          </button>
        </>
      }
    >
      <div className="form-grid">
        <Field label="Mật khẩu hiện tại" required full>
          <input type="password" className="input" value={cu} onChange={(e) => setCu(e.target.value)} autoComplete="current-password" />
        </Field>
        <Field label="Mật khẩu mới" required hint="Tối thiểu 6 ký tự">
          <input type="password" className="input" value={moi} onChange={(e) => setMoi(e.target.value)} autoComplete="new-password" />
        </Field>
        <Field label="Nhập lại mật khẩu mới" required>
          <input type="password" className="input" value={lai} onChange={(e) => setLai(e.target.value)} autoComplete="new-password" />
        </Field>
      </div>
    </Modal>
  )
}
