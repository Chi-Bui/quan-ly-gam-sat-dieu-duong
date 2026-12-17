// src/modules/bao-cao/NghienCuuKhoaHoc.jsx
// 5e — Báo cáo nghiên cứu khoa học của đơn vị.
// Lọc theo KHOẢNG kỳ (từ tháng/năm → đến tháng/năm) của NGÀY BÁO CÁO, vì đề tài
// thường trải nhiều tháng nên xem theo một tháng đơn lẻ là thiếu.
// Trên mobile mỗi dòng thu về một thẻ gọn (ngày · đơn vị · trạng thái); chạm vào
// thẻ mở thẳng hộp xem chi tiết kèm nút Sửa/Xoá, không sổ tại chỗ.
// ĐD trưởng chỉ thấy và chỉ ghi được khoa mình (server chốt lại trong RPC).
import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  Plus, PencilLine, Trash2, Download, Check, X, FlaskConical, CircleDot, BadgeCheck,
} from 'lucide-react'
import { rpc } from '../../lib/api'
import { useAuth } from '../../auth/AuthContext'
import { useDonVi } from '../../lib/hooks'
import { Card, Field, Badge, Loading, ErrorBox, ChonKhoangKy, Stat } from '../../components/ui'
import DataTable from '../../components/DataTable'
import Modal, { XacNhan } from '../../components/Modal'
import ChonTimKiem from '../../components/ChonTimKiem'
import ChonNhanSu from '../../components/ChonNhanSu'
import NhapNgay from '../../components/NhapNgay'
import { useToast } from '../../components/ToastContext'
import { ngay, isoNgay, so, kyHienTai } from '../../lib/format'
import { TRANG_THAI_DE_TAI, MAU_TRANG_THAI_DE_TAI, CAP_DE_TAI, tenDonVi } from '../../lib/constants'

const RONG = {
  id: null,
  ngay_bao_cao: isoNgay(),
  don_vi_id: '',
  ten_de_tai: '',
  chu_nhiem: '',
  cap_thuc_hien: '',
  ngay_bat_dau: '',
  trang_thai: 'dang_ky',
  ngay_ket_thuc: '',
}

/** Mặc định: từ đầu năm nay đến tháng hiện tại. */
const khoangMacDinh = () => {
  const k = kyHienTai()
  return { tuThang: 1, tuNam: k.nam, denThang: k.thang, denNam: k.nam }
}

