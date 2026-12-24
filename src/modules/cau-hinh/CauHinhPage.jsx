// src/modules/cau-hinh/CauHinhPage.jsx
// Module 6 — Cấu hình. Danh mục là xương sống của toàn hệ thống nên làm trước:
// danh mục → dữ liệu → nghiệp vụ → tổng hợp → dashboard.
import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  Plus, Pencil, Trash2, Save, FileSpreadsheet, FileJson, Upload, AlertTriangle,
  DownloadCloud, CheckCircle2, ImageUp, RotateCcw,
} from 'lucide-react'
import { rpc, taiTepLen } from '../../lib/api'
import { LOGO } from '../../lib/constants'
import { AN_BAO_CAO_NGAY_THANG } from '../../lib/tinhNang'
import { useAuth } from '../../auth/AuthContext'
import { useDonVi, useCoQuan, useChiSo, useCaiDat } from '../../lib/hooks'
import { Card, Field, Badge, Loading, ErrorBox } from '../../components/ui'
import DataTable from '../../components/DataTable'
import Modal, { XacNhan } from '../../components/Modal'
import { useToast } from '../../components/ToastContext'
import { KHOI_DON_VI, CAP_CO_QUAN, KIEU_DU_LIEU_CHI_SO, THU_TRONG_TUAN } from '../../lib/constants'
import { ngay as dinhDangNgay, so, DANH_SACH_NAM } from '../../lib/format'
import { ngayLeVN } from '../../../chung/ngay-le-vn'
import NhapDonVi from './DonViExcel'
import { xuatDonViExcel, xuatDonViJson } from './donViIO'
import TabNguoiDung from './TabNguoiDung'
import TabQuyTrinh from './TabQuyTrinh'
import TabCauHinhBaoCao from './TabCauHinhBaoCao'

// Cấu hình là việc toàn viện: chỉ quản trị hệ thống và Phòng Điều dưỡng vào được.
export const TABS_CAU_HINH = [
  { id: 'don_vi', nhan: 'Đơn vị / khoa' },
  { id: 'co_quan', nhan: 'Cơ quan ban hành' },
  { id: 'quy_trinh', nhan: 'Quy trình & bảng kiểm' },
  { id: 'chi_so', nhan: 'Chỉ số báo cáo', baoCao: true },
  { id: 'bao_cao', nhan: 'Cấu hình báo cáo', baoCao: true },
  { id: 'nguoi_dung', nhan: 'Người dùng & phân quyền' },
  { id: 'he_thong', nhan: 'Tham số hệ thống' },
].filter((t) => !(AN_BAO_CAO_NGAY_THANG && t.baoCao)) // ẩn khi tắt báo cáo ngày/tháng (src/lib/tinhNang.js)

const TABS = TABS_CAU_HINH

export default function CauHinhPage() {
  // Tab lưu trên URL (?tab=) để trang chủ mobile mở thẳng đúng mục.
  const [sp, setSp] = useSearchParams()
  const tab = TABS.some((t) => t.id === sp.get('tab')) ? sp.get('tab') : 'don_vi'
  const setTab = (id) => setSp({ tab: id }, { replace: true })

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Cấu hình hệ thống</h1>
          <p>Danh mục dùng chung cho mọi module — sửa ở đây là các biểu mẫu tự đổi theo</p>
        </div>
      </div>

      <div className="tabs">
        {TABS.map((t) => (
          <button key={t.id} className={`tab${tab === t.id ? ' active' : ''}`} onClick={() => setTab(t.id)}>
            {t.nhan}
          </button>
        ))}
      </div>

      {tab === 'don_vi' && <TabDonVi />}
      {tab === 'co_quan' && <TabCoQuan />}
      {tab === 'quy_trinh' && <TabQuyTrinh />}
      {tab === 'chi_so' && !AN_BAO_CAO_NGAY_THANG && <TabChiSo />}
      {tab === 'bao_cao' && !AN_BAO_CAO_NGAY_THANG && <TabCauHinhBaoCao />}
      {tab === 'nguoi_dung' && <TabNguoiDung />}
      {tab === 'he_thong' && <TabHeThong />}
    </>
  )
}

/* ─────────────────────────── Đơn vị / khoa ─────────────────────────── */

const RONG_DV = {
  ma: '',
  ten: '',
  khoi: '',
  giuong_ke_hoach: 0,
  so_ky_thuat_vien: 0,
  so_dieu_duong: 0,
  ghi_chu: '',
  active: true,
}

