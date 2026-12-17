// src/modules/nhan-su/Avatar.jsx — ảnh đại diện nhân sự, chưa có ảnh thì hiện biểu tượng.
// Tách riêng để bảng danh sách và hộp hồ sơ dùng chung mà không import vòng.
import { User } from 'lucide-react'

export default function Avatar({ url, ten, co = 34 }) {
  if (!url) {
    return (
      <span className="avatar trong" style={{ width: co, height: co }} title={ten}>
        <User size={Math.round(co * 0.52)} />
      </span>
    )
  }
  return <img className="avatar" src={url} width={co} height={co} alt={ten || 'Ảnh đại diện'} loading="lazy" />
}