export default function NghienCuuKhoaHoc() {
  const { user, laDDTruong, laAdmin, chiXem, donViKhoa } = useAuth()
  const qc = useQueryClient()
  const toast = useToast()

  const [ky, setKy] = useState(khoangMacDinh)
  const [form, setForm] = useState(null)
  const [xoa, setXoa] = useState(null)
  const [xem, setXem] = useState(null) // đề tài đang mở xem chi tiết (mobile)

  const { data: donVi = [] } = useDonVi()

  const { data: rows = [], isPending: isLoading, error } = useQuery({
    queryKey: ['bao_cao_nckh', user.id, ky.tuThang, ky.tuNam, ky.denThang, ky.denNam],
    queryFn: () =>
      rpc('ds_bao_cao_nckh', {
        p_actor_id: user.id,
        p_tu_thang: ky.tuThang,
        p_tu_nam: ky.tuNam,
        p_den_thang: ky.denThang,
        p_den_nam: ky.denNam,
      }),
  })

  const luuMut = useMutation({
    mutationFn: (f) =>
      rpc('luu_bao_cao_nckh', {
        p_actor_id: user.id,
        p_id: f.id || null,
        p_data: {
          ngay_bao_cao: f.ngay_bao_cao,
          don_vi_id: f.don_vi_id ? String(f.don_vi_id) : '',
          ten_de_tai: f.ten_de_tai,
          chu_nhiem: f.chu_nhiem || '',
          cap_thuc_hien: f.cap_thuc_hien || '',
          ngay_bat_dau: f.ngay_bat_dau || '',
          trang_thai: f.trang_thai,
          ngay_ket_thuc: f.ngay_ket_thuc || '',
        },
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['bao_cao_nckh'] })
      qc.invalidateQueries({ queryKey: ['dem_bao_cao'] })
      toast.ok('Đã lưu báo cáo nghiên cứu khoa học')
      setForm(null)
    },
    onError: (e) => toast.loi(e),
  })

  const xoaMut = useMutation({
    mutationFn: (id) => rpc('xoa_bao_cao_nckh', { p_actor_id: user.id, p_id: id }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['bao_cao_nckh'] })
      qc.invalidateQueries({ queryKey: ['dem_bao_cao'] })
      toast.ok('Đã xoá báo cáo')
      setXoa(null)
    },
    onError: (e) => toast.loi(e),
  })

  const tong = {
    de_tai: rows.length,
    dang_thuc_hien: rows.filter((r) => r.trang_thai === 'dang_thuc_hien').length,
    nghiem_thu: rows.filter((r) => r.trang_thai === 'nghiem_thu').length,
  }

  const nhanKy = `${ky.tuThang}/${ky.tuNam} – ${ky.denThang}/${ky.denNam}`

  const moSua = (r) =>
    setForm({
      ...RONG,
      ...r,
      ngay_bao_cao: isoNgay(r.ngay_bao_cao),
      ngay_bat_dau: r.ngay_bat_dau ? isoNgay(r.ngay_bat_dau) : '',
      ngay_ket_thuc: r.ngay_ket_thuc ? isoNgay(r.ngay_ket_thuc) : '',
      chu_nhiem: r.chu_nhiem || '',
      cap_thuc_hien: r.cap_thuc_hien || '',
    })

  const xuatExcel = async () => {
    const XLSX = await import('xlsx')
    const ws = XLSX.utils.json_to_sheet(
      rows.map((r) => ({
        'Ngày báo cáo': ngay(r.ngay_bao_cao),
        'Người báo cáo': r.nguoi_bao_cao || '',
        'Đơn vị/khoa': r.ten_don_vi || '',
        'Tên đề tài': r.ten_de_tai || '',
        'Chủ nhiệm đề tài': r.chu_nhiem || '',
        'Cấp thực hiện': CAP_DE_TAI[r.cap_thuc_hien] || r.cap_thuc_hien || '',
        'Ngày bắt đầu': r.ngay_bat_dau ? ngay(r.ngay_bat_dau) : '',
        'Trạng thái': TRANG_THAI_DE_TAI[r.trang_thai] || r.trang_thai || '',
        'Ngày kết thúc': r.ngay_ket_thuc ? ngay(r.ngay_ket_thuc) : '',
      })),
    )
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Nghien cuu khoa hoc')
    XLSX.writeFile(wb, `nghien-cuu-khoa-hoc-${ky.tuThang}-${ky.tuNam}-den-${ky.denThang}-${ky.denNam}.xlsx`)
  }

  // Thẻ mobile chỉ giữ 3 ô: ngày báo cáo (tiêu đề) · đơn vị · trạng thái.
  // Các cột còn lại đánh anMobile — vẫn tìm kiếm được, chỉ không hiện trên thẻ.
  const cols = [
    { key: 'ngay_bao_cao', nhan: 'Ngày báo cáo', width: '9%', render: (r) => ngay(r.ngay_bao_cao) },
    {
      key: 'nguoi_bao_cao',
      nhan: 'Người báo cáo',
      width: '12%',
      anMobile: true,
      render: (r) => r.nguoi_bao_cao || '—',
    },
    {
      key: 'ten_don_vi',
      nhan: 'Đơn vị/khoa',
      width: '14%',
      timKiemThem: ['ma_don_vi'],
      render: (r) => (
        <>
          <b>{r.ten_don_vi}</b>
          <div className="small muted">{r.ma_don_vi}</div>
        </>
      ),
    },
    {
      key: 'ten_de_tai',
      nhan: 'Tên đề tài',
      width: '21%',
      anMobile: true,
      render: (r) => <b>{r.ten_de_tai}</b>,
    },
    {
      key: 'chu_nhiem',
      nhan: 'Chủ nhiệm đề tài',
      width: '12%',
      anMobile: true,
      render: (r) => r.chu_nhiem || '—',
    },
    {
      key: 'cap_thuc_hien',
      nhan: 'Cấp thực hiện',
      width: '9%',
      anMobile: true,
      render: (r) => CAP_DE_TAI[r.cap_thuc_hien] || r.cap_thuc_hien || '—',
    },
    {
      key: 'ngay_bat_dau',
      nhan: 'Ngày bắt đầu',
      width: '9%',
      anMobile: true,
      render: (r) => (r.ngay_bat_dau ? ngay(r.ngay_bat_dau) : '—'),
    },
    {
      key: 'trang_thai',
      nhan: 'Trạng thái',
      width: '10%',
      render: (r) => (
        <Badge tone={MAU_TRANG_THAI_DE_TAI[r.trang_thai] || 'muted'}>
          {TRANG_THAI_DE_TAI[r.trang_thai] || r.trang_thai || '—'}
        </Badge>
      ),
    },
    {
      key: 'ngay_ket_thuc',
      nhan: 'Ngày kết thúc',
      width: '9%',
      anMobile: true,
      render: (r) => (r.ngay_ket_thuc ? ngay(r.ngay_ket_thuc) : '—'),
    },
    ...(chiXem
      ? []
      : [
          {
            key: '_actions',
            nhan: '',
            sortable: false,
            timKiem: false,
            anMobile: true, // trên mobile thao tác nằm trong hộp xem chi tiết
            render: (r) =>
              // Chỉ người tạo báo cáo hoặc admin mới sửa/xoá được.
              laAdmin || r.nguoi_bao_cao_id === user.id ? (
                <div className="btn-row" style={{ justifyContent: 'flex-end' }}>
                  <button className="btn sm" onClick={() => moSua(r)}>
                    <PencilLine size={15} /> Sửa
                  </button>
                  <button className="btn sm danger" onClick={() => setXoa(r)}>
                    <Trash2 size={15} /> Xoá
                  </button>
                </div>
              ) : null,
          },
        ]),
  ]

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Báo cáo nghiên cứu khoa học</h1>
          <p>
            {laDDTruong ? `Khoa: ${user.ten_don_vi}` : 'Toàn viện'} · Kỳ {nhanKy} · {tong.de_tai} đề
            tài
          </p>
        </div>
        <span className="spacer" />
        <div className="btn-row">
          <button className="btn" onClick={xuatExcel} disabled={!rows.length}>
            <Download size={16} /> Xuất Excel
          </button>
          {!chiXem && (
            <button
              className="btn primary"
              onClick={() => setForm({ ...RONG, don_vi_id: donViKhoa || '' })}
            >
              <Plus size={16} /> Thêm đề tài
            </button>
          )}
        </div>
      </div>

      <div className="toolbar">
        <ChonKhoangKy value={ky} onChange={setKy} />
      </div>

      <div className="grid c3 luon-ngang mb">
        <Stat icon={FlaskConical} label="Đề tài trong kỳ" value={so(tong.de_tai)} tone="brand" />
        <Stat icon={CircleDot} label="Đang thực hiện" value={so(tong.dang_thuc_hien)} tone="warn" />
        <Stat icon={BadgeCheck} label="Đã nghiệm thu" value={so(tong.nghiem_thu)} tone="ok" />
      </div>

      <ErrorBox error={error} />
      <Card tight>
        {isLoading ? (
          <Loading />
        ) : (
          <DataTable
            cols={cols}
            rows={rows}
            onChonDong={setXem}
            emptyText="Chưa có đề tài nào trong khoảng thời gian này"
          />
        )}
      </Card>

      {xem && (
        <ChiTietDeTai
          dt={xem}
          onSua={
            chiXem || !(laAdmin || xem.nguoi_bao_cao_id === user.id)
              ? null
              : () => {
                  setXem(null)
                  moSua(xem)
                }
          }
          onXoa={
            chiXem || !(laAdmin || xem.nguoi_bao_cao_id === user.id)
              ? null
              : () => {
                  setXem(null)
                  setXoa(xem)
                }
          }
          onClose={() => setXem(null)}
        />
      )}

      {form && (
        <FormNghienCuu
          form={form}
          donVi={donVi}
          khoaCuaToi={laDDTruong ? donViKhoa : null}
          nguoiBaoCao={user.ho_ten}
          dangLuu={luuMut.isPending}
          onLuu={(f) => luuMut.mutate(f)}
          onClose={() => setForm(null)}
        />
      )}

      <XacNhan
        open={Boolean(xoa)}
        danger
        title="Xoá báo cáo đề tài"
        okText="Xoá"
        message={
          <>
            Xoá đề tài <b>{xoa?.ten_de_tai}</b> của {xoa?.ten_don_vi}? Thao tác này không hoàn tác
            được.
          </>
        }
        onOk={() => xoaMut.mutate(xoa.id)}
        onCancel={() => setXoa(null)}
      />
    </>
  )
}