function TabDonVi() {
  const { user, laAdmin } = useAuth()
  const qc = useQueryClient()
  const toast = useToast()
  const { data: rows = [], isPending: isLoading, error } = useDonVi(false)
  const [form, setForm] = useState(null)
  const [xoa, setXoa] = useState(null)
  const [tuKhoa, setTuKhoa] = useState('')
  const [moNhap, setMoNhap] = useState(false)

  const xuat = async (kieu) => {
    if (!rows.length) return toast.loi('Danh mục đang trống, chưa có gì để xuất')
    try {
      if (kieu === 'json') xuatDonViJson(rows)
      else await xuatDonViExcel(rows)
      toast.ok(`Đã xuất ${rows.length} đơn vị`)
    } catch (e) {
      toast.loi(e)
    }
  }

  const luuMut = useMutation({
    mutationFn: (f) =>
      rpc('luu_don_vi', {
        p_actor_id: user.id,
        p_id: f.id || null,
        p_ma: f.ma,
        p_ten: f.ten,
        p_khoi: f.khoi || null,
        p_giuong_ke_hoach: Number(f.giuong_ke_hoach) || 0,
        p_so_ky_thuat_vien: Number(f.so_ky_thuat_vien) || 0,
        p_so_dieu_duong: Number(f.so_dieu_duong) || 0,
        p_ghi_chu: f.ghi_chu || null,
        p_active: f.active,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['don_vi'] })
      toast.ok('Đã lưu đơn vị')
      setForm(null)
    },
    onError: (e) => toast.loi(e),
  })

  const xoaMut = useMutation({
    mutationFn: (id) => rpc('xoa_don_vi', { p_actor_id: user.id, p_id: id }),
    onSuccess: (kq) => {
      qc.invalidateQueries({ queryKey: ['don_vi'] })
      toast.ok(kq === 'da_an' ? 'Đơn vị còn dữ liệu liên quan — chỉ ẩn đi' : 'Đã xoá đơn vị')
      setXoa(null)
    },
    onError: (e) => toast.loi(e),
  })

  const cols = [
    { key: 'ma', nhan: 'Mã', width: 90, render: (r) => <code>{r.ma}</code> },
    { key: 'ten', nhan: 'Tên đơn vị', render: (r) => <b>{r.ten}</b> },
    { key: 'khoi', nhan: 'Khối', render: (r) => KHOI_DON_VI[r.khoi] || r.khoi || '—' },
    {
      key: 'giuong_ke_hoach',
      nhan: 'Giường KH',
      num: true,
      width: 90,
      render: (r) => (Number(r.giuong_ke_hoach) > 0 ? so(r.giuong_ke_hoach) : '—'),
    },
    {
      key: 'so_ky_thuat_vien',
      nhan: 'Kỹ thuật viên',
      num: true,
      width: 80,
      render: (r) => (Number(r.so_ky_thuat_vien) > 0 ? so(r.so_ky_thuat_vien) : '—'),
    },
    {
  key: 'so_dieu_duong',
  nhan: 'Điều dưỡng',
  num: true,
  width: 100,
  render: (r) => (Number(r.so_dieu_duong) > 0 ? so(r.so_dieu_duong) : '—'),
},
    { key: 'ghi_chu', nhan: 'Ghi chú', anDesktop: true },
    {
      key: 'active',
      nhan: 'Trạng thái',
      render: (r) => <Badge tone={r.active ? 'ok' : 'muted'}>{r.active ? 'Đang dùng' : 'Đã ẩn'}</Badge>,
    },
    {
      key: '_actions',
      nhan: '',
      sortable: false,
      timKiem: false,
      render: (r) => (
        <div className="btn-row" style={{ justifyContent: 'flex-end' }}>
          <button className="btn sm ghost icon" onClick={() => setForm({ ...RONG_DV, ...r })}>
            <Pencil size={15} />
          </button>
          <button className="btn sm ghost icon" onClick={() => setXoa(r)}>
            <Trash2 size={15} style={{ color: 'var(--danger)' }} />
          </button>
        </div>
      ),
    },
  ]

  return (
    <>
      <div className="toolbar">
        <Field label="Tìm kiếm">
          <input className="input" style={{ minWidth: 230 }} value={tuKhoa} onChange={(e) => setTuKhoa(e.target.value)} />
        </Field>
        <span className="spacer" style={{ flex: 1 }} />
        {laAdmin && (
          <>
            <button className="btn" onClick={() => xuat('excel')} title="Xuất toàn bộ danh mục ra Excel">
              <FileSpreadsheet size={16} /> Xuất Excel
            </button>
            <button className="btn" onClick={() => xuat('json')} title="Xuất JSON để sao lưu">
              <FileJson size={16} /> Xuất JSON
            </button>
            <button className="btn" onClick={() => setMoNhap(true)}>
              <Upload size={16} /> Nhập file
            </button>
          </>
        )}
        <button className="btn primary" onClick={() => setForm({ ...RONG_DV })}>
          <Plus size={16} /> Thêm đơn vị
        </button>
      </div>

      <ErrorBox error={error} />
      <Card tight>{isLoading ? <Loading /> : <DataTable cols={cols} rows={rows} tuKhoa={tuKhoa} />}</Card>

      {laAdmin && <NhapDonVi open={moNhap} onClose={() => setMoNhap(false)} donVi={rows} />}

      {form && (
        <Modal
          open
          title={form.id ? 'Sửa đơn vị' : 'Thêm đơn vị'}
          onClose={() => setForm(null)}
          footer={
            <>
              <button className="btn" onClick={() => setForm(null)}>
                Huỷ
              </button>
              <button className="btn primary" disabled={!form.ma || !form.ten || luuMut.isPending} onClick={() => luuMut.mutate(form)}>
                Lưu
              </button>
            </>
          }
        >
          <div className="form-grid">
            <Field label="Mã đơn vị" required hint="Dùng khi import Excel">
              <input className="input" value={form.ma} onChange={(e) => setForm({ ...form, ma: e.target.value.toUpperCase() })} />
            </Field>
            <Field label="Khối">
              <select className="select" value={form.khoi || ''} onChange={(e) => setForm({ ...form, khoi: e.target.value })}>
                <option value="">—</option>
                {Object.entries(KHOI_DON_VI).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </Field>
            <Field
              label="Số giường kế hoạch"
              hint="Tự điền sẵn vào biểu mẫu báo cáo ngày để tính tỉ lệ sử dụng giường"
            >
              <input
                type="number"
                min="0"
                className="input"
                value={form.giuong_ke_hoach ?? 0}
                onChange={(e) => setForm({ ...form, giuong_ke_hoach: e.target.value })}
              />
            </Field>
            <Field label="Số kỹ thuật viên" hint="Số kỹ thuật viên biên chế của khoa">
              <input
                type="number"
                min="0"
                className="input"
                value={form.so_ky_thuat_vien ?? 0}
                onChange={(e) => setForm({ ...form, so_ky_thuat_vien: e.target.value })}
              />
            </Field>
            <Field label="Số điều dưỡng" hint="Số điều dưỡng biên chế của khoa">
  <input
    type="number"
    min="0"
    className="input"
    value={form.so_dieu_duong ?? 0}
    onChange={(e) => setForm({ ...form, so_dieu_duong: e.target.value })}
  />
</Field>
            <Field label="Tên đơn vị" required full>
              <input className="input" value={form.ten} onChange={(e) => setForm({ ...form, ten: e.target.value })} />
            </Field>
            <Field label="Ghi chú" full>
              <input className="input" value={form.ghi_chu || ''} onChange={(e) => setForm({ ...form, ghi_chu: e.target.value })} />
            </Field>
            <Field label="Trạng thái">
              <select className="select" value={form.active ? '1' : '0'} onChange={(e) => setForm({ ...form, active: e.target.value === '1' })}>
                <option value="1">Đang dùng</option>
                <option value="0">Đã ẩn</option>
              </select>
            </Field>
          </div>
        </Modal>
      )}

      <XacNhan
        open={Boolean(xoa)}
        danger
        title="Xoá đơn vị"
        message={`Xoá đơn vị "${xoa?.ten}"? Nếu còn nhân sự / phiếu giám sát / báo cáo, hệ thống chỉ ẩn đơn vị đi.`}
        okText="Xoá"
        onOk={() => xoaMut.mutate(xoa.id)}
        onCancel={() => setXoa(null)}
      />
    </>
  )
}

