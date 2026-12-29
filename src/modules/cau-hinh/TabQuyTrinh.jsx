
// src/modules/cau-hinh/TabQuyTrinh.jsx — thư viện quy trình kỹ thuật + soạn bảng kiểm.
// Hỗ trợ 2 bộ phận: Phòng Điều dưỡng và Kiểm soát nhiễm khuẩn.
// Bảng kiểm hỗ trợ dạng phẳng và dạng có nhóm.
// Dòng nhóm KHÔNG được chấm; tổng điểm các mục LÁ phải bằng tổng điểm chuẩn.
import { useState, useEffect, useMemo } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus, Pencil, Trash2, ListChecks, GripVertical, AlertTriangle, Check } from 'lucide-react'
import { rpc, layBangKiem } from '../../lib/api'
import { useAuth } from '../../auth/AuthContext'
import { useQuyTrinh } from '../../lib/hooks'
import { Card, Field, Badge, Loading, ErrorBox, Empty } from '../../components/ui'
import DataTable from '../../components/DataTable'
import Modal, { XacNhan } from '../../components/Modal'
import { useToast } from '../../components/ToastContext'
import { diem } from '../../lib/format'

const BO_PHAN = {
  dieu_duong: 'Phòng Điều dưỡng',
  ksnk: 'Kiểm soát nhiễm khuẩn',
}

const RONG_QT = {
  ma: '',
  ten: '',
  nhom: '',
  bo_phan_giam_sat: 'dieu_duong',
  tong_diem_chuan: 10,
  kieu_danh_gia: 'diem',
  active: true,
}

const RONG_MUC = {
  ma_muc: '',
  noi_dung: '',
  diem_toi_da: 1,
  la_nhom: false,
  la_muc_quan_trong: false,
}

