// src/auth/LoginPage.jsx — form đăng nhập username + mật khẩu.
// Hệ thống mới triển khai (chưa có quản trị viên) thì hiện form KHỞI TẠO:
// người đầu tiên đặt tên bệnh viện và tạo tài khoản Quản trị hệ thống.
import { useState } from 'react'
import { LogIn, AlertCircle, ShieldCheck } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { useAuth } from './AuthContext'
import { LOGO } from '../lib/constants'
import { rpc } from '../lib/api'
import { useThongTin, KHOA_THONG_TIN } from '../lib/thongTin'

export default function LoginPage() {
  const { login } = useAuth()
  const qc = useQueryClient()
  const tt = useThongTin()
  const [username, setUsername] = useState('')
  const [matKhau, setMatKhau] = useState('')
  const [kt, setKt] = useState({ ten_benh_vien: '', ten_phong: 'Phòng Điều dưỡng', ho_ten: '', nhap_lai: '' })
  const [loi, setLoi] = useState('')
  const [dangGui, setDangGui] = useState(false)

  const khoiTao = tt.can_khoi_tao

  const guiForm = async (e) => {
    e.preventDefault()
    setLoi('')
    setDangGui(true)
    try {
      if (khoiTao) {
        if (matKhau !== kt.nhap_lai) throw new Error('Mật khẩu nhập lại không khớp.')
        await rpc('khoi_tao_he_thong', {
          p_ten_benh_vien: kt.ten_benh_vien,
          p_ten_phong: kt.ten_phong,
          p_ho_ten: kt.ho_ten,
          p_username: username.trim(),
          p_mat_khau: matKhau,
        })
        await qc.invalidateQueries({ queryKey: KHOA_THONG_TIN })
      }
      await login(username.trim(), matKhau)
    } catch (err) {
      setLoi(
        /Sai ten dang nhap|Sai tên/i.test(err.message)
          ? 'Sai tên đăng nhập hoặc mật khẩu.'
          : err.message,
      )
    } finally {
      setDangGui(false)
    }
  }

  const o = (k) => (e) => setKt({ ...kt, [k]: e.target.value })

  return (
    <div className="login-wrap">
      <form className="login-card" onSubmit={guiForm}>
        <div className="login-logo">
          <img src={LOGO} alt={tt.ten_benh_vien} />
        </div>
        <p className="tren">Hệ thống quản lý</p>
        <h1>Điều dưỡng số</h1>
        <p className="sub">{khoiTao ? 'Khởi tạo hệ thống' : tt.ten_benh_vien}</p>

        {tt.loi && (
          <div className="alert danger mb">
            <AlertCircle size={17} />
            <span>{tt.loi.message}</span>
          </div>
        )}

        {khoiTao && (
          <div className="alert info mb">
            <ShieldCheck size={17} />
            <span>
              Hệ thống chưa có tài khoản nào. Tài khoản bạn tạo dưới đây là <b>Quản trị hệ thống</b>.
              Màn hình này chỉ xuất hiện một lần.
            </span>
          </div>
        )}

        {loi && (
          <div className="alert danger mb">
            <AlertCircle size={17} />
            <span>{loi}</span>
          </div>
        )}

        {khoiTao && (
          <>
            <div className="field mb">
              <label htmlFor="tenbv">Tên bệnh viện</label>
              <input id="tenbv" className="input" value={kt.ten_benh_vien} onChange={o('ten_benh_vien')}
                placeholder="Ví dụ: Bệnh viện Đa khoa tỉnh …" required autoFocus />
            </div>
            <div className="field mb">
              <label htmlFor="tenphong">Tên phòng quản lý điều dưỡng</label>
              <input id="tenphong" className="input" value={kt.ten_phong} onChange={o('ten_phong')} required />
            </div>
            <div className="field mb">
              <label htmlFor="hoten">Họ tên quản trị viên</label>
              <input id="hoten" className="input" value={kt.ho_ten} onChange={o('ho_ten')} required />
            </div>
          </>
        )}

        <div className="field mb">
          <label htmlFor="username">Tên đăng nhập</label>
          <input
            id="username"
            className="input"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            autoComplete="username"
            autoFocus={!khoiTao}
            placeholder={khoiTao ? 'chữ không dấu, ví dụ: admin' : undefined}
            required
          />
        </div>

        <div className="field mb">
          <label htmlFor="matkhau">Mật khẩu{khoiTao ? ' (tối thiểu 6 ký tự)' : ''}</label>
          <input
            id="matkhau"
            type="password"
            className="input"
            value={matKhau}
            onChange={(e) => setMatKhau(e.target.value)}
            autoComplete={khoiTao ? 'new-password' : 'current-password'}
            required
          />
        </div>

        {khoiTao && (
          <div className="field mb">
            <label htmlFor="nhaplai">Nhập lại mật khẩu</label>
            <input id="nhaplai" type="password" className="input" value={kt.nhap_lai} onChange={o('nhap_lai')}
              autoComplete="new-password" required />
          </div>
        )}

        <button className="btn primary" style={{ width: '100%' }} disabled={dangGui || tt.dangTai}>
          {dangGui ? <span className="spinner" /> : khoiTao ? <ShieldCheck size={17} /> : <LogIn size={17} />}
          {dangGui ? 'Đang xử lý…' : khoiTao ? 'Tạo quản trị viên và vào hệ thống' : 'Đăng nhập'}
        </button>

        {!khoiTao && (
          <p className="small muted mt" style={{ textAlign: 'center', margin: '14px 0 0' }}>
            Quên mật khẩu? Liên hệ {tt.ten_phong} để đặt lại.
          </p>
        )}
      </form>
    </div>
  )
}
