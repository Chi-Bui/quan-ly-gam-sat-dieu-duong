// src/modules/cau-hinh/TabCauHinhBaoCao.jsx
// Cấu hình báo cáo: đơn vị nào phải nộp loại báo cáo nào.
//
// Bảng này KHÔNG chỉ để xem — server đọc đúng các cờ ở đây:
//   bc_ngay      quyết định danh sách trong Báo cáo → Báo cáo ngày
//   bc_thang     quyết định danh sách trong Báo cáo → Báo cáo tháng
//   bc_dtlt/nckh chặn ghi nhầm cho khoa không thuộc diện
//   bc_tong_hop  quyết định đơn vị nào được gộp vào Báo cáo tổng hợp
import { useMemo, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Save, RotateCcw, ListChecks } from 'lucide-react'
import { rpc } from '../../lib/api'
import { useDonVi } from '../../lib/hooks'
import { Card, Badge, Loading, ErrorBox, Empty } from '../../components/ui'
import { useToast } from '../../components/ToastContext'
import { KHOI_DON_VI } from '../../lib/constants'
import { boDau } from '../../lib/format'

/** Các cột cấu hình — thứ tự này cũng là thứ tự cột trên bảng. */
const COT = [
  { key: 'bc_ngay', nhan: 'Báo cáo ngày' },
  { key: 'bc_thang', nhan: 'Báo cáo tháng' },
  { key: 'bc_dtlt', nhan: 'Đào tạo liên tục' },
  { key: 'bc_nckh', nhan: 'Nghiên cứu khoa học' },
  { key: 'bc_sang_kien', nhan: 'Sáng kiến, cải tiến' },
  { key: 'bc_khoa_hoc', nhan: 'Báo cáo khoa học' },
  { key: 'bc_bai_bao', nhan: 'Bài báo' },
  { key: 'bc_tong_hop', nhan: 'Báo cáo tổng hợp' },
]

const KHOI = [{ id: '', nhan: 'Tất cả' }, ...Object.entries(KHOI_DON_VI).map(([id, nhan]) => ({ id, nhan }))]

