// src/modules/cau-hinh/TabNguoiDung.jsx — quản lý người dùng & phân quyền.
// Tạo user / gán vai trò + đơn vị / đặt lại mật khẩu — tất cả qua RPC hash phía server.
// Admin: toàn quyền mọi tài khoản. ĐD trưởng: thêm/sửa/khoá/xoá tài khoản ĐD trưởng
// của chính đơn vị mình. Phòng ĐD chỉ xem. RPC kiểm lại quyền lần nữa.
import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus, Pencil, UserX, KeyRound, Trash2, Download, Upload } from 'lucide-react'
import { rpc } from '../../lib/api'
import { useAuth } from '../../auth/AuthContext'
import { useDonVi } from '../../lib/hooks'
import { Card, Field, Badge, Loading, ErrorBox } from '../../components/ui'
import DataTable from '../../components/DataTable'
import ChonTimKiem from '../../components/ChonTimKiem'
import Modal, { XacNhan } from '../../components/Modal'
import { useToast } from '../../components/ToastContext'
import { VAI_TRO, TRINH_DO_ND, tenDonVi } from '../../lib/constants'
import NhapNguoiDung from './NguoiDungExcel'
import { xuatNguoiDungExcel } from './nguoiDungIO'

const RONG = {
  username: '', ho_ten: '', vai_tro: 'dd_truong', don_vi_id: '', chuc_vu: '',
  nam_sinh: '', gioi_tinh: '', cap_bac: '', so_dien_thoai: '', chung_chi_qldd: '', trinh_do: '', id_zalo: '',
  active: true, mat_khau: '',
}