/* ─────────────────────── Cơ quan ban hành ─────────────────────── */

const RONG_CQ = { ten: '', cap: '', active: true }

function TabCoQuan() {
  const { user } = useAuth()
  const qc = useQueryClient()
  const toast = useToast()
  const { data: rows = [], isPending: isLoading, error } = useCoQuan(false)
  const [form, setForm] = useState(null)
  const [xoa, setXoa] = useState(null)

  const luuMut = useMutation({
    mutationFn: (f) =>
      rpc('luu_co_quan', {
        p_actor_id: user.id,
        p_id: f.id || null,
        p_ten: f.ten,
        p_cap: f.cap || null,
        p_active: f.active,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['co_quan'] })
      toast.ok('Đã lưu cơ quan ban hành')
      setForm(null)
    },
    onError: (e) => toast.loi(e),
  })

  const xoaMut = useMutation({
    mutationFn: (id) => rpc('xoa_co_quan', { p_actor_id: user.id, p_id: id }),
    onSuccess: (kq) => {
      qc.invalidateQueries({ queryKey: ['co_quan'] })
      toast.ok(kq === 'da_an' ? 'Còn văn bản tham chiếu — chỉ ẩn đi' : 'Đã xoá')
      setXoa(null)
    },
    onError: (e) => toast.loi(e),
  })

  const cols = [
    { key: 'ten', nhan: 'Tên cơ quan', render: (r) => <b>{r.ten}</b> },
    { key: 'cap', nhan: 'Cấp', render: (r) => CAP_CO_QUAN[r.cap] || r.cap || '—' },
    {
      key: 'active',
      nhan: 'Trạng thái',
      render: (r) => <Badge tone={r.active ? 'ok' : 'muted'}>{r.active ? 'Đang dùng' : 'Đã ẩn'}</Badge>,
    },
    {
      key: '_actions',
      nhan: '',
      sortable: false,
      timKiem: false,
      render: (r) => (
        <div className="btn-row" style={{ justifyContent: 'flex-end' }}>
          <button className="btn sm ghost icon" onClick={() => setForm({ ...RONG_CQ, ...r })}>
            <Pencil size={15} />
          </button>
          <button className="btn sm ghost icon" onClick={() => setXoa(r)}>
            <Trash2 size={15} style={{ color: 'var(--danger)' }} />
          </button>
        </div>
      ),
    },
  ]

  return (
    <>
      <div className="toolbar">
        <span className="spacer" style={{ flex: 1 }} />
        <button className="btn primary" onClick={() => setForm({ ...RONG_CQ })}>
          <Plus size={16} /> Thêm cơ quan
        </button>
      </div>

      <ErrorBox error={error} />
      <Card tight>{isLoading ? <Loading /> : <DataTable cols={cols} rows={rows} />}</Card>

      {form && (
        <Modal
          open
          title={form.id ? 'Sửa cơ quan ban hành' : 'Thêm cơ quan ban hành'}
          onClose={() => setForm(null)}
          footer={
            <>
              <button className="btn" onClick={() => setForm(null)}>
                Huỷ
              </button>
              <button className="btn primary" disabled={!form.ten || luuMut.isPending} onClick={() => luuMut.mutate(form)}>
                Lưu
              </button>
            </>
          }
        >
          <div className="form-grid">
            <Field label="Tên cơ quan" required full>
              <input className="input" value={form.ten} onChange={(e) => setForm({ ...form, ten: e.target.value })} />
            </Field>
            <Field label="Cấp">
              <select className="select" value={form.cap || ''} onChange={(e) => setForm({ ...form, cap: e.target.value })}>
                <option value="">—</option>
                {Object.entries(CAP_CO_QUAN).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Trạng thái">
              <select className="select" value={form.active ? '1' : '0'} onChange={(e) => setForm({ ...form, active: e.target.value === '1' })}>
                <option value="1">Đang dùng</option>
                <option value="0">Đã ẩn</option>
              </select>
            </Field>
          </div>
        </Modal>
      )}

      <XacNhan
        open={Boolean(xoa)}
        danger
        title="Xoá cơ quan ban hành"
        message={`Xoá "${xoa?.ten}"?`}
        okText="Xoá"
        onOk={() => xoaMut.mutate(xoa.id)}
        onCancel={() => setXoa(null)}
      />
    </>
  )
}

