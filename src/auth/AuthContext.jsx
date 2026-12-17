// src/auth/AuthContext.jsx — auth TỰ QUẢN (username + mật khẩu).
// Đăng nhập qua RPC `dang_nhap`; Worker kiểm mật khẩu và trả về một THẺ PHIÊN
// ký HMAC. Phiên lưu ở localStorage: hồ sơ công khai (id, họ tên, vai trò,
// đơn vị) + thẻ — không bao giờ lưu mật khẩu.
//
// Mọi lời gọi sau đó gửi kèm thẻ ở header Authorization (src/lib/api.js), và
// server chỉ tin danh tính đọc ra từ thẻ.
import { createContext, useContext, useState, useCallback, useMemo, useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { rpc } from '../lib/api'

const AuthCtx = createContext(null)
const KEY = 'ctdd_user'

export function AuthProvider({ children }) {
  const qc = useQueryClient()
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(KEY) || 'null')
    } catch {
      return null
    }
  })

  const login = useCallback(
    async (username, matKhau) => {
      const u = await rpc('dang_nhap', { p_username: username, p_mat_khau: matKhau })
      localStorage.setItem(KEY, JSON.stringify(u))
      qc.clear() // đổi người dùng -> xoá cache, tránh lộ dữ liệu đơn vị khác
      setUser(u)
      return u
    },
    [qc],
  )

  const logout = useCallback(() => {
    localStorage.removeItem(KEY)
    qc.clear()
    setUser(null)
  }, [qc])

  /** Ghi đè hồ sơ công khai sau khi người dùng tự sửa thông tin cá nhân;
   *  giữ nguyên thẻ phiên đang có. */
  const capNhatHoSo = useCallback((hoSo) => {
    setUser((u) => {
      if (!u) return u
      const moi = { ...u, ...hoSo, token: u.token }
      localStorage.setItem(KEY, JSON.stringify(moi))
      return moi
    })
  }, [])

  // Làm mới hồ sơ công khai một lần khi mở app: phiên lưu từ bản cũ có thể thiếu
  // trường mới (trình độ, số giường KH…). Lỗi thì bỏ qua — vẫn dùng phiên đang có.
  const coPhien = Boolean(user?.token)
  useEffect(() => {
    if (!coPhien) return
    rpc('ho_so_toi').then((hs) => hs && capNhatHoSo(hs)).catch(() => {})
  }, [coPhien, capNhatHoSo])

  const value = useMemo(() => {
    const vaiTro = user?.vai_tro
    return {
      user,
      login,
      logout,
      capNhatHoSo,
      vaiTro,
      // Quyền dùng để ẩn/hiện UI. Backend (Worker) vẫn kiểm lại độc lập —
      // không bao giờ chỉ dựa vào frontend.
      laAdmin: vaiTro === 'admin',
      laPhongDD: vaiTro === 'phong_dd' || vaiTro === 'admin',
      laDDTruong: vaiTro === 'dd_truong',
      chiXem: vaiTro === 'lanh_dao',
      /** Đơn vị bị khoá cứng với ĐD trưởng; null = toàn viện. */
      donViKhoa: vaiTro === 'dd_truong' ? user?.don_vi_id ?? null : null,
      /** Cấp giám sát mà vai trò này tạo ra (server vẫn tự suy ra lần nữa). */
      capGiamSat: vaiTro === 'dd_truong' ? 'don_vi' : 'phong',
    }
  }, [user, login, logout, capNhatHoSo])

  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>
}

export const useAuth = () => useContext(AuthCtx)
