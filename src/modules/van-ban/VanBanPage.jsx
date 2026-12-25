// src/modules/van-ban/VanBanPage.jsx
// Module 3 — Kho văn bản pháp quy/chuyên môn điều dưỡng.
// Đọc: mọi vai trò. Ghi: phong_dd / admin (RPC kiểm lại quyền).
import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  Plus, Pencil, Trash2, Search, Paperclip, ExternalLink, AlertTriangle, ShieldAlert, Eye, FilePlus2,
} from 'lucide-react'
import { rpc, taiTepLen } from '../../lib/api'
import { useAuth } from '../../auth/AuthContext'
import { useCoQuan } from '../../lib/hooks'
import { Card, Field, Badge, Loading, ErrorBox } from '../../components/ui'
import DataTable from '../../components/DataTable'
import ChonTimKiem from '../../components/ChonTimKiem'
import NhapNgay from '../../components/NhapNgay'
import Modal, { XacNhan } from '../../components/Modal'
import XemTaiLieu, { duoiFile } from './XemTaiLieu'
import NhapHangLoat from './NhapHangLoat'
import { trichText, gopDuThao } from './vanBanIO'
import { useToast } from '../../components/ToastContext'
import { ngay } from '../../lib/format'
import { LOAI_VAN_BAN, LINH_VUC_VAN_BAN } from '../../lib/constants'

const RONG = {
  so_ky_hieu: '',
  trich_yeu: '',
  loai_van_ban: '',
  co_quan_ban_hanh_id: '',
  ngay_ban_hanh: '',
  ngay_hieu_luc: '',
  ngay_het_hieu_luc: '',
  linh_vuc: '',
  file_url: '',
  url_lien_ket: '',
}

export default function VanBanPage() {
  const { user, laPhongDD } = useAuth()
  const qc = useQueryClient()
  const toast = useToast()
  const { data: coQuan = [] } = useCoQuan()

  const [tuKhoa, setTuKhoa] = useState('')
  const [locLoai, setLocLoai] = useState('')
  const [locCoQuan, setLocCoQuan] = useState('')
  const [locLinhVuc, setLocLinhVuc] = useState('')
  const [form, setForm] = useState(null)
  const [xoa, setXoa] = useState(null)
  const [xem, setXem] = useState(null) // văn bản đang mở trong trình xem
  const [nhapHangLoat, setNhapHangLoat] = useState(false)

  const { data: rows = [], isPending: isLoading, error } = useQuery({
    queryKey: ['van_ban', user.id, locLoai, locCoQuan, locLinhVuc],
    queryFn: () =>
      rpc('ds_van_ban', {
        p_actor_id: user.id,
        p_tu_khoa: null,
        p_loai: locLoai || null,
        p_co_quan_id: locCoQuan ? Number(locCoQuan) : null,
        p_linh_vuc: locLinhVuc || null,
      }),
  })

  const luuMut = useMutation({
    mutationFn: ({ id, data }) => rpc('luu_van_ban', { p_actor_id: user.id, p_id: id, p_data: data }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['van_ban'] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
      toast.ok('Đã lưu văn bản')
      setForm(null)
    },
    onError: (e) => toast.loi(e),
  })

  const xoaMut = useMutation({
    mutationFn: (id) => rpc('xoa_van_ban', { p_actor_id: user.id, p_id: id }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['van_ban'] })
      toast.ok('Đã xoá văn bản')
      setXoa(null)
    },
    onError: (e) => toast.loi(e),
  })

  // Trạng thái hiệu lực hiện kèm dòng phụ dưới tên văn bản, không chiếm thêm cột.
  const hieuLuc = (r) => {
    if (!r.ngay_het_hieu_luc) return <Badge tone="ok">Còn hiệu lực</Badge>
    const conLai = Math.round((new Date(r.ngay_het_hieu_luc) - new Date()) / 86400000)
    if (conLai < 0) return <Badge tone="danger">Hết hiệu lực</Badge>
    if (conLai <= 60) return <Badge tone="warn">Còn {conLai} ngày</Badge>
    return <Badge tone="ok">Đến {ngay(r.ngay_het_hieu_luc)}</Badge>
  }

  const cols = [
    {
      key: 'trich_yeu',
      nhan: 'Tên văn bản',
      render: (r) => (
        <>
          <b>{r.trich_yeu}</b>
          <div className="small muted" style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 3 }}>
            {r.ten_co_quan || 'Chưa ghi cơ quan ban hành'}
            {r.linh_vuc ? ` · ${r.linh_vuc}` : ''}
            {hieuLuc(r)}
          </div>
        </>
      ),
    },
    {
      key: 'so_ky_hieu',
      nhan: 'Số hiệu',
      width: 150,
      render: (r) => <span className="nowrap">{r.so_ky_hieu || '—'}</span>,
    },
    {
      key: 'ngay_ban_hanh',
      nhan: 'Ngày ban hành',
      width: 130,
      render: (r) => <span className="nowrap">{ngay(r.ngay_ban_hanh)}</span>,
    },
    {
      key: 'loai_van_ban',
      nhan: 'Loại văn bản',
      render: (r) => LOAI_VAN_BAN[r.loai_van_ban] || r.loai_van_ban || '—',
    },
    
