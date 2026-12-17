// src/layout/ThongTinCaNhan.jsx — người dùng tự cập nhật thông tin cá nhân.
// Chỉ sửa thông tin hồ sơ (họ tên, chức vụ, liên hệ…). Tên đăng nhập, vai trò,
// đơn vị và trạng thái do quản trị hệ thống quản lý nên chỉ hiển thị, không sửa.
// Component chỉ được gắn khi mở (AppLayout mount có điều kiện) nên state luôn nạp
// dữ liệu mới nhất từ phiên đăng nhập.
// Người thuộc một đơn vị (trừ lãnh đạo) khai thêm số giường kế hoạch và số bác sỹ
// của đơn vị mình — nạp số mới nhất từ server vì phiên cũ có thể chưa có.
import { useState, useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import Modal from '../components/Modal'
import { Field } from '../components/ui'
import { rpc } from '../lib/api'
import { useAuth } from '../auth/AuthContext'
import { useToast } from '../components/ToastContext'
import { VAI_TRO, TRINH_DO_ND } from '../lib/constants'

export default function ThongTinCaNhan({ open, onClose }) {
  const { user, capNhatHoSo } = useAuth()
  const toast = useToast()
  const qc = useQueryClient()
  const coDonVi = user.don_vi_id != null && user.vai_tro !== 'lanh_dao'

  const rong = () => ({
    ho_ten: user.ho_ten || '',
    chuc_vu: user.chuc_vu || '',
    cap_bac: user.cap_bac || '',
    nam_sinh: user.nam_sinh || '',
    gioi_tinh: user.gioi_tinh || '',
    so_dien_thoai: user.so_dien_thoai || '',
    chung_chi_qldd: user.chung_chi_qldd || '',
    trinh_do: user.trinh_do || '',
    id_zalo: user.id_zalo || '',
    giuong_ke_hoach: user.giuong_ke_hoach ?? '',
    so_bac_sy: user.so_bac_sy ?? '',
  })

  const [f, setF] = useState(rong)
  const [dangGui, setDangGui] = useState(false)
  const dat = (k) => (e) => setF({ ...f, [k]: e.target.value })
  // Số đơn vị chỉ gửi lên sau khi đã nạp được số hiện tại — tránh ghi đè bằng ô trống.
  const [daNapDonVi, setDaNapDonVi] = useState(false)

  useEffect(() => {
    if (!coDonVi) return
    let huy = false
    rpc('ho_so_toi')
      .then((hs) => {
        if (huy || !hs) return
        setF((p) => ({ ...p, giuong_ke_hoach: hs.giuong_ke_hoach ?? '', so_bac_sy: hs.so_bac_sy ?? '' }))
        setDaNapDonVi(true)
      })
      .catch(() => {})
    return () => { huy = true }
  }, [coDonVi])

  const dong = () => onClose()

  const luu = async () => {
    if (!f.ho_ten.trim()) return toast.loi('Vui lòng nhập họ và tên')
    setDangGui(true)
    try {
      const hoSo = await rpc('cap_nhat_ho_so', {
        p_ho_ten: f.ho_ten,
        p_chuc_vu: f.chuc_vu || null,
        p_cap_bac: f.cap_bac || null,
        p_nam_sinh: f.nam_sinh || null,
        p_gioi_tinh: f.gioi_tinh || null,
        p_so_dien_thoai: f.so_dien_thoai || null,
        p_chung_chi_qldd: f.chung_chi_qldd || null,
        p_trinh_do: f.trinh_do || null,
        p_id_zalo: f.id_zalo || null,
        ...(coDonVi && daNapDonVi
          ? {
              p_giuong_ke_hoach: f.giuong_ke_hoach === '' ? 0 : Number(f.giuong_ke_hoach),
              p_so_bac_sy: f.so_bac_sy === '' ? 0 : Number(f.so_bac_sy),
            }
          : {}),
      })
      capNhatHoSo(hoSo)
      if (coDonVi) {
        // Báo cáo tháng / tổng hợp ngày đọc số giường kế hoạch của đơn vị.
        qc.invalidateQueries({ queryKey: ['co_cau'] })
        qc.invalidateQueries({ queryKey: ['tong_hop_ngay'] })
      }
      toast.ok('Đã cập nhật thông tin cá nhân')
      onClose()
    } catch (e) {
      toast.loi(e)
    } finally {
      setDangGui(false)
    }
  }

  return (
    <Modal
      open={open}
      title="Thông tin cá nhân"
      onClose={dong}
      footer={
        <>
          <button className="btn" onClick={dong}>Huỷ</button>
          <button className="btn primary" onClick={luu} disabled={dangGui || !f.ho_ten.trim()}>
            {dangGui ? 'Đang lưu…' : 'Lưu'}
          </button>
        </>
      }
    >
      <div className="form-grid">
        <Field label="Tên đăng nhập" hint="Do quản trị cấp, không tự đổi">
          <input className="input" value={user.username || ''} disabled />
        </Field>
        <Field label="Vai trò">
          <input className="input" value={VAI_TRO[user.vai_tro] || user.vai_tro || ''} disabled />
        </Field>
        <Field label="Đơn vị / khoa">
          <input className="input" value={user.ten_don_vi || 'Toàn viện'} disabled />
        </Field>

        <Field label="Họ và tên" required>
          <input className="input" value={f.ho_ten} onChange={dat('ho_ten')} />
        </Field>
        <Field label="Chức vụ">
          <input className="input" value={f.chuc_vu} onChange={dat('chuc_vu')} />
        </Field>
        <Field label="Cấp bậc">
          <input className="input" value={f.cap_bac} onChange={dat('cap_bac')} />
        </Field>
        <Field label="Năm sinh">
          <input
            className="input"
            inputMode="numeric"
            placeholder="VD: 1985"
            value={f.nam_sinh}
            onChange={dat('nam_sinh')}
          />
        </Field>
        <Field label="Giới tính">
          <select className="select" value={f.gioi_tinh} onChange={dat('gioi_tinh')}>
            <option value="">—</option>
            <option value="Nam">Nam</option>
            <option value="Nữ">Nữ</option>
          </select>
        </Field>
        <Field label="Số điện thoại">
          <input
            type="tel"
            inputMode="tel"
            className="input"
            value={f.so_dien_thoai}
            onChange={dat('so_dien_thoai')}
          />
        </Field>
        <Field label="ID Zalo">
          <input className="input" value={f.id_zalo} onChange={dat('id_zalo')} />
        </Field>
        <Field label="Trình độ chuyên môn">
          <select className="select" value={f.trinh_do} onChange={dat('trinh_do')}>
            <option value="">—</option>
            {TRINH_DO_ND.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </Field>
        <Field label="Chứng chỉ quản lý điều dưỡng">
          <select className="select" value={f.chung_chi_qldd} onChange={dat('chung_chi_qldd')}>
            <option value="">—</option>
            <option value="Đã có">Đã có</option>
            <option value="Chưa có">Chưa có</option>
          </select>
        </Field>

        {coDonVi && (
          <>
            <span className="form-sep">Thông tin đơn vị ({user.ten_don_vi})</span>
            <Field label="Số giường kế hoạch">
              <input type="number" min="0" inputMode="numeric" className="input"
                disabled={!daNapDonVi} value={f.giuong_ke_hoach} onChange={dat('giuong_ke_hoach')} />
            </Field>
            <Field label="Số bác sỹ">
              <input type="number" min="0" inputMode="numeric" className="input"
                disabled={!daNapDonVi} value={f.so_bac_sy} onChange={dat('so_bac_sy')} />
            </Field>
          </>
        )}
      </div>
    </Modal>
  )
}