export default function TabNguoiDung() {
  const { user, laAdmin, laDDTruong } = useAuth()
  const qc = useQueryClient()
  const toast = useToast()
  const { data: donVi = [] } = useDonVi(false)

  const [form, setForm] = useState(null)
  const [khoa, setKhoa] = useState(null)
  const [xoa, setXoa] = useState(null)
  const [tuKhoa, setTuKhoa] = useState('')
  const [moNhap, setMoNhap] = useState(false)

  const quanLy = laAdmin || laDDTruong
  /** ĐD trưởng chỉ đụng được tài khoản ĐD trưởng cùng đơn vị. */
  const coQuyen = (r) =>
    laAdmin || (laDDTruong && r.vai_tro === 'dd_truong' && r.don_vi_id === user.don_vi_id)const quanLy = laAdmin
/** Chỉ admin được quản lý tài khoản. Các vai trò khác chỉ xem. */
const coQuyen = () => laAdmin

  const { data: rows = [], isPending: isLoading, error } = useQuery({
    queryKey: ['nguoi_dung', user.id],
    queryFn: () => rpc('ds_nguoi_dung', { p_actor_id: user.id }),
  })

  const luuMut = useMutation({
    mutationFn: (f) =>
      rpc('luu_nguoi_dung', {
        p_actor_id: user.id,
        p_id: f.id || null,
        p_username: f.username,
        p_ho_ten: f.ho_ten,
        p_vai_tro: f.vai_tro,
        p_don_vi_id: f.don_vi_id ? Number(f.don_vi_id) : null,
        p_chuc_vu: f.chuc_vu || null,
        p_nam_sinh: f.nam_sinh || null,
        p_gioi_tinh: f.gioi_tinh || null,
        p_cap_bac: f.cap_bac || null,
        p_so_dien_thoai: f.so_dien_thoai || null,
        p_chung_chi_qldd: f.chung_chi_qldd || null,
        p_trinh_do: f.trinh_do || null,
        p_id_zalo: f.id_zalo || null,
        p_active: f.active,
        p_mat_khau: f.mat_khau || null,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['nguoi_dung'] })
      toast.ok('Đã lưu tài khoản')
      setForm(null)
    },
    onError: (e) => toast.loi(e),
  })

  const xoaMut = useMutation({
    mutationFn: (id) => rpc('xoa_han_nguoi_dung', { p_actor_id: user.id, p_id: id }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['nguoi_dung'] })
      toast.ok('Đã xoá tài khoản')
      setXoa(null)
    },
    onError: (e) => toast.loi(e),
  })

  const khoaMut = useMutation({
    mutationFn: (id) => rpc('xoa_nguoi_dung', { p_actor_id: user.id, p_id: id }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['nguoi_dung'] })
      toast.ok('Đã khoá tài khoản')
      setKhoa(null)
    },
    onError: (e) => toast.loi(e),
  })


  const cols = [
    { key: 'username', nhan: 'Tên đăng nhập', render: (r) => <code>{r.username}</code> },
    { key: 'ho_ten', nhan: 'Họ và tên', render: (r) => <b>{r.ho_ten}</b> },
    {
      key: 'vai_tro',
      nhan: 'Vai trò',
      render: (r) => (
        <Badge tone={r.vai_tro === 'admin' ? 'danger' : r.vai_tro === 'phong_dd' ? 'brand' : 'info'}>
          {VAI_TRO[r.vai_tro] || r.vai_tro}
        </Badge>
      ),
    },
    { key: 'ten_don_vi', nhan: 'Đơn vị', render: (r) => r.ten_don_vi || <span className="muted">Toàn viện</span> },
    { key: 'chuc_vu', nhan: 'Chức vụ', render: (r) => r.chuc_vu || '—' },
    { key: 'cap_bac', nhan: 'Cấp bậc', render: (r) => r.cap_bac || '—' },
    { key: 'nam_sinh', nhan: 'Năm sinh', render: (r) => r.nam_sinh || '—' },
    { key: 'gioi_tinh', nhan: 'Giới tính', render: (r) => r.gioi_tinh || '—' },
    { key: 'so_dien_thoai', nhan: 'Số điện thoại', render: (r) => r.so_dien_thoai || '—' },
    // ID Zalo chỉ quản trị xem trên bảng; người dùng vẫn tự khai trong form
    ...(laAdmin ? [{ key: 'id_zalo', nhan: 'ID Zalo', render: (r) => r.id_zalo || '—' }] : []),
    { key: 'trinh_do', nhan: 'Trình độ', render: (r) => r.trinh_do || '—' },
    {
      key: 'chung_chi_qldd',
      nhan: 'CC QLĐD',
      render: (r) =>
        r.chung_chi_qldd ? (
          <Badge tone={r.chung_chi_qldd === 'Đã có' ? 'ok' : 'muted'}>{r.chung_chi_qldd}</Badge>
        ) : (
          <span className="muted">—</span>
        ),
    },
    {
      key: 'active',
      nhan: 'Trạng thái',
      render: (r) => <Badge tone={r.active ? 'ok' : 'muted'}>{r.active ? 'Hoạt động' : 'Đã khoá'}</Badge>,
    },
    {
      key: '_actions',
      nhan: '',
      sortable: false,
      timKiem: false,
      render: (r) =>
        coQuyen(r) ? (
          <div className="btn-row" style={{ justifyContent: 'flex-end' }}>
            <button className="btn sm ghost icon" onClick={() => setForm({ ...RONG, ...r, mat_khau: '' })} title="Sửa">
              <Pencil size={15} />
            </button>
            {r.active && r.id !== user.id && (
              <button className="btn sm ghost icon" onClick={() => setKhoa(r)} title="Khoá tài khoản">
                <UserX size={15} style={{ color: 'var(--warn)' }} />
              </button>
            )}
            {r.id !== user.id && (
              <button className="btn sm ghost icon" onClick={() => setXoa(r)} title="Xoá hẳn tài khoản">
                <Trash2 size={15} style={{ color: 'var(--danger)' }} />
              </button>
            )}
          </div>
        ) : null,
    },
  ]

  return (
    <>
      <div className="toolbar">
        <Field label="Tìm kiếm">
          <input
            className="input"
            style={{ minWidth: 230 }}
            placeholder="Tên đăng nhập, họ tên…"
            value={tuKhoa}
            onChange={(e) => setTuKhoa(e.target.value)}
          />
        </Field>
        <span className="spacer" style={{ flex: 1 }} />
        {laAdmin && (
          <>
            <button
              className="btn"
              disabled={!rows.length}
              onClick={() => xuatNguoiDungExcel(rows, donVi)}
              title="Xuất danh sách đang có ra Excel — nhập lại được ngay"
            >
              <Download size={16} /> Xuất Excel
            </button>
            <button className="btn" onClick={() => setMoNhap(true)}>
              <Upload size={16} /> Nhập file
            </button>
          </>
        )}
        {quanLy && (
          <button
            className="btn primary"
            onClick={() => setForm({ ...RONG, don_vi_id: laDDTruong ? user.don_vi_id : '' })}
          >
            <Plus size={16} /> Thêm tài khoản
          </button>
        )}
      </div>

      {!quanLy && (
        <div className="alert info mb">
          <span>Tài khoản Phòng Điều dưỡng chỉ xem được danh sách; việc cấp tài khoản do quản trị hệ thống thực hiện.</span>
        </div>
      )}

      <ErrorBox error={error} />
      <Card tight>
        {isLoading ? <Loading /> : <DataTable cols={cols} rows={rows} tuKhoa={tuKhoa} />}
      </Card>

      {form && (
        <FormNguoiDung
          key={form.id ?? 'moi'}
          form={form}
          donVi={donVi}
          khoaDonVi={laDDTruong ? user.don_vi_id : null}
          onClose={() => setForm(null)}
          onSave={(f) => luuMut.mutate(f)}
          dangLuu={luuMut.isPending}
        />
      )}

      {laAdmin && (
        <NhapNguoiDung
          open={moNhap}
          onClose={() => setMoNhap(false)}
          nguoiDung={rows}
          donVi={donVi}
        />
      )}

      <XacNhan
        open={Boolean(xoa)}
        danger
        title="Xoá tài khoản"
        message={`Xoá hẳn tài khoản "${xoa?.username}"? Văn bản, phiếu giám sát, báo cáo đã có vẫn giữ nguyên nhưng không còn ghi tên người này. Muốn giữ lịch sử thì dùng nút Khoá.`}
        okText="Xoá"
        onOk={() => xoaMut.mutate(xoa.id)}
        onCancel={() => setXoa(null)}
      />

      <XacNhan
        open={Boolean(khoa)}
        danger
        title="Khoá tài khoản"
        message={`Khoá tài khoản "${khoa?.username}"? Tài khoản sẽ không đăng nhập được nhưng vẫn giữ lịch sử thao tác.`}
        okText="Khoá"
        onOk={() => khoaMut.mutate(khoa.id)}
        onCancel={() => setKhoa(null)}
      />
    </>
  )
}