export default function TabQuyTrinh() {
  const { user } = useAuth()
  const qc = useQueryClient()
  const toast = useToast()
  const { data: rows = [], isPending: isLoading, error } = useQuyTrinh(false)

  const [form, setForm] = useState(null)
  const [xoa, setXoa] = useState(null)
  const [bangKiemCua, setBangKiemCua] = useState(null)
  const [tuKhoa, setTuKhoa] = useState('')

  const luuMut = useMutation({
    mutationFn: (f) =>
      rpc('luu_quy_trinh', {
        p_actor_id: user.id,
        p_id: f.id || null,
        p_ma: f.ma,
        p_ten: f.ten,
        p_nhom: f.nhom || null,
        p_bo_phan_giam_sat: f.bo_phan_giam_sat || 'dieu_duong',
        p_tong_diem_chuan: Number(f.tong_diem_chuan) || 10,
        p_kieu_danh_gia: f.kieu_danh_gia || 'diem',
        p_active: f.active,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['quy_trinh'] })
      toast.ok('Đã lưu quy trình')
      setForm(null)
    },
    onError: (e) => toast.loi(e),
  })

  const xoaMut = useMutation({
    mutationFn: (id) => rpc('xoa_quy_trinh', { p_actor_id: user.id, p_id: id }),
    onSuccess: (kq) => {
      qc.invalidateQueries({ queryKey: ['quy_trinh'] })
      toast.ok(
        kq === 'da_an'
          ? 'Quy trình đã có phiếu giám sát — chỉ ẩn đi để giữ lịch sử'
          : 'Đã xoá quy trình',
      )
      setXoa(null)
    },
    onError: (e) => toast.loi(e),
  })

  const cols = [
    {
      key: 'ma',
      nhan: 'Mã',
      width: 80,
      render: (r) => <code>{r.ma || '—'}</code>,
    },
    {
      key: 'ten',
      nhan: 'Tên quy trình',
      render: (r) => <b>{r.ten}</b>,
    },
    {
      key: 'bo_phan_giam_sat',
      nhan: 'Bộ phận giám sát',
      render: (r) => (
        <Badge tone={r.bo_phan_giam_sat === 'ksnk' ? 'info' : 'muted'}>
          {BO_PHAN[r.bo_phan_giam_sat] || BO_PHAN.dieu_duong}
        </Badge>
      ),
    },
    {
      key: 'nhom',
      nhan: 'Nhóm kỹ thuật',
    },
    {
      key: 'tong_diem_chuan',
      nhan: 'Thang điểm',
      num: true,
      render: (r) =>
        r.kieu_danh_gia === 'ti_le_dat'
          ? '% mục đạt'
          : diem(r.tong_diem_chuan),
    },
    {
      key: 'active',
      nhan: 'Trạng thái',
      render: (r) => (
        <Badge tone={r.active ? 'ok' : 'muted'}>
          {r.active ? 'Đang dùng' : 'Đã ẩn'}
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
          <button
            className="btn sm"
            onClick={() => setBangKiemCua(r)}
            title="Soạn bảng kiểm"
          >
            <ListChecks size={14} /> Bảng kiểm
          </button>
          <button
            className="btn sm ghost icon"
            onClick={() =>
              setForm({
                ...RONG_QT,
                ...r,
                bo_phan_giam_sat: r.bo_phan_giam_sat || 'dieu_duong',
              })
            }
            title="Sửa"
          >
            <Pencil size={15} />
          </button>
          <button
            className="btn sm ghost icon"
            onClick={() => setXoa(r)}
            title="Xoá"
          >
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
          <input
            className="input"
            style={{ minWidth: 250 }}
            placeholder="Tên quy trình, mã, nhóm, bộ phận…"
            value={tuKhoa}
            onChange={(e) => setTuKhoa(e.target.value)}
          />
        </Field>

        <span className="spacer" style={{ flex: 1 }} />

        <button
          className="btn primary"
          onClick={() => setForm({ ...RONG_QT })}
        >
          <Plus size={16} /> Thêm quy trình
        </button>
      </div>

      <ErrorBox error={error} />

      <Card tight>
        {isLoading ? (
          <Loading />
        ) : (
          <DataTable
            cols={cols}
            rows={rows}
            tuKhoa={tuKhoa}
            emptyText="Chưa có quy trình nào — chạy file seed để nạp quy trình mẫu."
          />
        )}
      </Card>

      {form && (
        <Modal
          open
          title={form.id ? 'Sửa quy trình' : 'Thêm quy trình'}
          onClose={() => setForm(null)}
          footer={
            <>
              <button className="btn" onClick={() => setForm(null)}>
                Huỷ
              </button>
              <button
                className="btn primary"
                disabled={!form.ten || !form.ma || luuMut.isPending}
                onClick={() => luuMut.mutate(form)}
              >
                {luuMut.isPending ? 'Đang lưu…' : 'Lưu'}
              </button>
            </>
          }
        >
          <div className="form-grid">
            <Field label="Bộ phận giám sát" required full>
              <select
                className="select"
                value={form.bo_phan_giam_sat || 'dieu_duong'}
                onChange={(e) =>
                  setForm({
                    ...form,
                    bo_phan_giam_sat: e.target.value,
                  })
                }
              >
                <option value="dieu_duong">Phòng Điều dưỡng</option>
                <option value="ksnk">Kiểm soát nhiễm khuẩn</option>
              </select>
            </Field>

            <Field label="Mã quy trình" hint="Ví dụ QT12">
              <input
                className="input"
                value={form.ma || ''}
                onChange={(e) =>
                  setForm({ ...form, ma: e.target.value })
                }
              />
            </Field>

            <Field
              label="Nhóm kỹ thuật"
              hint="Tiêm truyền, Chăm sóc, Cấp cứu…"
            >
              <input
                className="input"
                value={form.nhom || ''}
                onChange={(e) =>
                  setForm({ ...form, nhom: e.target.value })
                }
              />
            </Field>

            <Field label="Tên quy trình" required full>
              <input
                className="input"
                value={form.ten || ''}
                onChange={(e) =>
                  setForm({ ...form, ten: e.target.value })
                }
              />
            </Field>

            <Field label="Cách đánh giá">
              <select
                className="select"
                value={form.kieu_danh_gia || 'diem'}
                onChange={(e) =>
                  setForm({
                    ...form,
                    kieu_danh_gia: e.target.value,
                  })
                }
              >
                <option value="diem">
                  Chấm điểm — kết quả Đạt/Không đạt theo ngưỡng
                </option>
                <option value="ti_le_dat">
                  Đạt/Không đạt từng mục — kết quả = % số mục đạt
                </option>
              </select>
            </Field>

            <Field
              label="Thang điểm chuẩn"
              hint="Bảng kiểm bệnh viện thường dùng thang 10"
            >
              <input
                type="number"
                step="0.5"
                className="input"
                value={form.tong_diem_chuan ?? 10}
                onChange={(e) =>
                  setForm({
                    ...form,
                    tong_diem_chuan: e.target.value,
                  })
                }
              />
            </Field>

            <Field label="Trạng thái">
              <select
                className="select"
                value={form.active ? '1' : '0'}
                onChange={(e) =>
                  setForm({
                    ...form,
                    active: e.target.value === '1',
                  })
                }
              >
                <option value="1">Đang dùng</option>
                <option value="0">Đã ẩn</option>
              </select>
            </Field>
          </div>
        </Modal>
      )}

      {bangKiemCua && (
        <SoanBangKiem
          quyTrinh={bangKiemCua}
          onClose={() => setBangKiemCua(null)}
        />
      )}

      <XacNhan
        open={Boolean(xoa)}
        danger
        title="Xoá quy trình"
        message={`Xoá quy trình "${xoa?.ten}"? Nếu đã có phiếu giám sát, hệ thống chỉ ẩn quy trình để không làm hỏng số liệu cũ.`}
        okText="Xoá"
        onOk={() => xoaMut.mutate(xoa.id)}
        onCancel={() => setXoa(null)}
      />
    </>
  )
}

function SoanBangKiem({ quyTrinh, onClose }) {
  const { user } = useAuth()
  const qc = useQueryClient()
  const toast = useToast()
  const [muc, setMuc] = useState([])

  const { data, isPending: isLoading } = useQuery({
    queryKey: ['bang_kiem_soan', quyTrinh.id],
    queryFn: () => layBangKiem(quyTrinh.id),
  })

  useEffect(() => {
    if (data) setMuc(data.map((m) => ({ ...m })))
  }, [data])

  const tongLa = useMemo(
    () =>
      muc
        .filter((m) => !m.la_nhom)
        .reduce((s, m) => s + Number(m.diem_toi_da || 0), 0),
    [muc],
  )

  const chuan = Number(quyTrinh.tong_diem_chuan || 10)
  const lech = Math.abs(tongLa - chuan) > 0.001

  const luuMut = useMutation({
    mutationFn: () =>
      rpc('luu_bang_kiem', {
        p_actor_id: user.id,
        p_quy_trinh_id: quyTrinh.id,
        p_muc: muc.map((m, i) => ({
          ma_muc: m.ma_muc || String(i + 1),
          thu_tu: i + 1,
          noi_dung: m.noi_dung,
          diem_toi_da: Number(m.diem_toi_da) || 0,
          la_nhom: Boolean(m.la_nhom),
          la_muc_quan_trong: Boolean(m.la_muc_quan_trong),
        })),
      }),
    onSuccess: (n) => {
      qc.invalidateQueries({ queryKey: ['bang_kiem'] })
      qc.invalidateQueries({ queryKey: ['bang_kiem_soan'] })
      toast.ok(`Đã lưu bảng kiểm (${n} mục)`)
      onClose()
    },
    onError: (e) => toast.loi(e),
  })

  const them = (laNhom) =>
    setMuc([
      ...muc,
      { ...RONG_MUC, la_nhom: laNhom, _moi: true },
    ])

  const sua = (i, patch) =>
    setMuc(
      muc.map((m, j) => (i === j ? { ...m, ...patch } : m)),
    )

  const bo = (i) =>
    setMuc(muc.filter((_, j) => j !== i))

  const doiCho = (i, huong) => {
    const j = i + huong
    if (j < 0 || j >= muc.length) return

    const a = [...muc]
    ;[a[i], a[j]] = [a[j], a[i]]
    setMuc(a)
  }

  return (
    <Modal
      open
      wide
      title={`Bảng kiểm — ${quyTrinh.ten}`}
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose}>
            Huỷ
          </button>
          <button
            className="btn primary"
            disabled={luuMut.isPending || !muc.length}
            onClick={() => luuMut.mutate()}
          >
            {luuMut.isPending ? 'Đang lưu…' : 'Lưu bảng kiểm'}
          </button>
        </>
      }
    >
      <div className={`alert ${lech ? 'warn' : 'ok'} mb`}>
        {lech ? (
          <AlertTriangle size={17} />
        ) : (
          <Check size={17} />
        )}
        <span>
          Tổng điểm các mục lá: <b>{diem(tongLa)}</b> / thang chuẩn{' '}
          <b>{diem(chuan)}</b>.{' '}
          {lech
            ? 'Chưa khớp — chỉnh lại điểm trước khi lưu để phiếu giám sát tính đúng.'
            : 'Khớp thang điểm chuẩn.'}{' '}
          Dòng nhóm chỉ hiển thị điểm cộng dồn, KHÔNG được chấm.
        </span>
      </div>

      <div className="btn-row mb">
        <button className="btn sm" onClick={() => them(true)}>
          <Plus size={14} /> Thêm dòng nhóm
        </button>
        <button
          className="btn sm primary"
          onClick={() => them(false)}
        >
          <Plus size={14} /> Thêm mục chấm
        </button>
      </div>

      {isLoading ? (
        <Loading />
      ) : !muc.length ? (
        <Empty text="Bảng kiểm đang trống — thêm mục ở trên" />
      ) : (
        <div
          className="table-wrap"
          style={{ maxHeight: 460, overflowY: 'auto' }}
        >
          <table className="tbl">
            <thead>
              <tr>
                <th style={{ width: 60 }}>Thứ tự</th>
                <th style={{ width: 76 }}>Mã mục</th>
                <th>Nội dung</th>
                <th style={{ width: 84 }} className="num">
                  Điểm
                </th>
                <th style={{ width: 78 }}>Nhóm</th>
                <th style={{ width: 92 }}>Quan trọng</th>
                <th style={{ width: 44 }} />
              </tr>
            </thead>
            <tbody>
              {muc.map((m, i) => (
                <tr
                  key={i}
                  className={m.la_nhom ? 'row-nhom' : ''}
                >
                  <td>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 2,
                      }}
                    >
                      <GripVertical size={13} className="muted" />
                      <button
                        className="btn sm ghost icon"
                        onClick={() => doiCho(i, -1)}
                        disabled={i === 0}
                        aria-label="Lên"
                      >
                        ↑
                      </button>
                      <button
                        className="btn sm ghost icon"
                        onClick={() => doiCho(i, 1)}
                        disabled={i === muc.length - 1}
                        aria-label="Xuống"
                      >
                        ↓
                      </button>
                    </div>
                  </td>

                  <td>
                    <input
                      className="input"
                      style={{ padding: '4px 7px' }}
                      value={m.ma_muc || ''}
                      placeholder={m.la_nhom ? '1' : '1.1'}
                      onChange={(e) =>
                        sua(i, { ma_muc: e.target.value })
                      }
                    />
                  </td>

                  <td>
                    <textarea
                      className="textarea"
                      style={{
                        minHeight: 38,
                        padding: '5px 8px',
                      }}
                      value={m.noi_dung || ''}
                      onChange={(e) =>
                        sua(i, { noi_dung: e.target.value })
                      }
                    />
                  </td>

                  <td>
                    <input
                      type="number"
                      step="0.5"
                      min="0"
                      className="input"
                      style={{
                        padding: '4px 7px',
                        textAlign: 'right',
                      }}
                      value={m.diem_toi_da}
                      onChange={(e) =>
                        sua(i, { diem_toi_da: e.target.value })
                      }
                    />
                  </td>

                  <td style={{ textAlign: 'center' }}>
                    <input
                      type="checkbox"
                      checked={Boolean(m.la_nhom)}
                      onChange={(e) =>
                        sua(i, {
                          la_nhom: e.target.checked,
                          la_muc_quan_trong: false,
                        })
                      }
                    />
                  </td>

                  <td style={{ textAlign: 'center' }}>
                    <input
                      type="checkbox"
                      disabled={m.la_nhom}
                      checked={Boolean(m.la_muc_quan_trong)}
                      onChange={(e) =>
                        sua(i, {
                          la_muc_quan_trong: e.target.checked,
                        })
                      }
                    />
                  </td>

                  <td>
                    <button
                      className="btn sm ghost icon"
                      onClick={() => bo(i)}
                      aria-label="Xoá dòng"
                    >
                      <Trash2
                        size={14}
                        style={{ color: 'var(--danger)' }}
                      />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Modal>
  )
}