{
  key: 'file_url',
  nhan: 'Tài liệu / Đường link',
  sortable: false,
  width: 190,
  render: (r) => (
    <div className="flex gap-2" style={{ flexWrap: 'wrap' }}>
      {r.file_url && (
        <button
          className="btn sm"
          onClick={() => setXem(r)}
          title="Xem tài liệu trong ứng dụng"
        >
          <Eye size={15} />
          Xem ({duoiFile(r.file_url).toUpperCase()})
        </button>
      )}

      {r.url_lien_ket && (
        <a
          href={r.url_lien_ket}
          target="_blank"
          rel="noopener noreferrer"
          className="btn sm"
          title="Mở đường link tài liệu"
        >
          <ExternalLink size={15} />
          Mở link
        </a>
      )}

      {!r.file_url && !r.url_lien_ket && (
        <span className="muted">Chưa có tài liệu</span>
      )}
    </div>
  ),
},

    ...(laPhongDD
      ? [
          {
            key: '_actions',
            nhan: '',
            sortable: false,
            timKiem: false,
            render: (r) => (
              <div className="btn-row" style={{ justifyContent: 'flex-end' }}>
                <button className="btn sm ghost icon" onClick={() => setForm({ ...RONG, ...r })} title="Sửa">
                  <Pencil size={15} />
                </button>
                <button className="btn sm ghost icon" onClick={() => setXoa(r)} title="Xoá">
                  <Trash2 size={15} style={{ color: 'var(--danger)' }} />
                </button>
              </div>
            ),
          },
        ]
      : []),
  ]

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Kho văn bản</h1>
          <p>Văn bản pháp quy và chuyên môn điều dưỡng · {rows.length} văn bản</p>
        </div>
        <span className="spacer" />
        {laPhongDD && (
          <div className="btn-row">
            <button className="btn" onClick={() => setNhapHangLoat(true)}>
              <FilePlus2 size={16} /> Nhập hàng loạt
            </button>
            <button className="btn primary" onClick={() => setForm({ ...RONG })}>
              <Plus size={16} /> Thêm văn bản
            </button>
          </div>
        )}
      </div>

      <div className="toolbar vb-loc">
        <Field label="Tìm kiếm">
          <div style={{ position: 'relative' }}>
            <Search size={15} style={{ position: 'absolute', left: 10, top: 10, color: 'var(--text-3)' }} />
            <input
              className="input"
              style={{ paddingLeft: 31 }}
              placeholder="Trích yếu, số ký hiệu…"
              value={tuKhoa}
              onChange={(e) => setTuKhoa(e.target.value)}
            />
          </div>
        </Field>
        <Field label="Loại văn bản">
          <ChonTimKiem
            value={locLoai}
            onChange={setLocLoai}
            placeholder="Tất cả"
            options={[
              { value: '', label: 'Tất cả' },
              ...Object.entries(LOAI_VAN_BAN).map(([k, v]) => ({ value: k, label: v })),
            ]}
          />
        </Field>
        <Field label="Cơ quan ban hành">
          <ChonTimKiem
            value={locCoQuan}
            onChange={setLocCoQuan}
            placeholder="Tất cả"
            options={[{ value: '', label: 'Tất cả' }, ...coQuan.map((c) => ({ value: c.id, label: c.ten }))]}
          />
        </Field>
        <Field label="Lĩnh vực">
          <ChonTimKiem
            value={locLinhVuc}
            onChange={setLocLinhVuc}
            placeholder="Tất cả"
            options={[{ value: '', label: 'Tất cả' }, ...LINH_VUC_VAN_BAN.map((l) => ({ value: l, label: l }))]}
          />
        </Field>
      </div>

      <ErrorBox error={error} />
      <Card tight>
        {isLoading ? (
          <Loading />
        ) : (
          <DataTable cols={cols} rows={rows} tuKhoa={tuKhoa} emptyText="Chưa có văn bản nào" />
        )}
      </Card>

      {form && (
        <FormVanBan
          key={form.id ?? 'moi'}
          form={form}
          coQuan={coQuan}
          onClose={() => setForm(null)}
          onSave={(data) => luuMut.mutate({ id: data.id || null, data })}
          dangLuu={luuMut.isPending}
        />
      )}

      <XemTaiLieu vanBan={xem} onClose={() => setXem(null)} />

      {nhapHangLoat && (
        <NhapHangLoat open coQuan={coQuan} onClose={() => setNhapHangLoat(false)} />
      )}

      <XacNhan
        open={Boolean(xoa)}
        danger
        title="Xoá văn bản"
        message={`Xoá văn bản "${xoa?.trich_yeu}"? File đính kèm trên Storage không bị xoá theo.`}
        okText="Xoá"
        onOk={() => xoaMut.mutate(xoa.id)}
        onCancel={() => setXoa(null)}
      />
    </>
  )
}