/* ─────────────────────── Chỉ số báo cáo ─────────────────────── */

const RONG_CS = { ma: '', ten: '', don_vi_tinh: '', nhom: '', kieu_du_lieu: 'so', thu_tu: 0, active: true }

function TabChiSo() {
  const { user } = useAuth()
  const qc = useQueryClient()
  const toast = useToast()
  const { data: rows = [], isPending: isLoading, error } = useChiSo(false)
  const [form, setForm] = useState(null)
  const [xoa, setXoa] = useState(null)
  const [tuKhoa, setTuKhoa] = useState('')

  const luuMut = useMutation({
    mutationFn: (f) =>
      rpc('luu_chi_so', {
        p_actor_id: user.id,
        p_id: f.id || null,
        p_ma: f.ma,
        p_ten: f.ten,
        p_don_vi_tinh: f.don_vi_tinh || null,
        p_nhom: f.nhom || null,
        p_kieu_du_lieu: f.kieu_du_lieu,
        p_thu_tu: Number(f.thu_tu) || 0,
        p_active: f.active,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['chi_so'] })
      toast.ok('Đã lưu chỉ số — biểu mẫu báo cáo tháng tự cập nhật')
      setForm(null)
    },
    onError: (e) => toast.loi(e),
  })

  const xoaMut = useMutation({
    mutationFn: (id) => rpc('xoa_chi_so', { p_actor_id: user.id, p_id: id }),
    onSuccess: (kq) => {
      qc.invalidateQueries({ queryKey: ['chi_so'] })
      toast.ok(kq === 'da_an' ? 'Chỉ số đã có số liệu — chỉ ẩn khỏi biểu mẫu' : 'Đã xoá chỉ số')
      setXoa(null)
    },
    onError: (e) => toast.loi(e),
  })

  const cols = [
    { key: 'thu_tu', nhan: 'TT', num: true, width: 60 },
    { key: 'ma', nhan: 'Mã', width: 80, render: (r) => <code>{r.ma}</code> },
    { key: 'ten', nhan: 'Tên chỉ số', render: (r) => <b>{r.ten}</b> },
    { key: 'nhom', nhan: 'Nhóm' },
    { key: 'don_vi_tinh', nhan: 'ĐVT' },
    {
      key: 'kieu_du_lieu',
      nhan: 'Kiểu',
      render: (r) => <Badge tone="info">{KIEU_DU_LIEU_CHI_SO[r.kieu_du_lieu] || r.kieu_du_lieu}</Badge>,
    },
    {
      key: 'active',
      nhan: 'Trạng thái',
      render: (r) => <Badge tone={r.active ? 'ok' : 'muted'}>{r.active ? 'Đang dùng' : 'Đã ẩn'}</Badge>,
    },
    {
      key: '_actions',
      nhan: '',
      sortable: false,
      timKiem: false,
      render: (r) => (
        <div className="btn-row" style={{ justifyContent: 'flex-end' }}>
          <button className="btn sm ghost icon" onClick={() => setForm({ ...RONG_CS, ...r })}>
            <Pencil size={15} />
          </button>
          <button className="btn sm ghost icon" onClick={() => setXoa(r)}>
            <Trash2 size={15} style={{ color: 'var(--danger)' }} />
          </button>
        </div>
      ),
    },
  ]

  return (
    <>
      <div className="alert info mb">
        <span>
          Danh mục này sinh ra biểu mẫu <b>Báo cáo tháng của đơn vị</b>. Thêm/ẩn chỉ số ở đây là biểu
          mẫu đổi ngay, không cần sửa code. Thứ tự nhỏ hiện trước; các chỉ số cùng <b>Nhóm</b> gom
          thành một khối trên biểu mẫu.
        </span>
      </div>

      <div className="toolbar">
        <Field label="Tìm kiếm">
          <input className="input" style={{ minWidth: 230 }} value={tuKhoa} onChange={(e) => setTuKhoa(e.target.value)} />
        </Field>
        <span className="spacer" style={{ flex: 1 }} />
        <button className="btn primary" onClick={() => setForm({ ...RONG_CS })}>
          <Plus size={16} /> Thêm chỉ số
        </button>
      </div>

      <ErrorBox error={error} />
      <Card tight>{isLoading ? <Loading /> : <DataTable cols={cols} rows={rows} tuKhoa={tuKhoa} />}</Card>

      {form && (
        <Modal
          open
          title={form.id ? 'Sửa chỉ số báo cáo' : 'Thêm chỉ số báo cáo'}
          onClose={() => setForm(null)}
          footer={
            <>
              <button className="btn" onClick={() => setForm(null)}>
                Huỷ
              </button>
              <button className="btn primary" disabled={!form.ma || !form.ten || luuMut.isPending} onClick={() => luuMut.mutate(form)}>
                Lưu
              </button>
            </>
          }
        >
          <div className="form-grid">
            <Field label="Mã chỉ số" required hint="Dùng làm cột khi xuất Excel">
              <input className="input" value={form.ma} onChange={(e) => setForm({ ...form, ma: e.target.value.toUpperCase() })} />
            </Field>
            <Field label="Thứ tự" hint="Số nhỏ hiện trước">
              <input type="number" className="input" value={form.thu_tu} onChange={(e) => setForm({ ...form, thu_tu: e.target.value })} />
            </Field>
            <Field label="Tên chỉ số" required full>
              <input className="input" value={form.ten} onChange={(e) => setForm({ ...form, ten: e.target.value })} />
            </Field>
            <Field label="Nhóm hiển thị" hint="Nhân lực, Chăm sóc, An toàn…">
              <input className="input" value={form.nhom || ''} onChange={(e) => setForm({ ...form, nhom: e.target.value })} />
            </Field>
            <Field label="Đơn vị tính">
              <input className="input" value={form.don_vi_tinh || ''} onChange={(e) => setForm({ ...form, don_vi_tinh: e.target.value })} />
            </Field>
            <Field label="Kiểu dữ liệu" hint="Tỉ lệ được tính trung bình khi tổng hợp, Số được cộng dồn">
              <select className="select" value={form.kieu_du_lieu} onChange={(e) => setForm({ ...form, kieu_du_lieu: e.target.value })}>
                {Object.entries(KIEU_DU_LIEU_CHI_SO).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Trạng thái">
              <select className="select" value={form.active ? '1' : '0'} onChange={(e) => setForm({ ...form, active: e.target.value === '1' })}>
                <option value="1">Đang dùng</option>
                <option value="0">Đã ẩn</option>
              </select>
            </Field>
          </div>
        </Modal>
      )}

      <XacNhan
        open={Boolean(xoa)}
        danger
        title="Xoá chỉ số báo cáo"
        message={`Xoá chỉ số "${xoa?.ten}"? Nếu đã có số liệu, hệ thống chỉ ẩn khỏi biểu mẫu để giữ báo cáo cũ.`}
        okText="Xoá"
        onOk={() => xoaMut.mutate(xoa.id)}
        onCancel={() => setXoa(null)}
      />
    </>
  )
}

