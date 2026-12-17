// src/modules/nhan-su/NhanSuPage.jsx
// Module 2 — Nhân sự điều dưỡng. CRUD theo đơn vị + CCHN + hợp đồng + import Excel.
// ĐD trưởng chỉ thấy/sửa nhân sự đơn vị mình (RPC tự khoá, client không gửi được đơn vị khác).
import { useState, useMemo } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  Plus, Pencil, Trash2, Upload, Download, Search, IdCard, PencilLine, Eye, Save, X,
  History, ArrowRightLeft,
} from 'lucide-react'
import { rpc } from '../../lib/api'
import { useAuth } from '../../auth/AuthContext'
import { useDonVi, useCaiDat } from '../../lib/hooks'
import { Card, Field, Badge, Loading, ErrorBox } from '../../components/ui'
import DataTable from '../../components/DataTable'
import NhapNgay from '../../components/NhapNgay'
import Modal, { XacNhan } from '../../components/Modal'
import { useToast } from '../../components/ToastContext'
import { ngay, isoNgay, thangNam } from '../../lib/format'
import {
  TRINH_DO, CHUC_DANH, nhanChucDanh, TRANG_THAI_NHAN_SU, DOI_TUONG_NHAN_SU, LOAI_NHAN_SU, tenDonVi,
} from '../../lib/constants'
import ChonTimKiem from '../../components/ChonTimKiem'
import CapNhatHangLoat from './CapNhatHangLoat'
import ChuyenKhoa from './ChuyenKhoa'
import ChiTietNhanSu from './ChiTietNhanSu'
import ImportExcel from './ImportExcel'
import ChonAvatar from './ChonAvatar'
import NhatKyNhanSu from './NhatKyNhanSu'
import Avatar from './Avatar'

// Giá trị lọc đặc biệt: '' = tất cả, TRONG = cột đang để trống (chưa phân loại).
const TRONG = '__trong__'

const RONG = {
  ho_ten: '', don_vi_id: '', avatar_url: '', gioi_tinh: '', ngay_sinh: '',
  trinh_do: '', chuc_danh: '', so_cchn: '', ngay_cap_cchn: '', pham_vi_hanh_nghe: '',
  han_cchn: '', so_dien_thoai: '', bat_dau_cong_tac: '', doi_tuong: '', loai: '',
  hoc_viec_tu: '', hoc_viec_den: '', thu_viec_tu: '', thu_viec_den: '',
  hd_ky_ngay: '', hd_het_ngay: '', trang_thai: 'dang_lam', ghi_chu: '',
}

