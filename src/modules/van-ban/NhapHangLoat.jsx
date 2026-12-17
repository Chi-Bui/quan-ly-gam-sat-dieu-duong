// src/modules/van-ban/NhapHangLoat.jsx
// Nhập văn bản HÀNG LOẠT: chọn nhiều file → đọc nội dung PDF/Word (fallback tên
// file) tự điền các trường → bảng XEM TRƯỚC cho sửa lại → LƯU hàng loạt.
// Bám sát mẫu src/modules/nhan-su/ImportExcel.jsx. Tái dùng taiTepLen + luu_van_ban,
// không đổi backend.
import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Upload, Trash2, CheckCircle2, ShieldAlert, FileText, Loader2, X, Link2 } from 'lucide-react'
import Modal from '../../components/Modal'
import { Badge } from '../../components/ui'
import NhapNgay from '../../components/NhapNgay'
import { rpc, taiTepLen, taiTuLink } from '../../lib/api'
import { useToast } from '../../components/ToastContext'
import { LOAI_VAN_BAN, LINH_VUC_VAN_BAN } from '../../lib/constants'
import { trichText, gopDuThao } from './vanBanIO'

let DEM = 0 // khoá dòng ổn định qua các lần chọn thêm file

export default function NhapHangLoat({ open, onClose, coQuan = [] }) {
  const toast = useToast()
  const qc = useQueryClient()
  const [rows, setRows] = useState([])
  const [dangDoc, setDangDoc] = useState(false)
  const [dangGui, setDangGui] = useState(false)
  const [tienDo, setTienDo] = useState(null) // { k, n }
  const [ketQua, setKetQua] = useState(null)
  const [links, setLinks] = useState('')
  const [dangLink, setDangLink] = useState(false)

  const chonFiles = async (fileList) => {
    const files = [...fileList]
    if (!files.length) return
    setKetQua(null)
    setDangDoc(true)
    try {
      for (const file of files) {
        const text = await trichText(file)
        const draft = gopDuThao(file, text, coQuan)
        DEM += 1
        setRows((s) => [...s, { ...draft, _dong: DEM }])
      }
    } finally {
      setDangDoc(false)
    }
  }

  const themTuLink = async () => {
    const ds = links.split(/[\n\s]+/).map((s) => s.trim()).filter(Boolean)
    if (!ds.length) return
    setKetQua(null)
    setDangLink(true)
    let daThem = 0
    try {
      for (const link of ds) {
        try {
          const { url, ten_file } = await taiTuLink(link)
          const blob = await (await fetch(url)).blob()
          const file = new File([blob], ten_file, { type: blob.type })
          const text = await trichText(file)
          const draft = gopDuThao(file, text, coQuan)
          DEM += 1
          setRows((s) => [...s, { ...draft, _dong: DEM, _file: null, _file_url: url }])
          daThem += 1
        } catch (e) {
          toast.loi(`Không lấy được: ${link} — ${e.message || e}`)
        }
      }
      if (daThem) setLinks('')
    } finally {
      setDangLink(false)
    }
  }

  const capNhat = (dong, patch) =>
    setRows((s) =>
      s.map((r) => {
        if (r._dong !== dong) return r
        const moi = { ...r, ...patch }
        if ('trich_yeu' in patch) moi._loi = moi.trich_yeu.trim() ? null : 'Thiếu trích yếu'
        return moi
      }),
    )

  const xoaDong = (dong) => setRows((s) => s.filter((r) => r._dong !== dong))

  const gui = async () => {
    const hopLe = rows.filter((r) => !r._loi && !r._luu)
    if (!hopLe.length) return
    setDangGui(true)
    const loi = []
    let daLuu = 0
    try {
      for (let i = 0; i < hopLe.length; i += 1) {
        const r = hopLe[i]
        setTienDo({ k: i + 1, n: hopLe.length })
        try {
          // Dòng từ link đã nằm sẵn trên R2 (_file_url); dòng chọn file thì tải lên giờ.
          const file_url = r._file_url || (await taiTepLen(r._file, 'vb-'))
          await rpc('luu_van_ban', {
            p_actor_id: null, // Worker lấy danh tính từ thẻ phiên
            p_id: null,
            p_data: {
              so_ky_hieu: r.so_ky_hieu,
              trich_yeu: r.trich_yeu,
              loai_van_ban: r.loai_van_ban,
              co_quan_ban_hanh_id: r.co_quan_ban_hanh_id || null,
              ngay_ban_hanh: r.ngay_ban_hanh,
              ngay_hieu_luc: r.ngay_hieu_luc,
              ngay_het_hieu_luc: r.ngay_het_hieu_luc,
              linh_vuc: r.linh_vuc,
              file_url,
            },
          })
          daLuu += 1
          capNhat(r._dong, { _luu: 'ok' })
        } catch (e) {
          loi.push({ ten: r._ten_file, loi: e.message || String(e) })
          capNhat(r._dong, { _luu: 'loi' })
        }
      }
      qc.invalidateQueries({ queryKey: ['van_ban'] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
      setKetQua({ daLuu, loi })
      toast.ok(daLuu ? `Đã lưu ${daLuu} văn bản` : 'Không lưu được văn bản nào')
    } finally {
      setDangGui(false)
      setTienDo(null)
    }
  }

  const dong = () => {
    setRows([])
    setKetQua(null)
    onClose()
  }

  const soLoi = rows.filter((r) => r._loi).length
  const soHopLe = rows.filter((r) => !r._loi && !r._luu).length
  const dangBan = dangDoc || dangGui || dangLink

  return (
    <Modal
      open={open}
      wide
      title="Nhập văn bản hàng loạt"
      onClose={dong}
      footer={
        <>
          <button className="btn" onClick={dong} disabled={dangGui}>
            Đóng
          </button>
          <button className="btn primary" onClick={gui} disabled={dangBan || soHopLe <= 0}>
            <Upload size={16} />{' '}
            {dangGui ? `Đang lưu ${tienDo?.k}/${tienDo?.n}…` : `Lưu ${soHopLe} văn bản`}
          </button>
        </>
      }
    >
      <div className="alert warn mb">
        <ShieldAlert size={17} />
        <span>
          Không tải lên file chứa <b>thông tin định danh người bệnh</b> (họ tên, số hồ sơ, hình ảnh
          bệnh án). Kho này chỉ dành cho văn bản pháp quy và tài liệu chuyên môn.
        </span>
      </div>

      <div className="alert info mb">
        <FileText size={16} />
        <span className="small">
          Chọn nhiều file cùng lúc (PDF, Word). Hệ thống tự đọc nội dung để điền sẵn Số hiệu, Loại,
          Cơ quan, Ngày ban hành, Trích yếu — bản scan (chỉ ảnh) sẽ lấy tạm từ tên file. Kiểm tra và
          sửa lại trong bảng dưới trước khi lưu. Mỗi file tối đa 20 MB.
        </span>
      </div>

      <div className="btn-row mb">
        <label className="btn primary" style={{ cursor: dangBan ? 'default' : 'pointer' }}>
          {dangDoc ? <Loader2 size={16} className="spin" /> : <Upload size={16} />}{' '}
          {dangDoc ? 'Đang đọc file…' : 'Chọn file'}
          <input
            type="file"
            hidden
            multiple
            disabled={dangBan}
            accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg"
            onChange={(e) => {
              const fs = e.target.files
              e.target.value = ''
              if (fs?.length) chonFiles(fs)
            }}
          />
        </label>
        {rows.length > 0 && !dangGui && !ketQua && (
          <button className="btn" onClick={() => setRows([])}>
            <X size={16} /> Bỏ hết
          </button>
        )}
      </div>

      <div className="field mb">
        <label>Hoặc thêm từ đường dẫn (mỗi dòng một link)</label>
        <textarea
          className="textarea"
          rows={2}
          placeholder="https://…/van-ban.pdf"
          value={links}
          disabled={dangBan}
          onChange={(e) => setLinks(e.target.value)}
        />
        <div className="btn-row" style={{ marginTop: 6 }}>
          <button className="btn" onClick={themTuLink} disabled={dangBan || !links.trim()}>
            {dangLink ? <Loader2 size={16} className="spin" /> : <Link2 size={16} />}{' '}
            {dangLink ? 'Đang tải về…' : 'Lấy từ link'}
          </button>
          <span className="hint">Hệ thống tải file về kho rồi tự trích thông tin như khi chọn file.</span>
        </div>
      </div>

      {ketQua && (
        <div className={`alert ${ketQua.loi.length ? 'warn' : 'ok'} mb`}>
          <CheckCircle2 size={17} />
          <span>
            Đã lưu <b>{ketQua.daLuu}</b> văn bản.
            {ketQua.loi.length > 0 && (
              <>
                {' '}
                <b>{ketQua.loi.length}</b> file lỗi:
                <ul style={{ margin: '6px 0 0 16px' }}>
                  {ketQua.loi.map((l, i) => (
                    <li key={i}>
                      {l.ten}: {l.loi}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </span>
        </div>
      )}

      {rows.length > 0 && (
        <>
          <p className="small muted">
            {rows.length} file — <Badge tone="ok">{soHopLe} sẵn sàng</Badge>{' '}
            {soLoi > 0 && <Badge tone="danger">{soLoi} thiếu trích yếu</Badge>}
          </p>
          <div className="table-wrap" style={{ maxHeight: 420, overflow: 'auto' }}>
            <table className="tbl">
              <thead>
                <tr>
                  <th style={{ minWidth: 150 }}>File</th>
                  <th style={{ minWidth: 220 }}>Trích yếu *</th>
                  <th style={{ minWidth: 130 }}>Số / ký hiệu</th>
                  <th style={{ minWidth: 120 }}>Loại</th>
                  <th style={{ minWidth: 150 }}>Cơ quan</th>
                  <th style={{ minWidth: 150 }}>Lĩnh vực</th>
                  <th style={{ minWidth: 120 }}>Ngày ban hành</th>
                  <th style={{ minWidth: 90 }}>Trạng thái</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r._dong} style={r._loi && !r._luu ? { background: 'var(--danger-soft)' } : undefined}>
                    <td>
                      <div className="small" style={{ wordBreak: 'break-word' }}>{r._ten_file}</div>
                      <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 2 }}>
                        {r._file_url && <Badge tone="info">từ link</Badge>}
                        {!r._co_noi_dung && <Badge tone="muted">từ tên file</Badge>}
                      </div>
                    </td>
                    <td>
                      <input
                        className="input"
                        value={r.trich_yeu}
                        disabled={r._luu === 'ok'}
                        onChange={(e) => capNhat(r._dong, { trich_yeu: e.target.value })}
                      />
                    </td>
                    <td>
                      <input
                        className="input"
                        value={r.so_ky_hieu}
                        disabled={r._luu === 'ok'}
                        onChange={(e) => capNhat(r._dong, { so_ky_hieu: e.target.value })}
                      />
                    </td>
                    <td>
                      <select
                        className="select"
                        value={r.loai_van_ban}
                        disabled={r._luu === 'ok'}
                        onChange={(e) => capNhat(r._dong, { loai_van_ban: e.target.value })}
                      >
                        <option value="">—</option>
                        {Object.entries(LOAI_VAN_BAN).map(([k, v]) => (
                          <option key={k} value={k}>{v}</option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <select
                        className="select"
                        value={r.co_quan_ban_hanh_id}
                        disabled={r._luu === 'ok'}
                        onChange={(e) => capNhat(r._dong, { co_quan_ban_hanh_id: e.target.value })}
                      >
                        <option value="">—</option>
                        {coQuan.map((c) => (
                          <option key={c.id} value={c.id}>{c.ten}</option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <select
                        className="select"
                        value={r.linh_vuc}
                        disabled={r._luu === 'ok'}
                        onChange={(e) => capNhat(r._dong, { linh_vuc: e.target.value })}
                      >
                        <option value="">—</option>
                        {LINH_VUC_VAN_BAN.map((l) => (
                          <option key={l} value={l}>{l}</option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <NhapNgay
                        value={r.ngay_ban_hanh}
                        disabled={r._luu === 'ok'}
                        onChange={(v) => capNhat(r._dong, { ngay_ban_hanh: v })}
                      />
                    </td>
                    <td>
                      {r._luu === 'ok' ? (
                        <Badge tone="ok">Đã lưu</Badge>
                      ) : r._luu === 'loi' ? (
                        <Badge tone="danger">Lỗi</Badge>
                      ) : r._loi ? (
                        <Badge tone="danger">{r._loi}</Badge>
                      ) : (
                        <Badge tone="ok">Sẵn sàng</Badge>
                      )}
                    </td>
                    <td className="actions">
                      {r._luu !== 'ok' && (
                        <button
                          className="btn sm ghost icon"
                          disabled={dangGui}
                          onClick={() => xoaDong(r._dong)}
                          title="Bỏ file này"
                        >
                          <Trash2 size={15} style={{ color: 'var(--danger)' }} />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </Modal>
  )
}