function FormNguoiDung({ form, donVi, khoaDonVi, onClose, onSave, dangLuu }) {
  const [f, setF] = useState(khoaDonVi ? { ...form, vai_tro: 'dd_truong', don_vi_id: khoaDonVi } : form)
  const canDonVi = f.vai_tro === 'dd_truong'
  // ĐD trưởng chỉ cấp được tài khoản ĐD trưởng cho chính đơn vị mình.
  const vaiTroChon = khoaDonVi ? { dd_truong: VAI_TRO.dd_truong } : VAI_TRO

  return (
    <Modal
      open
      title={form.id ? `Sửa tài khoản: ${form.username}` : 'Thêm tài khoản'}
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose}>
            Huỷ
          </button>
          <button
            className="btn primary"
            disabled={
              dangLuu || !f.username || !f.ho_ten || (!form.id && !f.mat_khau) || (canDonVi && !f.don_vi_id)
            }
            onClick={() => onSave(f)}
          >
            {dangLuu ? 'Đang lưu…' : 'Lưu'}
          </button>
        </>
      }
    >
      <div className="form-grid">
        <Field label="Tên đăng nhập" required hint="Không dấu, không khoảng trắng">
          <input
            className="input"
            value={f.username}
            onChange={(e) => setF({ ...f, username: e.target.value.replace(/\s/g, '').toLowerCase() })}
          />
        </Field>
        <Field label="Họ và tên" required>
          <input className="input" value={f.ho_ten} onChange={(e) => setF({ ...f, ho_ten: e.target.value })} />
        </Field>
        <Field label="Vai trò" required>
          <select
            className="select"
            value={f.vai_tro}
            disabled={Boolean(khoaDonVi)}
            onChange={(e) => setF({ ...f, vai_tro: e.target.value, don_vi_id: e.target.value === 'dd_truong' ? f.don_vi_id : '' })}
          >
            {Object.entries(vaiTroChon).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </Field>
        <Field
          label="Đơn vị"
          required={canDonVi}
          hint={khoaDonVi ? 'Khoá vào đơn vị của bạn' : canDonVi ? 'ĐD trưởng bắt buộc gắn đơn vị' : 'Để trống = phạm vi toàn viện'}
        >
          <ChonTimKiem
            value={f.don_vi_id || ''}
            onChange={(v) => setF({ ...f, don_vi_id: v })}
            disabled={Boolean(khoaDonVi)}
            placeholder="— Toàn viện —"
            options={[
              { value: '', label: '— Toàn viện —' },
              ...donVi.map((d) => ({ value: d.id, label: `${tenDonVi(d)}${d.active ? '' : ' (đã ẩn)'}` })),
            ]}
          />
        </Field>
        <Field label="Chức vụ">
          <input className="input" value={f.chuc_vu || ''} onChange={(e) => setF({ ...f, chuc_vu: e.target.value })} />
        </Field>
        <Field label="Cấp bậc">
          <input className="input" value={f.cap_bac || ''} onChange={(e) => setF({ ...f, cap_bac: e.target.value })} />
        </Field>
        <Field label="Năm sinh">
          <input className="input" inputMode="numeric" placeholder="VD: 1985" value={f.nam_sinh || ''} onChange={(e) => setF({ ...f, nam_sinh: e.target.value })} />
        </Field>
        <Field label="Giới tính">
          <select className="select" value={f.gioi_tinh || ''} onChange={(e) => setF({ ...f, gioi_tinh: e.target.value })}>
            <option value="">—</option>
            <option value="Nam">Nam</option>
            <option value="Nữ">Nữ</option>
          </select>
        </Field>
        <Field label="Số điện thoại">
          <input type="tel" inputMode="tel" className="input" value={f.so_dien_thoai || ''} onChange={(e) => setF({ ...f, so_dien_thoai: e.target.value })} />
        </Field>
        <Field label="ID Zalo">
          <input className="input" value={f.id_zalo || ''} onChange={(e) => setF({ ...f, id_zalo: e.target.value })} />
        </Field>
        <Field label="Trình độ chuyên môn">
          <select className="select" value={f.trinh_do || ''} onChange={(e) => setF({ ...f, trinh_do: e.target.value })}>
            <option value="">—</option>
            {TRINH_DO_ND.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </Field>
        <Field label="Chứng chỉ quản lý điều dưỡng">
          <select className="select" value={f.chung_chi_qldd || ''} onChange={(e) => setF({ ...f, chung_chi_qldd: e.target.value })}>
            <option value="">—</option>
            <option value="Đã có">Đã có</option>
            <option value="Chưa có">Chưa có</option>
          </select>
        </Field>
        <Field label="Trạng thái">
          <select className="select" value={f.active ? '1' : '0'} onChange={(e) => setF({ ...f, active: e.target.value === '1' })}>
            <option value="1">Hoạt động</option>
            <option value="0">Đã khoá</option>
          </select>
        </Field>
        <Field
          label={form.id ? 'Đặt lại mật khẩu' : 'Mật khẩu'}
          required={!form.id}
          full
          hint={form.id ? 'Để trống nếu không đổi mật khẩu' : 'Tối thiểu 6 ký tự'}
        >
          <div style={{ position: 'relative' }}>
            <KeyRound size={15} style={{ position: 'absolute', left: 10, top: 10, color: 'var(--text-3)' }} />
            <input
              type="text"
              className="input"
              style={{ paddingLeft: 31 }}
              value={f.mat_khau}
              autoComplete="new-password"
              onChange={(e) => setF({ ...f, mat_khau: e.target.value })}
            />
          </div>
        </Field>
      </div>
    </Modal>
  )
}