/* ─────────────── Xem chi tiết một đề tài ─────────────── */

function Dong({ nhan, children }) {
  return (
    <>
      <span className="bcn-nhan">{nhan}</span>
      <span className="bcn-gt">{children}</span>
    </>
  )
}

function ChiTietDeTai({ dt, onSua, onXoa, onClose }) {
  return (
    <Modal
      open
      title="Chi tiết đề tài"
      onClose={onClose}
      footer={
        <>
          {onXoa && (
            <button className="btn danger" onClick={onXoa}>
              <Trash2 size={16} /> Xoá
            </button>
          )}
          {onSua && (
            <button className="btn" onClick={onSua}>
              <PencilLine size={16} /> Sửa
            </button>
          )}
          <button className="btn primary" onClick={onClose}>
            <X size={16} /> Đóng
          </button>
        </>
      }
    >
      <div className="bcn-ct">
        <span className="bcn-muc">Thông tin báo cáo</span>
        <Dong nhan="Ngày báo cáo">{ngay(dt.ngay_bao_cao)}</Dong>
        <Dong nhan="Người báo cáo">{dt.nguoi_bao_cao || '—'}</Dong>
        <Dong nhan="Đơn vị/khoa">
          {dt.ten_don_vi} {dt.ma_don_vi ? `(${dt.ma_don_vi})` : ''}
        </Dong>

        <span className="bcn-muc">Đề tài</span>
        <Dong nhan="Tên đề tài">{dt.ten_de_tai}</Dong>
        <Dong nhan="Chủ nhiệm đề tài">{dt.chu_nhiem || '—'}</Dong>
        <Dong nhan="Cấp thực hiện">{CAP_DE_TAI[dt.cap_thuc_hien] || dt.cap_thuc_hien || '—'}</Dong>
        <Dong nhan="Ngày bắt đầu">{dt.ngay_bat_dau ? ngay(dt.ngay_bat_dau) : '—'}</Dong>
        <Dong nhan="Trạng thái">
          <Badge tone={MAU_TRANG_THAI_DE_TAI[dt.trang_thai] || 'muted'}>
            {TRANG_THAI_DE_TAI[dt.trang_thai] || dt.trang_thai || '—'}
          </Badge>
        </Dong>
        <Dong nhan="Ngày kết thúc">{dt.ngay_ket_thuc ? ngay(dt.ngay_ket_thuc) : '—'}</Dong>
      </div>
    </Modal>
  )
}

