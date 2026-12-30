// src/modules/giam-sat/DanhSachGiamSat.jsx — danh sách giám sát gộp chung:
// hai loại giám sát cùng một chỗ, phân biệt bằng cột "Loại":
//   · quy_trinh   → giám sát quy trình kỹ thuật (gồm cả quy trình vệ sinh tay 6 bước)
//   · co_hoi_vst  → tuân thủ 5 thời điểm vệ sinh tay (cơ hội VST)
import { useState, useMemo } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  Plus, Pencil, Trash2, BarChart3, Search, Download, Eye, ClipboardCheck, Droplets,
} from 'lucide-react'
import { rpc } from '../../lib/api'
import { useAuth } from '../../auth/AuthContext'
import { useDonVi, useQuyTrinh, useCaiDat } from '../../lib/hooks'
import { Card, Field, Badge, Loading, ErrorBox, TiLeBar } from '../../components/ui'
import DataTable from '../../components/DataTable'
import ChonTimKiem from '../../components/ChonTimKiem'
import Modal, { XacNhan } from '../../components/Modal'
import { useToast } from '../../components/ToastContext'
import { ngay, ngayGio, diem, so, phanTram, DANH_SACH_THANG, DANH_SACH_NAM } from '../../lib/format'
import { CAP_GIAM_SAT, MAU_CAP_GIAM_SAT, tenDonVi } from '../../lib/constants'
import { DOI_TUONG_VST } from '../../../chung/ve-sinh-tay.js'