export default function NhanSuPage() {
  const { user, laDDTruong, donViKhoa } = useAuth()
  const qc = useQueryClient()
  const toast = useToast()
  const { data: donVi = [] } = useDonVi()
  const { data: caiDat = {} } = useCaiDat()
  const nguongCCHN = Number(caiDat.so_ngay_canh_bao_cchn ?? 90)

  const [locDonVi, setLocDonVi] = useState('')
  const [locTrangThai, setLocTrangThai] = useState('dang_lam')
  const [locDoiTuong, setLocDoiTuong] = useState('')
  const [locTrinhDo, setLocTrinhDo] = useState('')
  const [locLoai, setLocLoai] = useState('')
  const [tuKhoa, setTuKhoa] = useState('')
  const [form, setForm] = useState(null)
  const [xoa, setXoa] = useState(null)
  const [xem, setXem] = useState(null) // hồ sơ đang mở xem chi tiết
  const [chuyen, setChuyen] = useState(null) // hồ sơ đang chuyển khoa
  const [nhatKy, setNhatKy] = useState(null) // hồ sơ đang xem nhật ký thay đổi
  const [daChon, setDaChon] = useState(() => new Set()) // id hồ sơ tích chọn
  const [moHangLoat, setMoHangLoat] = useState(false)
  const [moImport, setMoImport] = useState(false)

  const { data: rows = [], isPending: isLoading, error } = useQuery({
    queryKey: ['nhan_su', user.id, locDonVi, locTrangThai],
    queryFn: () =>
      rpc('ds_nhan_su', {
        p_actor_id: user.id,
        p_don_vi_id: locDonVi ? Number(locDonVi) : null,
        p_tu_khoa: null,
        p_trang_thai: locTrangThai || null,
      }),
  })

  const luuMut = useMutation({
    mutationFn: ({ id, data }) => rpc('luu_nhan_su', { p_actor_id: user.id, p_id: id, p_data: data }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['nhan_su'] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
      toast.ok('Đã lưu hồ sơ nhân sự')
      setForm(null)
    },
    onError: (e) => toast.loi(e),
  })

  const chuyenMut = useMutation({
    mutationFn: (donViMoi) =>
      rpc('chuyen_khoa_nhan_su', { p_actor_id: user.id, p_id: chuyen.id, p_don_vi_id: donViMoi }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['nhan_su'] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
      toast.ok(`Đã chuyển khoa cho ${chuyen.ho_ten}`)
      setChuyen(null)
    },
    onError: (e) => toast.loi(e),
  })

  const hangLoatMut = useMutation({
    mutationFn: (data) =>
      rpc('cap_nhat_nhan_su_hang_loat', {
        p_actor_id: user.id,
        p_ids: [...daChon],
        p_data: data,
      }),
    onSuccess: (so) => {
      qc.invalidateQueries({ queryKey: ['nhan_su'] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
      toast.ok(`Đã cập nhật ${so} hồ sơ`)
      setMoHangLoat(false)
      setDaChon(new Set())
    },
    onError: (e) => toast.loi(e),
  })

  const xoaMut = useMutation({
    mutationFn: (id) => rpc('xoa_nhan_su', { p_actor_id: user.id, p_id: id }),
    onSuccess: (kq) => {
      qc.invalidateQueries({ queryKey: ['nhan_su'] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
      toast.ok(
        kq === 'da_chuyen_nghi'
          ? 'Hồ sơ còn phiếu giám sát — đã chuyển sang trạng thái "Đã nghỉ"'
          : 'Đã xoá hồ sơ nhân sự',
      )
      setXoa(null)
    },
    onError: (e) => toast.loi(e),
  })

  // Ba bộ lọc Đối tượng / Trình độ / Loại lọc ngay ở client trên dữ liệu đã tải.
  // loc = '' → tất cả; loc = TRONG → cột để trống; còn lại khớp đúng giá trị.
  const khop = (val, loc) => !loc || (loc === TRONG ? !val : val === loc)
  const hien = useMemo(
    () =>
      rows.filter(
        (r) =>
          khop(r.doi_tuong, locDoiTuong) &&
          khop(r.trinh_do, locTrinhDo) &&
          khop(r.loai, locLoai),
      ),
    [rows, locDoiTuong, locTrinhDo, locLoai],
  )

  const canhBaoCCHN = useMemo(
    () =>
      rows.filter((r) => {
        if (!r.han_cchn || r.trang_thai !== 'dang_lam') return false
        return (new Date(r.han_cchn) - new Date()) / 86400000 <= nguongCCHN
      }).length,
    [rows, nguongCCHN],
  )

  const xuatExcel = async () => {
    const XLSX = await import('xlsx')
    const ws = XLSX.utils.json_to_sheet(
      hien.map((r) => ({
        'Họ và tên': r.ho_ten,
        'Mã đơn vị': r.ma_don_vi || '',
        'Đơn vị': r.ten_don_vi,
        'Giới tính': r.gioi_tinh || '',
        'Ngày sinh': r.ngay_sinh || '',
        'Trình độ': TRINH_DO[r.trinh_do] || r.trinh_do || '',
        'Chức danh': nhanChucDanh(r.chuc_danh),
        'Số CCHN': r.so_cchn || '',
        'Ngày cấp CCHN': r.ngay_cap_cchn || '',
        'Phạm vi hành nghề': r.pham_vi_hanh_nghe || '',
        'Hạn CCHN': r.han_cchn || '',
        'Số điện thoại': r.so_dien_thoai || '',
        'Bắt đầu công tác': thangNam(r.bat_dau_cong_tac),
        'Đối tượng': DOI_TUONG_NHAN_SU[r.doi_tuong] || '',
        Loại: LOAI_NHAN_SU[r.loai] || '',
        'Học việc từ': r.hoc_viec_tu || '',
        'Học việc đến': r.hoc_viec_den || '',
        'Thử việc từ': r.thu_viec_tu || '',
        'Thử việc đến': r.thu_viec_den || '',
        'Ngày ký hợp đồng': r.hd_ky_ngay || '',
        'Ngày hết hợp đồng': r.hd_het_ngay || '',
        'Trạng thái': TRANG_THAI_NHAN_SU[r.trang_thai] || r.trang_thai,
        'Ghi chú': r.ghi_chu || '',
      })),
    )
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Nhan su')
    XLSX.writeFile(wb, `nhan-su-dieu-duong-${isoNgay()}.xlsx`)
  }

  const idTrangHienTai = hien.map((r) => r.id)
  const chonHet = idTrangHienTai.length > 0 && idTrangHienTai.every((id) => daChon.has(id))
  const doiChon = (id) =>
    setDaChon((s) => {
      const t = new Set(s)
      t.has(id) ? t.delete(id) : t.add(id)
      return t
    })

  const cols = [
    {
      // Cột tích chọn để cập nhật hàng loạt (chỉ có trên bảng desktop)
      key: '_chon',
      nhan: (
        <input
          type="checkbox"
          checked={chonHet}
          onChange={() => setDaChon(chonHet ? new Set() : new Set(idTrangHienTai))}
          title="Chọn toàn bộ danh sách"
          aria-label="Chọn toàn bộ danh sách"
        />
      ),
      sortable: false,
      timKiem: false,
      anMobile: true,
      width: 40,
      render: (r) => (
        <input
          type="checkbox"
          checked={daChon.has(r.id)}
          onChange={() => doiChon(r.id)}
          aria-label={`Chọn ${r.ho_ten}`}
        />
      ),
    },
    {
      key: 'avatar_url',
      nhan: '',
      sortable: false,
      timKiem: false,
      anMobile: true, // thẻ trên mobile đã gọn, bỏ cột ảnh cho đỡ rối
      width: 46,
      render: (r) => <Avatar url={r.avatar_url} ten={r.ho_ten} co={34} />,
    },
    {
      key: 'ho_ten',
      nhan: 'Họ và tên',
      render: (r) => (
        <>
          <button className="lien" onClick={() => setXem(r)} title="Xem hồ sơ">
            {r.ho_ten}
          </button>
          {r.so_dien_thoai && <div className="small muted">{r.so_dien_thoai}</div>}
        </>
      ),
    },
    { key: 'ten_don_vi', nhan: 'Đơn vị' },
    { key: 'ngay_sinh', nhan: 'Ngày sinh', render: (r) => ngay(r.ngay_sinh) || '—' },
    { key: 'trinh_do', nhan: 'Trình độ', render: (r) => TRINH_DO[r.trinh_do] || r.trinh_do || '—' },
    { key: 'chuc_danh', nhan: 'Chức danh', render: (r) => nhanChucDanh(r.chuc_danh) || '—' },
    {
      // Ba cột dưới đây đã có đủ trong hộp Hồ sơ nhân sự nên bảng desktop bỏ bớt
      // cho thoáng; thẻ trên mobile vẫn hiện trong phần chi tiết.
      key: 'loai',
      nhan: 'Đối tượng / loại',
      anDesktop: true,
      render: (r) => (
        <span className="nowrap">
          {r.doi_tuong && <Badge tone={r.doi_tuong === 'quan' ? 'brand' : 'info'}>{DOI_TUONG_NHAN_SU[r.doi_tuong]}</Badge>}{' '}
          {r.loai && (
            <Badge tone={r.loai === 'chinh_thuc' ? 'muted' : 'warn'}>{LOAI_NHAN_SU[r.loai]}</Badge>
          )}
          {!r.doi_tuong && !r.loai && <span className="muted">—</span>}
        </span>
      ),
    },
    { key: 'so_cchn', nhan: 'Số CCHN', anDesktop: true },
    {
      key: 'han_cchn',
      nhan: 'Hạn CCHN',
      anDesktop: true,
      render: (r) => {
        if (!r.han_cchn)
          return r.so_cchn ? (
            <Badge tone="ok">Vô thời hạn</Badge>
          ) : (
            <span className="muted">—</span>
          )
        const conLai = Math.round((new Date(r.han_cchn) - new Date()) / 86400000)
        const tone = conLai < 0 ? 'danger' : conLai <= nguongCCHN ? 'warn' : 'muted'
        return (
          <span className="nowrap">
            {ngay(r.han_cchn)} <Badge tone={tone}>{conLai < 0 ? 'Hết hạn' : `${conLai}n`}</Badge>
          </span>
        )
      },
    },
    {
      key: 'trang_thai',
      nhan: 'Trạng thái',
      render: (r) => (
        <Badge tone={r.trang_thai === 'dang_lam' ? 'ok' : 'muted'}>
          {TRANG_THAI_NHAN_SU[r.trang_thai]}
        </Badge>
      ),
    },
    {
      key: '_actions',
      nhan: '',
      sortable: false,
      timKiem: false,
      render: (r) => (
        <div className="btn-row" style={{ justifyContent: 'flex-end' }}>
          <button className="btn sm" onClick={() => setXem(r)} title="Xem hồ sơ">
            <Eye size={15} /> Xem
          </button>
          <button className="btn sm" onClick={() => setForm({ ...RONG, ...r })} title="Sửa hồ sơ">
            <Pencil size={15} /> Sửa
          </button>
          <button
            className="btn sm ghost icon"
            onClick={() => setChuyen(r)}
            title="Chuyển khoa"
            aria-label={`Chuyển khoa cho ${r.ho_ten}`}
          >
            <ArrowRightLeft size={15} />
          </button>
          <button
            className="btn sm ghost icon"
            onClick={() => setNhatKy(r)}
            title="Lịch sử thay đổi hồ sơ"
            aria-label={`Lịch sử thay đổi hồ sơ ${r.ho_ten}`}
          >
            <History size={15} />
          </button>
          <button className="btn sm" onClick={() => setXoa(r)} title="Xoá hồ sơ">
            <Trash2 size={15} style={{ color: 'var(--danger)' }} /> Xoá
          </button>
        </div>
      ),
    },
  ]

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Nhân sự điều dưỡng</h1>
          <p>
            {laDDTruong ? `Đơn vị: ${user.ten_don_vi}` : 'Toàn viện'} · {hien.length} hồ sơ
            {hien.length !== rows.length ? ` / ${rows.length}` : ''}
            {canhBaoCCHN > 0 && (
              <>
                {' · '}
                <span style={{ color: 'var(--warn)' }}>
                  <IdCard size={13} style={{ verticalAlign: -2 }} /> {canhBaoCCHN} CCHN sắp/đã hết hạn
                </span>
              </>
            )}
          </p>
        </div>
        <span className="spacer" />
        <div className="btn-row">
          <button className="btn only-desktop" onClick={xuatExcel} disabled={!rows.length}>
            <Download size={16} /> Xuất Excel
          </button>
          <button className="btn only-desktop" onClick={() => setMoImport(true)}>
            <Upload size={16} /> Import Excel
          </button>
          <button
            className="btn primary only-desktop"
            onClick={() => setForm({ ...RONG, don_vi_id: donViKhoa || '' })}
          >
            <Plus size={16} /> Thêm nhân sự
          </button>
        </div>
      </div>

      {daChon.size > 0 && (
        <div className="alert info mb" style={{ alignItems: 'center' }}>
          <span>
            Đã chọn <b>{daChon.size}</b> hồ sơ
          </span>
          <span className="spacer" style={{ flex: 1 }} />
          <button className="btn sm" onClick={() => setDaChon(new Set())}>
            Bỏ chọn
          </button>
          <button className="btn sm primary" onClick={() => setMoHangLoat(true)}>
            <PencilLine size={15} /> Cập nhật hàng loạt
          </button>
        </div>
      )}

      {/* Mobile (CSS .ns-loc): Tìm kiếm trên cùng → hàng Trạng thái + Thêm mới → Đơn vị. */}
      <div className="toolbar ns-loc">
        <Field label="Tìm kiếm">
          <div style={{ position: 'relative' }}>
            <Search
              size={15}
              style={{ position: 'absolute', left: 10, top: 10, color: 'var(--text-3)' }}
            />
            <input
              className="input"
              style={{ paddingLeft: 31, minWidth: 230 }}
              placeholder="Họ tên, số CCHN, số điện thoại…"
              value={tuKhoa}
              onChange={(e) => setTuKhoa(e.target.value)}
            />
          </div>
        </Field>
        {!laDDTruong && (
          <Field label="Đơn vị">
            <ChonTimKiem
              value={locDonVi}
              onChange={setLocDonVi}
              placeholder="Tất cả đơn vị"
              style={{ minWidth: 210 }}
              options={[
                { value: '', label: 'Tất cả đơn vị' },
                ...donVi.map((d) => ({ value: d.id, label: tenDonVi(d) })),
              ]}
            />
          </Field>
        )}
        <div className="ns-trang-thai">
          <Field label="Trạng thái">
            <ChonTimKiem
              value={locTrangThai}
              onChange={setLocTrangThai}
              options={[
                { value: 'dang_lam', label: 'Đang làm việc' },
                { value: 'nghi', label: 'Đã nghỉ' },
                { value: '', label: 'Tất cả' },
              ]}
            />
          </Field>
          <button
            className="btn primary only-mobile"
            onClick={() => setForm({ ...RONG, don_vi_id: donViKhoa || '' })}
          >
            <Plus size={16} /> Thêm mới
          </button>
        </div>
        {/* Bộ lọc Đối tượng / Trình độ / Loại — chỉ hiện trên desktop. */}
        <div className="only-desktop" style={{ display: 'contents' }}>
          <Field label="Đối tượng">
            <ChonTimKiem
              value={locDoiTuong}
              onChange={setLocDoiTuong}
              placeholder="Tất cả"
              options={[
                { value: '', label: 'Tất cả' },
                { value: TRONG, label: 'Chưa phân loại' },
                ...Object.entries(DOI_TUONG_NHAN_SU).map(([k, v]) => ({ value: k, label: v })),
              ]}
            />
          </Field>
          <Field label="Trình độ">
            <ChonTimKiem
              value={locTrinhDo}
              onChange={setLocTrinhDo}
              placeholder="Tất cả"
              options={[
                { value: '', label: 'Tất cả' },
                { value: TRONG, label: 'Chưa phân loại' },
                ...Object.entries(TRINH_DO).map(([k, v]) => ({ value: k, label: v })),
              ]}
            />
          </Field>
          <Field label="Loại nhân sự">
            <ChonTimKiem
              value={locLoai}
              onChange={setLocLoai}
              placeholder="Tất cả"
              options={[
                { value: '', label: 'Tất cả' },
                { value: TRONG, label: 'Chưa phân loại' },
                ...Object.entries(LOAI_NHAN_SU).map(([k, v]) => ({ value: k, label: v })),
              ]}
            />
          </Field>
        </div>
      </div>

      <ErrorBox error={error} />
      <Card tight>
        {isLoading ? <Loading /> : <DataTable cols={cols} rows={hien} tuKhoa={tuKhoa} emptyText="Chưa có hồ sơ nhân sự" />}
      </Card>

      {moHangLoat && (
        <CapNhatHangLoat
          soHoSo={daChon.size}
          dangLuu={hangLoatMut.isPending}
          onLuu={(data) => hangLoatMut.mutate(data)}
          onClose={() => setMoHangLoat(false)}
        />
      )}

      {chuyen && (
        <ChuyenKhoa
          nhanSu={chuyen}
          donVi={donVi}
          dangLuu={chuyenMut.isPending}
          onLuu={(donViMoi) => chuyenMut.mutate(donViMoi)}
          onClose={() => setChuyen(null)}
        />
      )}

      <ChiTietNhanSu
        nhanSu={xem}
        nguongCCHN={nguongCCHN}
        onSua={(n) => {
          setXem(null)
          setForm({ ...RONG, ...n })
        }}
        onClose={() => setXem(null)}
      />

      {nhatKy && <NhatKyNhanSu nhanSu={nhatKy} onClose={() => setNhatKy(null)} />}

      {form && (
        <FormNhanSu
          key={form.id ?? 'moi'}
          form={form}
          donVi={donVi}
          khoaDonVi={donViKhoa}
          onClose={() => setForm(null)}
          onSave={(data) => luuMut.mutate({ id: data.id || null, data })}
          dangLuu={luuMut.isPending}
        />
      )}

      <XacNhan
        open={Boolean(xoa)}
        danger
        title="Xoá hồ sơ nhân sự"
        message={
          laDDTruong
            ? `Xoá hồ sơ "${xoa?.ho_ten}"? Nếu người này đã có phiếu giám sát, hệ thống chỉ chuyển sang trạng thái "Đã nghỉ" để giữ lịch sử.`
            : `Xoá hồ sơ "${xoa?.ho_ten}"? Phiếu giám sát cũ vẫn giữ nguyên, tên người được giám sát được lưu lại dạng văn bản.`
        }
        okText="Xoá"
        onOk={() => xoaMut.mutate(xoa.id)}
        onCancel={() => setXoa(null)}
      />

      <ImportExcel
        open={moImport}
        onClose={() => setMoImport(false)}
        donVi={donVi}
        khoaDonVi={donViKhoa}
      />
    </>
  )
}

/** Ảnh đại diện tròn, chưa có ảnh thì hiện biểu tượng người. */
function FormNhanSu({ form, donVi, khoaDonVi, onClose, onSave, dangLuu }) {
  const [f, setF] = useState(form)
  const [dangTaiAnh, setDangTaiAnh] = useState(false)
  const [loiBDCT, setLoiBDCT] = useState('') // lỗi định dạng ô Bắt đầu công tác
  const dat = (k) => (e) => setF({ ...f, [k]: e.target.value })

  const laHocViec = f.loai === 'hoc_viec'
  const laThuViec = f.loai === 'thu_viec'
  const laHopDong = f.loai === 'chinh_thuc' && f.doi_tuong === 'ldhd'

  return (
    <Modal
      open
      title={form.id ? 'Sửa hồ sơ nhân sự' : 'Thêm nhân sự'}
      onClose={onClose}
      wide
      footer={
        <>
          <button className="btn" onClick={onClose}>
            <X size={16} /> Huỷ
          </button>
          <button
            className="btn primary"
            disabled={
              dangLuu || dangTaiAnh || Boolean(loiBDCT) || !f.ho_ten || (!khoaDonVi && !f.don_vi_id)
            }
            onClick={() => onSave(f)}
          >
            <Save size={16} /> {dangLuu ? 'Đang lưu…' : 'Lưu hồ sơ'}
          </button>
        </>
      }
    >
      <div className="form-grid">
        <div className="full">
          <ChonAvatar
            url={f.avatar_url}
            ten={f.ho_ten}
            onChange={(url) => setF({ ...f, avatar_url: url })}
            onBusy={setDangTaiAnh}
          />
        </div>

        <span className="form-sep">Thông tin chung</span>

        <Field label="Họ và tên" required>
          <input className="input" value={f.ho_ten} onChange={dat('ho_ten')} />
        </Field>
        <Field label="Đơn vị" required hint={khoaDonVi ? 'Khoá theo đơn vị của bạn' : undefined}>
          <ChonTimKiem
            value={khoaDonVi || f.don_vi_id || ''}
            onChange={(v) => setF({ ...f, don_vi_id: v })}
            disabled={Boolean(khoaDonVi)}
            placeholder="— Chọn đơn vị —"
            options={[
              { value: '', label: '— Chọn đơn vị —' },
              ...donVi.map((d) => ({ value: d.id, label: tenDonVi(d) })),
            ]}
          />
        </Field>
        <Field label="Giới tính">
          <select className="select" value={f.gioi_tinh || ''} onChange={dat('gioi_tinh')}>
            <option value="">—</option>
            <option value="Nam">Nam</option>
            <option value="Nữ">Nữ</option>
          </select>
        </Field>
        <Field label="Ngày sinh">
          <NhapNgay value={f.ngay_sinh || ''} onChange={(v) => setF({ ...f, ngay_sinh: v })} />
        </Field>
        <Field label="Trình độ">
          <select className="select" value={f.trinh_do || ''} onChange={dat('trinh_do')}>
            <option value="">—</option>
            {Object.entries(TRINH_DO).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Chức danh">
          <select className="select" value={f.chuc_danh || ''} onChange={dat('chuc_danh')}>
            <option value="">—</option>
            {Object.entries(CHUC_DANH).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Số điện thoại">
          <input
            type="tel"
            className="input"
            inputMode="tel"
            value={f.so_dien_thoai || ''}
            onChange={dat('so_dien_thoai')}
          />
        </Field>
        <Field label="Trạng thái">
          <select className="select" value={f.trang_thai} onChange={dat('trang_thai')}>
            {Object.entries(TRANG_THAI_NHAN_SU).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </Field>

        <span className="form-sep">Công tác</span>

        <Field
          label="Bắt đầu công tác"
          hint={loiBDCT || 'Gõ tháng/năm dạng mm/yyyy, ví dụ 06/2020'}
        >
          <ONhapThangNam
            value={f.bat_dau_cong_tac}
            onChange={(iso) => setF({ ...f, bat_dau_cong_tac: iso })}
            onLoi={setLoiBDCT}
          />
        </Field>
        <Field label="Đối tượng">
          <select className="select" value={f.doi_tuong || ''} onChange={dat('doi_tuong')}>
            <option value="">—</option>
            {Object.entries(DOI_TUONG_NHAN_SU).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Loại">
          <select className="select" value={f.loai || ''} onChange={dat('loai')}>
            <option value="">—</option>
            {Object.entries(LOAI_NHAN_SU).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </Field>
        <span />

        {laHocViec && (
          <>
            <Field label="Ngày bắt đầu học việc">
              <NhapNgay value={f.hoc_viec_tu || ''} onChange={(v) => setF({ ...f, hoc_viec_tu: v })} />
            </Field>
            <Field label="Ngày kết thúc học việc">
              <NhapNgay value={f.hoc_viec_den || ''} onChange={(v) => setF({ ...f, hoc_viec_den: v })} />
            </Field>
          </>
        )}

        {laThuViec && (
          <>
            <Field label="Ngày bắt đầu thử việc">
              <NhapNgay value={f.thu_viec_tu || ''} onChange={(v) => setF({ ...f, thu_viec_tu: v })} />
            </Field>
            <Field label="Ngày kết thúc thử việc">
              <NhapNgay value={f.thu_viec_den || ''} onChange={(v) => setF({ ...f, thu_viec_den: v })} />
            </Field>
          </>
        )}

        {laHopDong && (
          <>
            <Field label="Ngày ký hợp đồng">
              <NhapNgay value={f.hd_ky_ngay || ''} onChange={(v) => setF({ ...f, hd_ky_ngay: v })} />
            </Field>
            <Field label="Ngày hết hợp đồng" hint="Để trống nếu hợp đồng không xác định thời hạn">
              <NhapNgay value={f.hd_het_ngay || ''} onChange={(v) => setF({ ...f, hd_het_ngay: v })} />
            </Field>
          </>
        )}

        <span className="form-sep">Chứng chỉ hành nghề</span>

        <Field label="Số CCHN">
          <input className="input" value={f.so_cchn || ''} onChange={dat('so_cchn')} />
        </Field>
        <Field label="Ngày cấp CCHN">
          <NhapNgay value={f.ngay_cap_cchn || ''} onChange={(v) => setF({ ...f, ngay_cap_cchn: v })} />
        </Field>
        <Field label="Hạn CCHN" hint="Để trống nếu CCHN không thời hạn">
          <NhapNgay value={f.han_cchn || ''} onChange={(v) => setF({ ...f, han_cchn: v })} />
        </Field>
        <Field label="Phạm vi hành nghề">
          <input className="input" value={f.pham_vi_hanh_nghe || ''} onChange={dat('pham_vi_hanh_nghe')} />
        </Field>

        <Field label="Ghi chú" full>
          <textarea className="textarea" value={f.ghi_chu || ''} onChange={dat('ghi_chu')} />
        </Field>
      </div>
    </Modal>
  )
}

/**
 * Ô nhập tháng/năm gõ tay theo đúng dạng mm/yyyy (kho dữ liệu lưu 'YYYY-MM-01').
 * Tự chèn dấu "/" sau 2 chữ số đầu; sai định dạng thì báo lỗi và chặn lưu, để
 * không có hồ sơ nào lọt vào với mốc công tác nhập ẩu.
 */
function ONhapThangNam({ value, onChange, onLoi }) {
  const [txt, setTxt] = useState(thangNam(value))
  const [loi, setLoi] = useState(false)

  const doi = (raw) => {
    let v = raw.replace(/[^\d/]/g, '').slice(0, 7)
    if (/^\d{3}/.test(v)) v = `${v.slice(0, 2)}/${v.slice(2).replace('/', '')}` // tự chèn "/"
    setTxt(v)

    if (v === '') {
      setLoi(false)
      onLoi?.('')
      onChange('')
      return
    }
    const m = v.match(/^(0[1-9]|1[0-2])\/(\d{4})$/)
    if (m) {
      setLoi(false)
      onLoi?.('')
      onChange(`${m[2]}-${m[1]}-01`)
    } else {
      setLoi(true)
      onLoi?.('Sai định dạng — phải là mm/yyyy, ví dụ 06/2020')
      onChange('') // chưa hợp lệ thì không ghi giá trị nửa vời vào hồ sơ
    }
  }

  return (
    <input
      className={`input${loi ? ' loi' : ''}`}
      inputMode="numeric"
      placeholder="mm/yyyy"
      maxLength={7}
      value={txt}
      onChange={(e) => doi(e.target.value)}
      aria-invalid={loi}
      aria-label="Bắt đầu công tác (mm/yyyy)"
    />
  )
}