/* ─────────────────────── Tham số hệ thống ─────────────────────── */

function TabHeThong() {
  const { user, laAdmin } = useAuth()
  const qc = useQueryClient()
  const toast = useToast()
  const { data: caiDat = {}, isPending: isLoading } = useCaiDat()
  const [f, setF] = useState(null)
  const [namXem, setNamXem] = useState(() => new Date().getFullYear())

  const gt = f ?? caiDat

  const luuMut = useMutation({
    mutationFn: async () => {
      for (const [khoa, giaTri] of Object.entries(gt)) {
        if (String(caiDat[khoa]) !== String(giaTri)) {
          await rpc('luu_cai_dat', { p_actor_id: user.id, p_khoa: khoa, p_gia_tri: String(giaTri) })
        }
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['cai_dat'] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
      qc.invalidateQueries({ queryKey: ['thong_tin_he_thong'] })
      toast.ok('Đã lưu tham số hệ thống')
      setF(null)
    },
    onError: (e) => toast.loi(e),
  })

  if (isLoading) return <Loading />
  if (!laAdmin) {
    return (
      <Card>
        <div className="alert info">
          <span>Chỉ tài khoản quản trị hệ thống mới đổi được tham số.</span>
        </div>
      </Card>
    )
  }

  const doi = (k, v) => setF({ ...gt, [k]: v })

  const lechHan = Number(gt.han_nop_bao_cao_thang_tu ?? 1) > Number(gt.han_nop_bao_cao_thang_den ?? 5)

  const leTuDong = String(gt.bao_cao_ngay_le_tu_dong ?? '1') !== '0'
  const dsNgayLe = ngayLeVN(namXem)

  const thuDaChon = new Set(
    String(gt.bao_cao_ngay_thu ?? '1,2,3,4,5').split(',').map((x) => Number(x.trim())).filter(Boolean),
  )
  const doiThu = (v) => {
    const s = new Set(thuDaChon)
    if (s.has(v)) s.delete(v)
    else s.add(v)
    doi('bao_cao_ngay_thu', [...s].sort((a, b) => a - b).join(','))
  }

  return (
    <Card
      title="Tham số hệ thống"
      actions={
        <button className="btn primary sm" disabled={!f || luuMut.isPending} onClick={() => luuMut.mutate()}>
          <Save size={15} /> {luuMut.isPending ? 'Đang lưu…' : 'Lưu'}
        </button>
      }
    >
      <div className="form-grid">
        <Field label="Tên bệnh viện" hint="In trên giao diện, phiếu giám sát và báo cáo Word">
          <input className="input" value={gt.ten_benh_vien ?? ''} onChange={(e) => doi('ten_benh_vien', e.target.value)} />
        </Field>
        <Field label="Tên phòng quản lý điều dưỡng" hint="In dưới tên bệnh viện trên phiếu giám sát">
          <input className="input" value={gt.ten_phong ?? ''} onChange={(e) => doi('ten_phong', e.target.value)} />
        </Field>
      </div>

      <ChonLogo giaTri={gt.logo_url ?? ''} onDoi={(url) => doi('logo_url', url)} />

      <div className="form-grid mt">
        <Field
          label="Ngưỡng đạt giám sát (%)"
          hint="Phiếu đạt khi tỉ lệ ≥ ngưỡng VÀ không mục quan trọng nào bị đánh không đạt"
        >
          <input
            type="number"
            min="0"
            max="100"
            className="input"
            value={gt.nguong_dat_giam_sat ?? 90}
            onChange={(e) => doi('nguong_dat_giam_sat', e.target.value)}
          />
        </Field>
        <Field label="Cảnh báo CCHN trước (ngày)" hint="Dashboard cảnh báo CCHN hết hạn trong khoảng này">
          <input
            type="number"
            min="0"
            className="input"
            value={gt.so_ngay_canh_bao_cchn ?? 90}
            onChange={(e) => doi('so_ngay_canh_bao_cchn', e.target.value)}
          />
        </Field>
      </div>

      {/* Hạn nộp / quy định báo cáo ngày–tháng: ẩn khi tắt các báo cáo này */}
      {!AN_BAO_CAO_NGAY_THANG && (<>
      <span className="form-sep mt">Hạn nộp báo cáo tháng</span>
      <div className="form-grid">
        <Field label="Nhận báo cáo từ ngày" hint="Ngày của tháng kế tiếp kỳ báo cáo">
          <input
            type="number"
            min="1"
            max="28"
            className="input"
            value={gt.han_nop_bao_cao_thang_tu ?? 1}
            onChange={(e) => doi('han_nop_bao_cao_thang_tu', e.target.value)}
          />
        </Field>
        <Field label="Hạn chót đến ngày" hint="Quá ngày này mà chưa nộp là trễ hạn">
          <input
            type="number"
            min="1"
            max="28"
            className={`input${lechHan ? ' loi' : ''}`}
            value={gt.han_nop_bao_cao_thang_den ?? 5}
            onChange={(e) => doi('han_nop_bao_cao_thang_den', e.target.value)}
          />
        </Field>
      </div>
      {lechHan && (
        <div className="alert warn mt">
          <AlertTriangle size={16} />
          <span className="small">Ngày bắt đầu đang lớn hơn hạn chót — kiểm tra lại.</span>
        </div>
      )}

      <span className="form-sep mt">Quy định báo cáo ngày</span>
      <div className="field">
        <label>Những thứ phải nộp báo cáo ngày</label>
        <div className="btn-row" style={{ marginTop: 4 }}>
          {THU_TRONG_TUAN.map((t) => (
            <button
              key={t.v}
              type="button"
              className={`btn sm${thuDaChon.has(t.v) ? ' primary' : ''}`}
              onClick={() => doiThu(t.v)}
            >
              {t.nhan}
            </button>
          ))}
        </div>
        <span className="hint">
          Mặc định là các ngày làm việc (Thứ 2 – Thứ 6). Ngày không thuộc danh sách này thì trang
          chủ không tính là thiếu báo cáo.
        </span>
      </div>
      <div className="field">
        <label>Ngày nghỉ lễ chính thức</label>
        <div className="btn-row" style={{ marginTop: 4, alignItems: 'center' }}>
          <button
            type="button"
            className={`btn sm${leTuDong ? ' primary' : ''}`}
            onClick={() => doi('bao_cao_ngay_le_tu_dong', leTuDong ? '0' : '1')}
          >
            {leTuDong ? 'Đang tự động áp dụng' : 'Đang tắt'}
          </button>
          <select
            className="select"
            style={{ width: 'auto' }}
            value={namXem}
            onChange={(e) => setNamXem(Number(e.target.value))}
          >
            {DANH_SACH_NAM.map((n) => (
              <option key={n} value={n}>
                Năm {n}
              </option>
            ))}
          </select>
        </div>
        <span className="hint">
          Tính sẵn 11 ngày nghỉ lễ theo Điều 112 Bộ luật Lao động 2019, gồm cả Tết Âm lịch và
          Giỗ Tổ Hùng Vương (tự đổi lịch âm) — không phải nhập lại mỗi năm.
        </span>
        {leTuDong && (
          <div className="table-wrap mt" style={{ maxHeight: 210, overflowY: 'auto' }}>
            <table className="tbl">
              <tbody>
                {dsNgayLe.map((l) => (
                  <tr key={l.ngay}>
                    <td style={{ width: 120 }} className="small">{dinhDangNgay(l.ngay)}</td>
                    <td className="small">{l.ten}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Field
        label="Ngày nghỉ bổ sung"
        hint="Nghỉ bù, lịch nghỉ dài do Chính phủ công bố, nghỉ riêng của viện. Mỗi ngày một dòng, dạng 2026-09-03."
        full
      >
        <textarea
          className="textarea"
          rows={4}
          placeholder={['2026-01-01', '2026-04-30', '2026-09-02'].join('\n')}
          value={String(gt.bao_cao_ngay_nghi_le ?? '').split(',').filter(Boolean).join('\n')}
          onChange={(e) =>
            doi(
              'bao_cao_ngay_nghi_le',
              e.target.value.split(/[\n,]/).map((x) => x.trim()).filter(Boolean).join(','),
            )
          }
        />
      </Field>

      </>)}

      <span className="form-sep mt">Cảnh báo mốc thời gian nhân sự</span>
      <div className="form-grid">
        <Field label="Hết hạn hợp đồng LĐHĐ trước (ngày)" hint="Tính trên ngày hết hợp đồng">
          <input
            type="number"
            min="0"
            className="input"
            value={gt.so_ngay_canh_bao_hd ?? 30}
            onChange={(e) => doi('so_ngay_canh_bao_hd', e.target.value)}
          />
        </Field>
        <Field label="Hết thời gian học việc trước (ngày)" hint="Tính trên ngày kết thúc học việc">
          <input
            type="number"
            min="0"
            className="input"
            value={gt.so_ngay_canh_bao_hoc_viec ?? 30}
            onChange={(e) => doi('so_ngay_canh_bao_hoc_viec', e.target.value)}
          />
        </Field>
        <Field label="Hết thời gian thử việc trước (ngày)" hint="Tính trên ngày kết thúc thử việc">
          <input
            type="number"
            min="0"
            className="input"
            value={gt.so_ngay_canh_bao_thu_viec ?? 30}
            onChange={(e) => doi('so_ngay_canh_bao_thu_viec', e.target.value)}
          />
        </Field>
      </div>

      <p className="small muted mt" style={{ marginBottom: 0 }}>
        Đổi ngưỡng đạt chỉ ảnh hưởng cách tính của phiếu <b>lưu sau đó</b>. Phiếu cũ giữ nguyên kết
        quả đã chấm — muốn tính lại phải mở và lưu lại phiếu.
      </p>
    </Card>
  )
}

/* ─────────────────────── Logo bệnh viện ─────────────────────── */

const KIEU_LOGO = ['image/png', 'image/jpeg', 'image/webp']
const CO_LOGO_TOI_DA = 2 * 1024 * 1024

// Tải ảnh logo lên kho R2 (tiền tố logo/), lưu đường dẫn vào cai_dat.logo_url
// khi bấm "Lưu". Logo hiện ở trang đăng nhập, thanh menu và biểu tượng tab.
function ChonLogo({ giaTri, onDoi }) {
  const toast = useToast()
  const [dangTai, setDangTai] = useState(false)

  const chon = async (e) => {
    const tep = e.target.files?.[0]
    e.target.value = ''
    if (!tep) return
    if (!KIEU_LOGO.includes(tep.type)) return toast.loi(new Error('Chỉ nhận ảnh PNG, JPG hoặc WebP'))
    if (tep.size > CO_LOGO_TOI_DA) return toast.loi(new Error('Ảnh logo tối đa 2 MB'))
    setDangTai(true)
    try {
      onDoi(await taiTepLen(tep, 'logo/'))
      toast.ok('Đã tải logo lên — bấm "Lưu" để áp dụng')
    } catch (er) {
      toast.loi(er)
    } finally {
      setDangTai(false)
    }
  }

  return (
    <div className="mt" style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
      <img
        src={giaTri || LOGO}
        alt="Logo bệnh viện"
        width={72}
        height={72}
        style={{ borderRadius: '50%', objectFit: 'contain', background: '#fff', border: '1px solid var(--line, #e3e8e5)' }}
      />
      <div style={{ display: 'grid', gap: 6 }}>
        <b>Logo bệnh viện</b>
        <span className="small muted">
          Ảnh vuông PNG/JPG/WebP, tối đa 2 MB (nên dùng PNG nền trong suốt, 512×512). Lưu trên kho R2 của
          Cloudflare; hiện ở trang đăng nhập, thanh menu và biểu tượng tab trình duyệt.
        </span>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <label className={`btn sm${dangTai ? ' disabled' : ''}`}>
            {dangTai ? <span className="spinner" /> : <ImageUp size={15} />}
            {dangTai ? 'Đang tải lên…' : 'Chọn ảnh logo'}
            <input type="file" accept={KIEU_LOGO.join(',')} onChange={chon} disabled={dangTai} hidden />
          </label>
          {giaTri && (
            <button type="button" className="btn sm" onClick={() => onDoi('')}>
              <RotateCcw size={15} /> Dùng logo mặc định
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
