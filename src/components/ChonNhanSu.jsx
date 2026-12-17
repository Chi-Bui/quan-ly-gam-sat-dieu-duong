// src/components/ChonNhanSu.jsx — chọn người từ danh sách nhân sự ĐANG LÀM của
// một đơn vị (Chủ nhiệm đề tài, Tác giả, Báo cáo viên…). Lưu HỌ TÊN dạng chữ
// (không lưu id) để giữ nguyên dữ liệu cũ và ghi được cả người ngoài đơn vị:
//   - một người:  value = 'Nguyễn Văn A'
//   - nhiều người (nhieu): value = 'Nguyễn Văn A, Trần Thị B'
// Người ngoài danh sách (đơn vị khác, cộng tác viên…) gõ tay ở ô "Tên khác".
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { X, Plus } from 'lucide-react'
import { rpc } from '../lib/api'
import { useAuth } from '../auth/AuthContext'
import ChonTimKiem from './ChonTimKiem'

const tach = (s) =>
  String(s || '')
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean)

export default function ChonNhanSu({ donViId, value = '', onChange, nhieu = false }) {
  const { user } = useAuth()
  const [goTay, setGoTay] = useState('')

  const { data: ds = [], isPending } = useQuery({
    queryKey: ['nhan_su_chon', user.id, donViId],
    enabled: Boolean(donViId),
    staleTime: 5 * 60_000,
    queryFn: () => rpc('ds_nhan_su_chon', { p_actor_id: user.id, p_don_vi_id: Number(donViId) }),
  })

  const tuyChon = ds.map((n) => ({
    value: n.ho_ten,
    label: n.chuc_danh ? `${n.ho_ten} — ${n.chuc_danh}` : n.ho_ten,
  }))
  const goiY = !donViId ? 'Chọn đơn vị trước' : isPending ? 'Đang tải…' : '— Chọn nhân sự —'

  const themTay = (luu) => {
    const ten = goTay.trim()
    if (!ten) return
    luu(ten)
    setGoTay('')
  }
  const oGoTay = (luu, nhan) => (
    <div className="chon-ns-tay">
      <input
        className="input"
        placeholder={nhan}
        value={goTay}
        onChange={(e) => setGoTay(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault()
            themTay(luu)
          }
        }}
      />
      <button type="button" className="btn sm" disabled={!goTay.trim()} onClick={() => themTay(luu)}>
        <Plus size={14} /> Thêm
      </button>
    </div>
  )

  if (!nhieu) {
    // Tên cũ / gõ tay không có trong danh sách vẫn phải hiện là đang chọn
    const coSan = !value || tuyChon.some((o) => o.value === value)
    return (
      <div className="chon-ns">
        <ChonTimKiem
          value={value}
          onChange={onChange}
          disabled={!donViId}
          placeholder={goiY}
          options={[
            { value: '', label: '— Chưa chọn —' },
            ...(coSan ? [] : [{ value, label: `${value} (ngoài danh sách)` }]),
            ...tuyChon,
          ]}
        />
        {oGoTay(onChange, 'Hoặc gõ tên người ngoài đơn vị')}
      </div>
    )
  }

  const daChon = tach(value)
  const ghi = (ds1) => onChange(ds1.join(', '))
  const them = (ten) => ten && !daChon.includes(ten) && ghi([...daChon, ten])

  return (
    <div className="chon-ns">
      {daChon.length > 0 && (
        <div className="chon-ns-the">
          {daChon.map((ten) => (
            <span key={ten} className="badge info">
              {ten}
              <button
                type="button"
                className="chon-ns-xoa"
                aria-label={`Bỏ ${ten}`}
                onClick={() => ghi(daChon.filter((x) => x !== ten))}
              >
                <X size={12} />
              </button>
            </span>
          ))}
        </div>
      )}
      <ChonTimKiem
        value=""
        onChange={them}
        disabled={!donViId}
        placeholder={donViId && !isPending ? '— Thêm nhân sự —' : goiY}
        options={[
          { value: '', label: '— Thêm nhân sự —' },
          ...tuyChon.filter((o) => !daChon.includes(o.value)),
        ]}
      />
      {oGoTay(them, 'Thêm tên người ngoài đơn vị')}
    </div>
  )
}