function FormVanBan({ form, coQuan, onClose, onSave, dangLuu }) {
  const toast = useToast()
  const [f, setF] = useState(form)
  const [dangUp, setDangUp] = useState(false)

  const chonFile = async (file) => {
    setDangUp(true)
    try {
      // Song song: tải lên R2 và đọc nội dung để tự điền form.
      const [url, text] = await Promise.all([taiTepLen(file, 'vb-'), trichText(file)])
      const doan = gopDuThao(file, text, coQuan)
      setF((s) => ({
        ...s,
        file_url: url,
        _ten_file: file.name,
        // Chỉ điền vào ô còn trống — không đè giá trị người dùng đã nhập.
        trich_yeu: s.trich_yeu || doan.trich_yeu,
        so_ky_hieu: s.so_ky_hieu || doan.so_ky_hieu,
        loai_van_ban: s.loai_van_ban || doan.loai_van_ban,
        co_quan_ban_hanh_id: s.co_quan_ban_hanh_id || doan.co_quan_ban_hanh_id,
        ngay_ban_hanh: s.ngay_ban_hanh || doan.ngay_ban_hanh,
      }))
      toast.ok('Đã tải file lên và tự điền thông tin')
    } catch (e) {
      toast.loi(e)
    } finally {
      setDangUp(false)
    }
  }

  return (
    <Modal
      open
      wide
      title={form.id ? 'Sửa văn bản' : 'Thêm văn bản'}
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose}>
            Huỷ
          </button>
          <button className="btn primary" disabled={dangLuu || dangUp || !f.trich_yeu} onClick={() => onSave(f)}>
            {dangLuu ? 'Đang lưu…' : 'Lưu'}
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

      <div className="form-grid">
        <Field label="Trích yếu" required full>
          <input className="input" value={f.trich_yeu} onChange={(e) => setF({ ...f, trich_yeu: e.target.value })} />
        </Field>
        <Field label="Số / ký hiệu">
          <input className="input" value={f.so_ky_hieu || ''} onChange={(e) => setF({ ...f, so_ky_hieu: e.target.value })} />
        </Field>
        <Field label="Loại văn bản">
          <select className="select" value={f.loai_van_ban || ''} onChange={(e) => setF({ ...f, loai_van_ban: e.target.value })}>
            <option value="">—</option>
            {Object.entries(LOAI_VAN_BAN).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Cơ quan ban hành">
          <select
            className="select"
            value={f.co_quan_ban_hanh_id || ''}
            onChange={(e) => setF({ ...f, co_quan_ban_hanh_id: e.target.value })}
          >
            <option value="">—</option>
            {coQuan.map((c) => (
              <option key={c.id} value={c.id}>
                {c.ten}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Lĩnh vực">
          <select className="select" value={f.linh_vuc || ''} onChange={(e) => setF({ ...f, linh_vuc: e.target.value })}>
            <option value="">—</option>
            {LINH_VUC_VAN_BAN.map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Ngày ban hành">
          <NhapNgay value={f.ngay_ban_hanh || ''} onChange={(v) => setF({ ...f, ngay_ban_hanh: v })} />
        </Field>
        <Field label="Ngày hiệu lực">
          <NhapNgay value={f.ngay_hieu_luc || ''} onChange={(v) => setF({ ...f, ngay_hieu_luc: v })} />
        </Field>
        <Field label="Ngày hết hiệu lực" hint="Để trống nếu chưa xác định">
          <NhapNgay
            value={f.ngay_het_hieu_luc || ''}
            onChange={(v) => setF({ ...f, ngay_het_hieu_luc: v })}
          />
        </Field>
<Field
  label="Đường dẫn liên kết tài liệu (URL)"
  full
  hint="Dán liên kết văn bản từ website, ví dụ Cổng thông tin Bộ Y tế."
>
  <input
    className="input"
    type="url"
    placeholder="https://..."
    value={f.url_lien_ket || ''}
    onChange={(e) => setF({ ...f, url_lien_ket: e.target.value })}
  />

  {f.url_lien_ket && (
    <a
      href={f.url_lien_ket}
      target="_blank"
      rel="noopener noreferrer"
      className="small"
    >
      Mở thử đường dẫn <ExternalLink size={12} />
    </a>
  )}
</Field>
        <Field label="File đính kèm" full hint="Lưu vào kho R2 của Cloudflare, tối đa 20 MB">
          <div className="btn-row" style={{ alignItems: 'center' }}>
            <label className="btn" style={{ cursor: 'pointer' }}>
              <Paperclip size={16} /> {dangUp ? 'Đang tải…' : 'Chọn file'}
              <input
                type="file"
                hidden
                accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg"
                onChange={(e) => e.target.files[0] && chonFile(e.target.files[0])}
              />
            </label>
            {f.file_url ? (
              <a href={f.file_url} target="_blank" rel="noreferrer" className="small">
                {f._ten_file || 'Xem file đã tải'} <ExternalLink size={12} style={{ verticalAlign: -1 }} />
              </a>
            ) : (
              <span className="small muted">Chưa có file</span>
            )}
          </div>
        </Field>
      </div>

      <div className="alert info mt">
        <AlertTriangle size={16} />
        <span className="small">
          Chỉ nhận PDF, Word, Excel và ảnh JPG/PNG/WebP, mỗi file tối đa 20 MB. Tải lỗi thì kiểm
          tra kho R2 đã gắn vào dự án với tên biến <code>TEP</code> chưa (xem HUONG-DAN-TRIEN-KHAI.md).
        </span>
      </div>
    </Modal>
  )
}