export default function TabCauHinhBaoCao() {
  const qc = useQueryClient()
  const toast = useToast()
  const { data: donVi = [], isPending: isLoading, error } = useDonVi(true)

  const [khoi, setKhoi] = useState('')
  const [tuKhoa, setTuKhoa] = useState('')
  /** Chỉ giữ đơn vị ĐÃ SỬA: { [don_vi_id]: {bc_ngay, bc_thang, …} } */
  const [sua, setSua] = useState({})

  const hien = useMemo(() => {
    const tk = boDau(tuKhoa.trim())
    return donVi.filter(
      (d) =>
        (!khoi || d.khoi === khoi) &&
        (!tk || boDau(d.ten).includes(tk) || boDau(d.ma).includes(tk)),
    )
  }, [donVi, khoi, tuKhoa])

  /** Giá trị đang hiển thị của một ô = bản đã sửa (nếu có), không thì bản gốc. */
  const giaTri = (d, key) => (sua[d.id] ? sua[d.id][key] : d[key])

  const doiO = (d, key) => {
    const banGoc = Object.fromEntries(COT.map((c) => [c.key, Boolean(d[c.key])]))
    const moi = { ...banGoc, ...(sua[d.id] || {}), [key]: !giaTri(d, key) }

    // Sửa rồi lại bỏ về đúng như cũ thì coi như chưa sửa
    const y = COT.every((c) => moi[c.key] === banGoc[c.key])
    setSua((s) => {
      const kq = { ...s }
      if (y) delete kq[d.id]
      else kq[d.id] = moi
      return kq
    })
  }

  /** Bật/tắt cả cột cho đúng những đơn vị đang hiện trên màn hình. */
  const doiCaCot = (key) => {
    const batHet = hien.every((d) => giaTri(d, key))
    setSua((s) => {
      const kq = { ...s }
      for (const d of hien) {
        const banGoc = Object.fromEntries(COT.map((c) => [c.key, Boolean(d[c.key])]))
        const moi = { ...banGoc, ...(kq[d.id] || {}), [key]: !batHet }
        if (COT.every((c) => moi[c.key] === banGoc[c.key])) delete kq[d.id]
        else kq[d.id] = moi
      }
      return kq
    })
  }

  const soSua = Object.keys(sua).length

  const luuMut = useMutation({
    mutationFn: () =>
      rpc('luu_cau_hinh_bao_cao', {
        p_rows: Object.entries(sua).map(([id, v]) => ({ don_vi_id: Number(id), ...v })),
      }),
    onSuccess: (so) => {
      qc.invalidateQueries({ queryKey: ['don_vi'] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
      toast.ok(`Đã lưu cấu hình cho ${so} đơn vị`)
      setSua({})
    },
    onError: (e) => toast.loi(e),
  })

  if (isLoading) return <Loading />

  return (
    <>
      <ErrorBox error={error} />

      <div className="toolbar">
        <div className="btn-row">
          {KHOI.map((k) => (
            <button
              key={k.id}
              className={`btn sm${khoi === k.id ? ' primary' : ''}`}
              onClick={() => setKhoi(k.id)}
            >
              {k.nhan}
            </button>
          ))}
        </div>
        <span className="spacer" />
        <div className="field grow">
          <input
            className="input"
            placeholder="Tìm theo tên hoặc mã đơn vị…"
            value={tuKhoa}
            onChange={(e) => setTuKhoa(e.target.value)}
          />
        </div>
      </div>

      <Card
        tight
        title={`Cấu hình báo cáo — ${hien.length}/${donVi.length} đơn vị`}
        icon={ListChecks}
        actions={
          <div className="btn-row">
            <button className="btn sm" disabled={!soSua} onClick={() => setSua({})}>
              <RotateCcw size={15} /> Hoàn tác
            </button>
            <button
              className="btn primary sm"
              disabled={!soSua || luuMut.isPending}
              onClick={() => luuMut.mutate()}
            >
              <Save size={15} />
              {luuMut.isPending ? 'Đang lưu…' : soSua ? `Lưu ${soSua} thay đổi` : 'Lưu'}
            </button>
          </div>
        }
      >
        {!hien.length ? (
          <Empty text="Không có đơn vị nào khớp bộ lọc" />
        ) : (
          <div className="table-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th className="num" style={{ width: 52 }}>TT</th>
                  <th>Tên đơn vị</th>
                  <th style={{ width: 110 }}>Khối</th>
                  {COT.map((c) => (
                    <th key={c.key} style={{ textAlign: 'center', width: 120 }}>
                      <div>{c.nhan}</div>
                      <label className="small muted" style={{ fontWeight: 500, cursor: 'pointer' }}>
                        <input
                          type="checkbox"
                          checked={hien.every((d) => giaTri(d, c.key))}
                          onChange={() => doiCaCot(c.key)}
                          title={`Bật/tắt "${c.nhan}" cho ${hien.length} đơn vị đang hiện`}
                        />{' '}
                        tất cả
                      </label>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {hien.map((d, i) => (
                  <tr key={d.id} style={sua[d.id] ? { background: 'var(--surface-2)' } : undefined}>
                    <td className="num">{i + 1}</td>
                    <td>
                      <b>{d.ten}</b>
                      <div className="small muted">{d.ma}</div>
                    </td>
                    <td className="small">{KHOI_DON_VI[d.khoi] || '—'}</td>
                    {COT.map((c) => (
                      <td key={c.key} style={{ textAlign: 'center' }}>
                        <input
                          type="checkbox"
                          checked={Boolean(giaTri(d, c.key))}
                          onChange={() => doiO(d, c.key)}
                          aria-label={`${c.nhan} — ${d.ten}`}
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <div className="alert info mt">
        <span className="small">
          Bỏ tick nghĩa là đơn vị <b>không thuộc diện</b> nộp loại báo cáo đó: đơn vị sẽ biến khỏi
          danh sách theo dõi, không bị tính vào tỉ lệ “đã nộp”, và server chặn luôn thao tác ghi.
          Riêng <b>Báo cáo ngày</b> hiện mới dùng được biểu mẫu khối lâm sàng (khoa khối Nội và
          khối Ngoại) — bật cho khối khác thì chưa có biểu mẫu để nhập.
          {' '}Danh sách chỉ gồm đơn vị <Badge tone="ok">Đang dùng</Badge>.
        </span>
      </div>
    </>
  )
}