/* ─────────────── Biểu mẫu nhập ─────────────── */

function FormNghienCuu({ form, donVi, khoaCuaToi, nguoiBaoCao, dangLuu, onLuu, onClose }) {
  const [f, setF] = useState(form)
  const dat = (k) => (e) => setF({ ...f, [k]: e.target.value })

  // Cùng luật với RPC luu_bao_cao_nckh để người dùng thấy lỗi ngay, không phải chờ server.
  const saiNgay = Boolean(f.ngay_bat_dau && f.ngay_ket_thuc && f.ngay_ket_thuc < f.ngay_bat_dau)
  const thieu = !f.ten_de_tai.trim() || !f.don_vi_id || saiNgay

  return (
    <Modal
      open
      wide
      title={f.id ? 'Sửa báo cáo đề tài' : 'Thêm đề tài nghiên cứu khoa học'}
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose}>
            Huỷ
          </button>
          <button className="btn primary" disabled={thieu || dangLuu} onClick={() => onLuu(f)}>
            <Check size={16} /> {dangLuu ? 'Đang lưu…' : 'Lưu báo cáo'}
          </button>
        </>
      }
    >
      <div className="form-grid">
        <Field label="Ngày báo cáo" required>
          <NhapNgay value={f.ngay_bao_cao} onChange={(v) => setF({ ...f, ngay_bao_cao: v })} />
        </Field>

        <Field label="Người báo cáo" hint="Tự lấy theo tài khoản đăng nhập">
          <input className="input" value={nguoiBaoCao} disabled />
        </Field>

        <Field
          label="Đơn vị/khoa"
          required
          hint={khoaCuaToi ? 'Khoá theo đơn vị của bạn' : 'Chọn khoa chủ trì đề tài'}
        >
          <ChonTimKiem
            value={f.don_vi_id}
            onChange={(v) => setF({ ...f, don_vi_id: v })}
            disabled={Boolean(khoaCuaToi)}
            placeholder="— Chọn khoa —"
            options={[
              { value: '', label: '— Chọn khoa —' },
              ...donVi.map((d) => ({ value: d.id, label: tenDonVi(d) })),
            ]}
          />
        </Field>

        <Field label="Chủ nhiệm đề tài">
          <ChonNhanSu
            donViId={f.don_vi_id}
            value={f.chu_nhiem || ''}
            onChange={(v) => setF({ ...f, chu_nhiem: v })}
          />
        </Field>

        <Field label="Cấp thực hiện">
          <ChonTimKiem
            value={f.cap_thuc_hien || ''}
            onChange={(v) => setF({ ...f, cap_thuc_hien: v })}
            placeholder="— Chọn cấp —"
            options={[
              { value: '', label: '— Chưa chọn —' },
              ...Object.entries(CAP_DE_TAI).map(([value, label]) => ({ value, label })),
            ]}
          />
        </Field>

        <Field label="Tên đề tài" required full>
          <textarea className="textarea" value={f.ten_de_tai} onChange={dat('ten_de_tai')} />
        </Field>

        <Field label="Ngày bắt đầu">
          <NhapNgay value={f.ngay_bat_dau || ''} onChange={(v) => setF({ ...f, ngay_bat_dau: v })} />
        </Field>

        <Field label="Trạng thái" required>
          <ChonTimKiem
            value={f.trang_thai}
            onChange={(v) => setF({ ...f, trang_thai: v })}
            options={Object.entries(TRANG_THAI_DE_TAI).map(([value, label]) => ({ value, label }))}
          />
        </Field>

        <Field label="Ngày kết thúc" hint="Để trống nếu đề tài chưa kết thúc">
          <NhapNgay
            className={`input${saiNgay ? ' loi' : ''}`}
            value={f.ngay_ket_thuc || ''}
            onChange={(v) => setF({ ...f, ngay_ket_thuc: v })}
          />
        </Field>
      </div>

      {saiNgay && (
        <div className="alert warn mt">
          <span>Ngày kết thúc đang trước ngày bắt đầu — kiểm tra lại hai mốc thời gian.</span>
        </div>
      )}
    </Modal>
  )
}