// Ba loại hiển thị trên bộ lọc nhanh. tNgan = nhãn rút gọn dùng trên mobile.
const LOAI = [
  { v: '', t: 'Tất cả', tNgan: 'Tất cả' },
  { v: 'dieu_duong', t: 'Quy trình kỹ thuật', tNgan: 'Quy trình kỹ thuật' },
  { v: 'ksnk', t: 'Kiểm soát nhiễm khuẩn', tNgan: 'KSNK' },
  { v: 'co_hoi_vst', t: 'Cơ hội VST (5 thời điểm)', tNgan: 'Cơ hội VST' },
]
export default function DanhSachGiamSat() {
  const { user, laDDTruong, laAdmin } = useAuth()
  const nav = useNavigate()
  const qc = useQueryClient()
  const toast = useToast()
  const { data: donVi = [] } = useDonVi()
  const { data: quyTrinh = [] } = useQuyTrinh()
  const { data: caiDat = {} } = useCaiDat()
  const nguong = Number(caiDat.nguong_dat_giam_sat ?? 90)

  // Loại giám sát lưu trên URL để Dashboard liên kết thẳng (?loai=co_hoi_vst).
  const [sp, setSp] = useSearchParams()
  const loai = sp.get('loai') || ''
const setLoai = (v) => setSp(v ? { loai: v } : {}, { replace: true })

// Tất cả: quy trình kỹ thuật + KSNK + cơ hội VST.
// Quy trình kỹ thuật: chỉ bộ phận Điều dưỡng.
// KSNK: chỉ các quy trình thuộc Kiểm soát nhiễm khuẩn.
// Giữ tương thích đường dẫn Dashboard cũ ?loai=co_hoi_vst.
const showGs = loai !== 'co_hoi_vst'
const showVst = loai !== 'dieu_duong' && loai !== 'ksnk'

const boPhanLoc =
  loai === 'dieu_duong' || loai === 'ksnk'
    ? loai
    : null

  const now = new Date()
  const [loc, setLoc] = useState({ don_vi: '', cap: '' })
  const [quyTrinhLoc, setQuyTrinhLoc] = useState('')
  const [cheDo, setCheDo] = useState('thang') // 'thang' = lọc theo tháng/năm · 'tat_ca' = toàn bộ
  const [ky, setKy] = useState({ thang: now.getMonth() + 1, nam: now.getFullYear() })
  const [tuKhoa, setTuKhoa] = useState('')
  const [xoa, setXoa] = useState(null)
  const [moTao, setMoTao] = useState(false)

  // Khoảng ngày suy ra từ chế độ lọc: "Theo tháng" → trọn tháng đã chọn; "Tất cả" → không giới hạn.
  const khoang = useMemo(() => {
    if (cheDo === 'tat_ca') return { tu: null, den: null }
    const p = (n) => String(n).padStart(2, '0')
    const cuoi = new Date(ky.nam, ky.thang, 0).getDate() // ngày cuối tháng
    return { tu: `${ky.nam}-${p(ky.thang)}-01`, den: `${ky.nam}-${p(ky.thang)}-${p(cuoi)}` }
  }, [cheDo, ky])

  const qGs = useQuery({
    queryKey: ['giam_sat', user.id, loc, khoang, boPhanLoc],
    enabled: showGs,
    queryFn: () =>
      rpc('ds_giam_sat', {
        p_actor_id: user.id,
        p_don_vi_id: loc.don_vi ? Number(loc.don_vi) : null,
        p_cap: loc.cap || null,
        p_quy_trinh_id: null, // lọc quy trình ở client (xem quyTrinhLoc)
        p_bo_phan_giam_sat: boPhanLoc,
        p_tu: khoang.tu,
        p_den: khoang.den,
      }),
  })
  const qVst = useQuery({
    queryKey: ['vst', user.id, loc, khoang],
    enabled: showVst,
    queryFn: () =>
      rpc('ds_vst', {
        p_don_vi_id: loc.don_vi ? Number(loc.don_vi) : null,
        p_cap: loc.cap || null,
        p_doi_tuong: null,
        p_tu: khoang.tu,
        p_den: khoang.den,
      }),
  })

  const isLoading = (showGs && qGs.isLoading) || (showVst && qVst.isLoading)
  const error = qGs.error || qVst.error

  // Gộp hai nguồn, gắn nhãn loại, xếp theo thời gian giảm dần.
  const rows = useMemo(() => {
    const gs = showGs ? (qGs.data || []).map((r) => ({ ...r, loai: 'quy_trinh' })) : []
    const vst = showVst ? (qVst.data || []).map((r) => ({ ...r, loai: 'co_hoi_vst' })) : []
    return [...gs, ...vst].sort((a, b) => new Date(b.thoi_gian_gs) - new Date(a.thoi_gian_gs))
  }, [qGs.data, qVst.data, showGs, showVst])

  // Đếm số phiếu theo từng quy trình (chỉ dòng quy trình kỹ thuật) — dữ liệu cho thẻ lọc nhanh.
  const theoQuyTrinh = useMemo(() => {
  const m = new Map()

  for (const r of rows) {
    if (r.loai !== 'quy_trinh') continue

    if (!m.has(r.quy_trinh_id)) {
      m.set(r.quy_trinh_id, {
        id: r.quy_trinh_id,
        ma: r.ma_quy_trinh,
        ten: r.ten_quy_trinh,
        n: 0,
      })
    }

    m.get(r.quy_trinh_id).n += 1
  }

  return [...m.values()].sort(
    (a, b) => b.n - a.n || String(a.ma || a.ten).localeCompare(String(b.ma || b.ten), 'vi'),
  )
}, [rows])

  // Thẻ lọc nhanh theo quy trình chỉ dùng được khi trong phạm vi có dòng quy trình.
  const hienChipQuyTrinh = showGs && theoQuyTrinh.length > 0

  // Danh sách hiển thị sau khi áp thẻ lọc nhanh theo quy trình (lọc quy trình thì ẩn dòng VST).
  const hien = useMemo(
  () =>
    quyTrinhLoc
      ? rows.filter((r) => {
          if (r.loai !== 'quy_trinh') return false
          if (String(r.quy_trinh_id) !== String(quyTrinhLoc)) return false

          if (loai === 'dieu_duong' || loai === 'ksnk') {
            return (r.bo_phan_giam_sat || 'dieu_duong') === loai
          }

          return true
        })
      : rows,
  [rows, quyTrinhLoc, loai],
)

  const xoaMut = useMutation({
    mutationFn: (r) =>
      r.loai === 'co_hoi_vst'
        ? rpc('xoa_vst', { p_id: r.id })
        : rpc('xoa_giam_sat', { p_actor_id: user.id, p_id: r.id }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['giam_sat'] })
      qc.invalidateQueries({ queryKey: ['vst'] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
      toast.ok('Đã xoá phiếu giám sát')
      setXoa(null)
    },
    onError: (e) => toast.loi(e),
  })

  const noiDung = (r) =>
    r.loai === 'co_hoi_vst'
      ? `Tuân thủ 5 thời điểm VST${r.doi_tuong ? ` · ${DOI_TUONG_VST[r.doi_tuong] || r.doi_tuong}` : ''}`
      : `${r.ma_quy_trinh ? `${r.ma_quy_trinh} ` : ''}${r.ten_quy_trinh || ''}`.trim()

  const xuatExcel = async () => {
    const XLSX = await import('xlsx')
    const ws = XLSX.utils.json_to_sheet(
      hien.map((r) => ({
        'Thời gian': r.loai === 'co_hoi_vst' ? ngay(r.thoi_gian_gs) : ngayGio(r.thoi_gian_gs),
        'Loại':
  r.loai === 'co_hoi_vst'
    ? 'Cơ hội VST (5 thời điểm)'
    : r.bo_phan_giam_sat === 'ksnk'
      ? 'Kiểm soát nhiễm khuẩn'
      : 'Quy trình kỹ thuật',
        'Nội dung': noiDung(r),
        'Khoa được giám sát': r.ten_don_vi,
        'Cấp giám sát': CAP_GIAM_SAT[r.cap_giam_sat],
        'Người giám sát': r.nguoi_giam_sat || '',
        'Người được giám sát': r.nguoi_duoc_gs || '',
        'Cơ hội': r.loai === 'co_hoi_vst' ? Number(r.so_co_hoi ?? 0) : '',
        'Đạt (cơ hội)': r.loai === 'co_hoi_vst' ? Number(r.so_dat ?? 0) : '',
        'Điểm': r.loai === 'quy_trinh' ? Number(r.tong_diem ?? 0) : '',
        'Điểm tối đa': r.loai === 'quy_trinh' ? Number(r.diem_toi_da ?? 0) : '',
        'Tỉ lệ (%)': Number(r.ti_le ?? 0),
        'Kết quả':
          r.loai !== 'quy_trinh'
            ? ''
            : r.kieu_danh_gia === 'ti_le_dat'
              ? `Đạt ${phanTram(r.ti_le)}`
              : r.ket_qua === 'dat' ? 'Đạt' : 'Không đạt',
      })),
    )
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Giam sat')
    const hau = cheDo === 'tat_ca' ? 'tat-ca' : `thang-${ky.thang}-${ky.nam}`
    XLSX.writeFile(wb, `giam-sat-${hau}.xlsx`)
  }

  const cols = [
    {
      key: 'thoi_gian_gs',
      nhan: 'Thời gian',
      width: '12%',
      render: (r) => (
        <span className="nowrap small">
          {r.loai === 'co_hoi_vst' ? ngay(r.thoi_gian_gs) : ngayGio(r.thoi_gian_gs)}
        </span>
      ),
    },
        {
      key: 'loai',
      nhan: 'Loại',
      width: '9%',
      anMobile: true,
      render: (r) => {
        if (r.loai === 'co_hoi_vst') {
          return (
            <Badge tone="info">
              <Droplets size={13} /> Cơ hội VST
            </Badge>
          )
        }

        return r.bo_phan_giam_sat === 'ksnk' ? (
          <Badge tone="warning">
            <ClipboardCheck size={13} /> KSNK
          </Badge>
        ) : (
          <Badge tone="brand">
            <ClipboardCheck size={13} /> Quy trình
          </Badge>
        )
      },
    },
    {
      key: 'noi_dung',
      nhan: 'Nội dung giám sát',
      width: '24%',
      mobileTieuDe: true, // thẻ mobile lấy nội dung làm tiêu đề
      timKiemThem: ['ma_quy_trinh', 'ten_quy_trinh'],
      render: (r) =>
        r.loai === 'co_hoi_vst' ? (
          <>
            <b>Tuân thủ 5 thời điểm VST</b>
            <div className="small muted only-desktop">{DOI_TUONG_VST[r.doi_tuong] || r.doi_tuong || 'Vệ sinh tay'}</div>
            <div className="small muted only-mobile">{r.ten_don_vi}</div>
          </>
        ) : (
          <>
            <b>{r.ten_quy_trinh}</b>
            {/* Desktop: mã quy trình · Mobile: đơn vị được giám sát */}
            {r.ma_quy_trinh && <div className="small muted only-desktop">{r.ma_quy_trinh}</div>}
            <div className="small muted only-mobile">{r.ten_don_vi}</div>
          </>
        ),
    },
    {
      key: 'nguoi_duoc_gs',
      nhan: 'Người được giám sát',
      width: '18%',
      timKiemThem: ['ten_don_vi'], // gõ tên khoa vẫn tìm ra
      render: (r) => (
        <>
          <b>{r.nguoi_duoc_gs || '—'}</b>
          {/* Mobile: đơn vị đã hiện ở tiêu đề thẻ nên ẩn ở đây cho khỏi lặp */}
          <div className="small muted only-desktop">{r.ten_don_vi}</div>
        </>
      ),
    },
    { key: 'nguoi_giam_sat', nhan: 'Người giám sát', width: '13%' },
    {
      key: 'ti_le',
      nhan: 'Tỉ lệ',
      width: '11%',
      render: (r) => <TiLeBar value={r.ti_le} nguong={nguong} />,
    },
    {
      key: 'ket_qua',
      nhan: 'Kết quả',
      width: '10%',
      render: (r) =>
        r.loai === 'co_hoi_vst' ? (
          <span className="nowrap small">
            {so(r.so_co_hoi)} cơ hội / <b style={{ color: 'var(--ok)' }}>{so(r.so_dat)}</b> đạt
          </span>
        ) : r.kieu_danh_gia === 'ti_le_dat' ? (
          <>
            <b className="nowrap">Đạt {phanTram(r.ti_le)}</b>
            <div className="small muted nowrap">
              {diem(r.tong_diem)}/{diem(r.diem_toi_da)} mục
            </div>
          </>
        ) : (
          <>
            <Badge tone={r.ket_qua === 'dat' ? 'ok' : 'danger'}>
              {r.ket_qua === 'dat' ? 'Đạt' : 'Không đạt'}
            </Badge>
            <div className="small muted nowrap">
              {diem(r.tong_diem)}/{diem(r.diem_toi_da)}
            </div>
          </>
        ),
    },
    {
      key: 'cap_giam_sat',
      nhan: 'Cấp giám sát',
      anDesktop: true,
      render: (r) => (
        <Badge tone={MAU_CAP_GIAM_SAT[r.cap_giam_sat] || 'info'}>{CAP_GIAM_SAT[r.cap_giam_sat]}</Badge>
      ),
    },
    {
      key: '_actions',
      nhan: '',
      sortable: false,
      timKiem: false,
      render: (r) => {
        // Chỉ người tạo phiếu hoặc admin mới sửa/xoá được.
        const coSua = laAdmin || r.nguoi_giam_sat_id === user.id
        const base = r.loai === 'co_hoi_vst' ? '/ve-sinh-tay' : '/giam-sat'
        return (
          <div className="btn-row" style={{ justifyContent: 'flex-end' }}>
            <button className="btn sm" onClick={() => nav(`${base}/xem/${r.id}`)} title="Xem chi tiết phiếu">
              <Eye size={15} /> Xem
            </button>
            {coSua && (
              <>
                <button className="btn sm" onClick={() => nav(`${base}/phieu/${r.id}`)} title="Sửa phiếu">
                  <Pencil size={15} /> Sửa
                </button>
                <button className="btn sm" onClick={() => setXoa(r)} title="Xoá phiếu">
                  <Trash2 size={15} style={{ color: 'var(--danger)' }} /> Xoá
                </button>
              </>
            )}
          </div>
        )
      },
    },
  ]

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Giám sát</h1>
          <p className="only-desktop">
            {laDDTruong
  ? `Khoa tự giám sát · ${user.ten_don_vi}`
  : loai === 'ksnk'
    ? 'Kiểm soát nhiễm khuẩn giám sát tại các đơn vị'
    : loai === 'dieu_duong'
      ? 'Phòng Điều dưỡng giám sát tại các đơn vị'
     : loai === 'co_hoi_vst'
  ? 'Giám sát tuân thủ 5 thời điểm vệ sinh tay'
  : 'Giám sát quy trình kỹ thuật, kiểm soát nhiễm khuẩn và cơ hội VST toàn viện'}{' '}
           · {loai === 'ksnk'
  ? 'Kiểm soát nhiễm khuẩn'
  : loai === 'dieu_duong'
    ? 'Quy trình kỹ thuật điều dưỡng'
   : loai === 'co_hoi_vst'
  ? 'Cơ hội vệ sinh tay (5 thời điểm)'
  : 'Quy trình kỹ thuật, KSNK và cơ hội VST'} · {hien.length} phiếu
            {quyTrinhLoc && rows.length !== hien.length ? ` / ${rows.length}` : ''}
          </p>
        </div>
      </div>

      {/* Hàng đầu: Loại giám sát · Tìm kiếm · các nút thao tác cùng một dòng. */}
      <div className="toolbar gs-header" style={{ marginBottom: 10 }}>
        <Field label="Loại giám sát">
          <div className="btn-row gs-loai" style={{ flexWrap: 'wrap' }}>
            {LOAI.map((l) => (
              <button
                key={l.v || 'all'}
                type="button"
                className={`btn sm${loai === l.v ? ' primary' : ''}`}
                onClick={() => {
                  setLoai(l.v)
                  setQuyTrinhLoc('')
                }}
              >
                <span className="only-desktop">{l.t}</span>
                <span className="only-mobile">{l.tNgan}</span>
              </button>
            ))}
          </div>
        </Field>
        <div className="field gs-tim">
          <label>Tìm kiếm</label>
          <div style={{ position: 'relative' }}>
            <Search size={15} style={{ position: 'absolute', left: 10, top: 10, color: 'var(--text-3)' }} />
            <input
              className="input"
              style={{ paddingLeft: 31 }}
              placeholder="Nội dung, người được GS…"
              value={tuKhoa}
              onChange={(e) => setTuKhoa(e.target.value)}
            />
          </div>
        </div>
        <div className="btn-row gs-dau">
          <button className="btn only-desktop" onClick={xuatExcel} disabled={!hien.length}>
            <Download size={16} /> Xuất Excel
          </button>
          <Link className="btn" to="/giam-sat/thong-ke">
            <BarChart3 size={16} /> Thống kê
          </Link>
          <button className="btn primary" onClick={() => setMoTao(true)}>
            <Plus size={16} /> Tạo phiếu
          </button>
        </div>
      </div>

      <div className="toolbar loc-luoi">
        {!laDDTruong && (
          <Field label="Khoa được giám sát">
            <ChonTimKiem
              value={loc.don_vi}
              onChange={(v) => setLoc({ ...loc, don_vi: v })}
              placeholder="Tất cả"
              options={[{ value: '', label: 'Tất cả' }, ...donVi.map((d) => ({ value: d.id, label: tenDonVi(d) }))]}
            />
          </Field>
        )}
        <Field label="Cấp giám sát">
          <ChonTimKiem
            value={loc.cap}
            onChange={(v) => setLoc({ ...loc, cap: v })}
            options={[
              { value: '', label: 'Tất cả các cấp' },
              ...Object.entries(CAP_GIAM_SAT).map(([k, v]) => ({ value: k, label: v })),
            ]}
          />
        </Field>
        {showGs && (
          <Field label="Quy trình">
            <ChonTimKiem
              value={quyTrinhLoc}
              onChange={setQuyTrinhLoc}
              placeholder="Tất cả"
              options={[
                { value: '', label: 'Tất cả' },
               ...quyTrinh
  .filter((q) => {
    if (loai === 'dieu_duong' || loai === 'ksnk') {
      return (q.bo_phan_giam_sat || 'dieu_duong') === loai
    }
    return true
  })
  .map((q) => ({
    value: q.id,
    label: `${q.ma ? `${q.ma} — ` : ''}${q.ten}`,
  })),
              ]}
            />
          </Field>
        )}
        <div className="gs-thoigian">
          <Field label="Khoảng thời gian">
            <div className="btn-row" style={{ flexWrap: 'nowrap' }}>
              <button
                type="button"
                className={`btn sm${cheDo === 'tat_ca' ? ' primary' : ''}`}
                style={{ flex: 1 }}
                onClick={() => setCheDo('tat_ca')}
              >
                Tất cả
              </button>
              <button
                type="button"
                className={`btn sm${cheDo === 'thang' ? ' primary' : ''}`}
                style={{ flex: 1 }}
                onClick={() => setCheDo('thang')}
              >
                Theo tháng
              </button>
            </div>
          </Field>
          {cheDo === 'thang' && (
            <>
              <Field label="Tháng">
                <ChonTimKiem
                  value={ky.thang}
                  onChange={(v) => setKy({ ...ky, thang: Number(v) })}
                  options={DANH_SACH_THANG.map((t) => ({ value: t.v, label: t.t }))}
                />
              </Field>
              <Field label="Năm">
                <ChonTimKiem
                  value={ky.nam}
                  onChange={(v) => setKy({ ...ky, nam: Number(v) })}
                  options={DANH_SACH_NAM.map((y) => ({ value: y, label: String(y) }))}
                />
              </Field>
            </>
          )}
        </div>
      </div>

{hienChipQuyTrinh && loai !== 'co_hoi_vst' && (
        <div className="toolbar only-desktop" style={{ marginBottom: 10 }}>
          <Field label="Lọc nhanh theo quy trình">
            <div className="btn-row" style={{ flexWrap: 'wrap' }}>
              <button
                type="button"
                className={`btn sm${!quyTrinhLoc ? ' primary' : ''}`}
                onClick={() => setQuyTrinhLoc('')}
              >
                Tất cả ({so(rows.length)})
              </button>
              {theoQuyTrinh.map((q) => (
                <button
                  key={q.id}
                  type="button"
                  className={`btn sm${String(quyTrinhLoc) === String(q.id) ? ' primary' : ''}`}
                  title={q.ten}
                  onClick={() => setQuyTrinhLoc(String(quyTrinhLoc) === String(q.id) ? '' : String(q.id))}
                >
                  {q.ma || q.ten} ({so(q.n)})
                </button>
              ))}
            </div>
          </Field>
        </div>
      )}

      <ErrorBox error={error} />
      <Card tight>
        {isLoading ? (
          <Loading />
        ) : (
          <DataTable
            cols={cols}
            rows={hien}
            tuKhoa={tuKhoa}
            rowKey={(r) => `${r.loai}-${r.id}`}
            emptyText="Chưa có phiếu giám sát nào trong khoảng thời gian này"
          />
        )}
      </Card>

      {/* Chọn loại phiếu cần tạo — mỗi loại có form chấm riêng. */}
      <Modal open={moTao} title="Tạo phiếu giám sát" onClose={() => setMoTao(false)}>
        <p className="muted" style={{ marginTop: 0 }}>Chọn loại giám sát cần chấm:</p>
        <div className="btn-row" style={{ flexWrap: 'wrap' }}>
          <button className="btn primary" onClick={() => nav('/giam-sat/phieu/moi')}>
            <ClipboardCheck size={16} /> Quy trình kỹ thuật
          </button>
          <button className="btn primary" onClick={() => nav('/ve-sinh-tay/phieu/moi')}>
            <Droplets size={16} /> Cơ hội VST (5 thời điểm)
          </button>
        </div>
      </Modal>

      <XacNhan
        open={Boolean(xoa)}
        danger
        title="Xoá phiếu giám sát"
        message={`Xoá phiếu "${xoa ? noiDung(xoa) : ''}" ngày ${ngayGio(xoa?.thoi_gian_gs)}? Thao tác này không hoàn tác được và sẽ làm thay đổi số liệu thống kê.`}
        okText="Xoá"
        onOk={() => xoaMut.mutate(xoa)}
        onCancel={() => setXoa(null)}
      />
    </>
  )
}
