// src/modules/bao-cao/DanhSachBaoCao.jsx
// Quản lý báo cáo tháng của các đơn vị: bộ lọc Tất cả / theo tháng / theo năm,
// mỗi dòng là một phiếu đã tạo của một đơn vị trong một kỳ. Nhập phiếu mới qua
// nút "Tạo báo cáo" (chọn kỳ → đơn vị chưa tạo → mở biểu mẫu). Mỗi đơn vị chỉ
// có một báo cáo cho một kỳ (ràng buộc unique(don_vi_id, thang, nam) ở CSDL).
//
// dd_truong chỉ thấy đơn vị mình; phong_dd/admin duyệt / trả lại / xoá. Trạng
// thái đã nộp / đã duyệt thì dd_truong không sửa, không xoá được.
import { useState, useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { PencilLine, Check, Undo2, Layers, Eye, Trash2, Search, Plus, RotateCcw } from 'lucide-react'
import { rpc } from '../../lib/api'
import { useAuth } from '../../auth/AuthContext'
import { Card, Field, Badge, Loading, ErrorBox } from '../../components/ui'
import DataTable from '../../components/DataTable'
import ChonTimKiem from '../../components/ChonTimKiem'
import Modal, { XacNhan } from '../../components/Modal'
import { useToast } from '../../components/ToastContext'
import { ngay, ngayGio, so, isoNgay, kyHienTai, khoangKyBaoCao, DANH_SACH_THANG, DANH_SACH_NAM } from '../../lib/format'
import { useCaiDat, useDonVi } from '../../lib/hooks'
import XuatExcelBaoCaoThang from './XuatExcelBaoCaoThang'
import { TRANG_THAI_BAO_CAO, MAU_TRANG_THAI_BAO_CAO, tenDonVi } from '../../lib/constants'

/** Thứ tự xếp trong cùng một kỳ: chờ duyệt → trả lại → nháp → đã duyệt. */
const THU_TU = { chua_tao: 0, da_nop: 0, tra_lai: 1, nhap: 2, da_duyet: 3 }

/** Đã báo cáo = đã nộp / đã duyệt; nháp và trả lại vẫn tính là CHƯA báo cáo. */
const DA_BAO_CAO = ['da_nop', 'da_duyet']

/**
 * Bộ lọc trạng thái. "Chưa báo cáo" không lọc trên danh sách phiếu đã tạo mà
 * lấy từ ds_bao_cao của đúng một kỳ (gồm cả đơn vị chưa lập phiếu).
 */
const BO_LOC = [
  { id: '', nhan: 'Tất cả', hop: () => true },
  { id: 'da_bc', nhan: 'Đã báo cáo', hop: (r) => DA_BAO_CAO.includes(r.trang_thai) },
  { id: 'chua_bc', nhan: 'Chưa báo cáo', hop: (r) => !DA_BAO_CAO.includes(r.trang_thai) },
  { id: 'da_nop', nhan: 'Chờ duyệt', hop: (r) => r.trang_thai === 'da_nop' },
  { id: 'da_duyet', nhan: 'Đã duyệt', hop: (r) => r.trang_thai === 'da_duyet' },
  { id: 'tra_lai', nhan: 'Trả lại', hop: (r) => r.trang_thai === 'tra_lai' },
  { id: 'nhap', nhan: 'Nháp', hop: (r) => r.trang_thai === 'nhap' },
]

export default function DanhSachBaoCao() {
  const { user, laPhongDD, laAdmin, laDDTruong, chiXem } = useAuth()
  const nav = useNavigate()
  const qc = useQueryClient()
  const toast = useToast()

  const [cheDo, setCheDo] = useState('thang') // 'tat_ca' | 'thang' | 'nam'
  const [ky, setKy] = useState(kyHienTai)
  const [tuKhoa, setTuKhoa] = useState('')
  const [loc, setLoc] = useState('')
  const [khoaLoc, setKhoaLoc] = useState('') // '' = tất cả đơn vị
  const [traLai, setTraLai] = useState(null)
  const [lyDo, setLyDo] = useState('')
  const [taoMoi, setTaoMoi] = useState(false)
  const [xoa, setXoa] = useState(null)
  const [moXuat, setMoXuat] = useState(false) // popup xuất Excel

  // Tham số kỳ gửi lên server theo chế độ lọc.
  const kyLoc = useMemo(() => {
    if (cheDo === 'thang') return { p_nam: ky.nam, p_thang: ky.thang }
    if (cheDo === 'nam') return { p_nam: ky.nam, p_thang: null }
    return { p_nam: null, p_thang: null }
  }, [cheDo, ky])

  const { data: rows = [], isPending: isLoading, error } = useQuery({
    queryKey: ['ds_bao_cao', 'ky', user.id, kyLoc],
    queryFn: () => rpc('ds_bao_cao_ky', { p_actor_id: user.id, ...kyLoc }),
  })

  // Tình trạng của MỌI đơn vị phải báo cáo trong kỳ đang chọn (cả đơn vị chưa
  // lập phiếu) — nguồn cho bộ lọc "Chưa báo cáo". Chỉ có nghĩa khi lọc theo tháng.
  const { data: dsKy = [] } = useQuery({
    queryKey: ['ds_bao_cao', 'tinh_trang', user.id, ky.thang, ky.nam],
    enabled: cheDo === 'thang',
    queryFn: () => rpc('ds_bao_cao', { p_actor_id: user.id, p_thang: ky.thang, p_nam: ky.nam }),
  })
  const chuaBaoCao = useMemo(
    () =>
      cheDo !== 'thang'
        ? []
        : dsKy
            .filter((r) => !DA_BAO_CAO.includes(r.trang_thai))
            .map((r) => ({ ...r, thang: ky.thang, nam: ky.nam })),
    [dsKy, cheDo, ky],
  )
  // Lọc theo khoa (Phòng ĐD / lãnh đạo) — áp cho bảng, số đếm trạng thái và
  // file Excel. ĐD trưởng vốn chỉ thấy đơn vị mình nên không có bộ lọc này.
  const { data: dsDonVi = [] } = useDonVi(false)
  const nguon = (id) => {
    const ds = id === 'chua_bc' ? chuaBaoCao : rows
    return khoaLoc ? ds.filter((r) => String(r.don_vi_id) === String(khoaLoc)) : ds
  }

  const duyetMut = useMutation({
    // Trả lại (đã nộp) và Huỷ duyệt (đã duyệt) cùng gọi duyet_bao_cao với
    // p_duyet = false → báo cáo về "Trả lại", khoa sửa rồi nộp lại được.
    mutationFn: ({ id, duyet, ghiChu }) =>
      rpc('duyet_bao_cao', {
        p_actor_id: user.id,
        p_bao_cao_id: id,
        p_duyet: duyet,
        p_ghi_chu: ghiChu || null,
      }),
    onSuccess: (_, v) => {
      qc.invalidateQueries({ queryKey: ['ds_bao_cao'] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
      toast.ok(v.duyet ? 'Đã duyệt báo cáo' : v.huyDuyet ? 'Đã huỷ duyệt — đơn vị có thể sửa và nộp lại' : 'Đã trả lại báo cáo cho đơn vị')
      setTraLai(null)
      setLyDo('')
    },
    onError: (e) => toast.loi(e),
  })

  const xoaMut = useMutation({
    mutationFn: (id) => rpc('xoa_bao_cao', { p_actor_id: user.id, p_bao_cao_id: id }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['ds_bao_cao'] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
      toast.ok('Đã xoá báo cáo tháng')
      setXoa(null)
    },
    onError: (e) => toast.loi(e),
  })

  // Hạn nộp nằm trong CHÍNH tháng của kỳ báo cáo (VD kỳ 9/2026 → 26/9 – 30/9),
  // chặn theo ngày cuối tháng thực tế. Chỉ có ý nghĩa khi lọc đúng một kỳ.
  const { data: caiDat = {} } = useCaiDat()
  const han = useMemo(() => {
    if (cheDo !== 'thang') return null
    const cuoiThang = new Date(ky.nam, ky.thang, 0).getDate() // ngày cuối tháng của kỳ
    const gioiHan = (d) => Math.min(Math.max(Number(d), 1), cuoiThang)
    const tu = gioiHan(caiDat.han_nop_bao_cao_thang_tu ?? 26)
    const den = gioiHan(caiDat.han_nop_bao_cao_thang_den ?? cuoiThang)
    const lam = (d) => `${d}/${ky.thang}/${ky.nam}`
    const denISO =
      `${ky.nam}-${String(ky.thang).padStart(2, '0')}-${String(den).padStart(2, '0')}`
    return { nhan: `${lam(tu)} – ${lam(den)}`, treHan: isoNgay() > denISO }
  }, [cheDo, ky, caiDat])

  const kySoLieu = khoangKyBaoCao(ky)
  const daHan = rows.some((r) => ['nhap', 'tra_lai'].includes(r.trang_thai))

  // Lọc theo trạng thái rồi xếp trong từng kỳ. sort ổn định nên giữ thứ tự
  // kỳ (mới → cũ) mà server đã trả.
  const hien = useMemo(() => {
    const hop = (BO_LOC.find((b) => b.id === loc) || BO_LOC[0]).hop
    return nguon(loc)
      .filter(hop)
      .slice()
      .sort((a, b) => {
        if (a.nam !== b.nam) return b.nam - a.nam
        if (a.thang !== b.thang) return b.thang - a.thang
        return (THU_TU[a.trang_thai] ?? 9) - (THU_TU[b.trang_thai] ?? 9)
      })
  }, [rows, chuaBaoCao, loc, khoaLoc])


  const huyDuyet = traLai?.trang_thai === 'da_duyet'

  const moForm = (r) => nav(`/bao-cao/nhap/${r.don_vi_id}?thang=${r.thang}&nam=${r.nam}`)

  const cols = [
    {
      key: '_ky',
      nhan: 'Kỳ',
      width: 70,
      sortable: false,
      render: (r) => <span className="nowrap">{r.thang}/{r.nam}</span>,
    },
    { key: 'ma', nhan: 'Mã', width: 70 },
    { key: 'ten', nhan: 'Đơn vị', mobileTieuDe: true, timKiemThem: ['ma'], render: (r) => <b>{tenDonVi(r)}</b> },
    {
      key: 'trang_thai',
      nhan: 'Trạng thái',
      render: (r) => <Badge tone={MAU_TRANG_THAI_BAO_CAO[r.trang_thai]}>{TRANG_THAI_BAO_CAO[r.trang_thai]}</Badge>,
    },
    {
      key: 'ngay_nop',
      nhan: 'Ngày nộp',
      render: (r) => <span className="small nowrap">{r.ngay_nop ? ngayGio(r.ngay_nop) : '—'}</span>,
    },
    { key: 'nguoi_nop', nhan: 'Người nộp' },
    { key: 'ghi_chu', nhan: 'Ghi chú', anDesktop: true, render: (r) => <span className="small">{r.ghi_chu || '—'}</span> },
    {
      key: '_actions',
      nhan: '',
      sortable: false,
      timKiem: false,
      render: (r) => {
        // Chỉ người tạo phiếu hoặc admin mới sửa/xoá. Người tạo không sửa/xoá khi
        // đã nộp / đã duyệt (phải nhờ Phòng ĐD trả lại); admin toàn quyền.
        const laChu = laAdmin || r.nguoi_tao_id === user.id
        const coSua =
          !chiXem && laChu && (laAdmin || !['da_nop', 'da_duyet'].includes(r.trang_thai))
        return (
          <div className="btn-row" style={{ justifyContent: 'flex-end' }}>
            {r.trang_thai !== 'chua_tao' && (
              <button className="btn sm" onClick={() => moForm(r)} title="Xem chi tiết">
                <Eye size={14} /> Xem
              </button>
            )}
            {!chiXem && r.trang_thai === 'chua_tao' && (
              <button className="btn sm primary" onClick={() => moForm(r)} title="Lập báo cáo kỳ này">
                <Plus size={14} /> Báo cáo
              </button>
            )}
            {coSua && (
              <button className="btn sm" onClick={() => moForm(r)} title="Sửa báo cáo">
                <PencilLine size={14} /> Sửa
              </button>
            )}
            {laPhongDD && r.trang_thai === 'da_nop' && (
              <>
                <button className="btn sm ok" onClick={() => duyetMut.mutate({ id: r.bao_cao_id, duyet: true })} title="Duyệt">
                  <Check size={14} /> Duyệt
                </button>
                <button className="btn sm" onClick={() => setTraLai(r)} title="Trả lại">
                  <Undo2 size={14} /> Trả lại
                </button>
              </>
            )}
            {laPhongDD && r.trang_thai === 'da_duyet' && (
              <button className="btn sm" onClick={() => setTraLai(r)} title="Huỷ duyệt để đơn vị sửa lại">
                <RotateCcw size={14} /> Huỷ duyệt
              </button>
            )}
            {coSua && (
              <button className="btn sm" onClick={() => setXoa(r)} title="Xoá báo cáo">
                <Trash2 size={14} style={{ color: 'var(--danger)' }} /> Xoá
              </button>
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
          <h1>Báo cáo tháng của đơn vị</h1>
          {han && (
            <p className="small">
              Kỳ {ky.thang}/{ky.nam}: số liệu từ {ngay(kySoLieu.tu)} đến {ngay(kySoLieu.den)} · Hạn nộp: <b>{han.nhan}</b>{' '}
              {han.treHan && daHan && <Badge tone="danger">Có phiếu quá hạn chưa nộp</Badge>}
            </p>
          )}
        </div>
        <span className="spacer" />
        <div className="btn-row">
          <button className="btn" onClick={() => setMoXuat(true)}>
            <Layers size={16} /> Xuất Excel
          </button>
          {cheDo === 'thang' && (
            <Link className="btn" to={`/bao-cao/tong-hop?thang=${ky.thang}&nam=${ky.nam}`}>
              <Layers size={16} /> Tổng hợp kỳ này
            </Link>
          )}
        </div>
      </div>

      <div className="toolbar bc-loc">
        <div className="bc-tim-tao">
          <Field label="Tìm kiếm">
            <div style={{ position: 'relative' }}>
              <Search size={15} style={{ position: 'absolute', left: 10, top: 10, color: 'var(--text-3)' }} />
              <input
                className="input"
                style={{ paddingLeft: 31 }}
                placeholder="Đơn vị, mã…"
                value={tuKhoa}
                onChange={(e) => setTuKhoa(e.target.value)}
              />
            </div>
          </Field>
          {!chiXem && (
            <button className="btn primary bc-tao" onClick={() => setTaoMoi(true)}>
              <Plus size={16} /> Tạo báo cáo
            </button>
          )}
        </div>
        {!laDDTruong && (
          <Field label="Khoa">
            <ChonTimKiem
              value={khoaLoc}
              onChange={setKhoaLoc}
              placeholder="Tất cả khoa"
              options={[
                { value: '', label: 'Tất cả khoa' },
                ...dsDonVi.map((d) => ({ value: d.id, label: tenDonVi(d) })),
              ]}
            />
          </Field>
        )}
        <Field label="Khoảng thời gian">
          <div className="btn-row" style={{ flexWrap: 'nowrap' }}>
            {[['tat_ca', 'Tất cả'], ['thang', 'Theo tháng'], ['nam', 'Theo năm']].map(([id, nhan]) => (
              <button
                key={id}
                type="button"
                className={`btn sm${cheDo === id ? ' primary' : ''}`}
                style={{ flex: 1 }}
                onClick={() => {
                  setCheDo(id)
                  if (id !== 'thang' && loc === 'chua_bc') setLoc('')
                }}
              >
                {nhan}
              </button>
            ))}
          </div>
        </Field>
        {(cheDo === 'thang' || cheDo === 'nam') && (
          <div className="bc-thang-nam">
            {cheDo === 'thang' && (
              <Field label="Tháng">
                <ChonTimKiem
                  value={ky.thang}
                  onChange={(v) => setKy({ ...ky, thang: Number(v) })}
                  options={DANH_SACH_THANG.map((t) => ({ value: t.v, label: t.t }))}
                />
              </Field>
            )}
            <Field label="Năm">
              <ChonTimKiem
                value={ky.nam}
                onChange={(v) => setKy({ ...ky, nam: Number(v) })}
                options={DANH_SACH_NAM.map((y) => ({ value: y, label: String(y) }))}
              />
            </Field>
          </div>
        )}
      </div>

      <div className="toolbar bc-trangthai">
        <div className="btn-row">
          {BO_LOC.map((b) => {
            // "Chưa báo cáo" cần đúng một kỳ: bấm khi đang xem Tất cả / theo năm
            // thì chuyển sang lọc theo tháng.
            const canKy = b.id === 'chua_bc' && cheDo !== 'thang'
            const n = nguon(b.id).filter(b.hop).length
            return (
              <button
                key={b.id}
                className={`btn sm${loc === b.id ? ' primary' : ''}`}
                disabled={!canKy && !n && loc !== b.id}
                onClick={() => {
                  if (canKy) setCheDo('thang')
                  setLoc(b.id)
                }}
                title={canKy ? 'Xem đơn vị chưa báo cáo theo từng tháng' : undefined}
              >
                {b.nhan}{canKy ? '' : ` (${so(n)})`}
              </button>
            )
          })}
        </div>
      </div>

      <ErrorBox error={error} />
      <Card tight>
        {isLoading ? (
          <Loading />
        ) : (
          <DataTable
            cols={cols}
            rows={hien}
            tuKhoa={tuKhoa}
            emptyText={
              loc === 'chua_bc'
                ? `Tất cả đơn vị đã báo cáo kỳ ${ky.thang}/${ky.nam}`
                : loc ? 'Không có báo cáo nào ở trạng thái này' : 'Chưa có báo cáo tháng nào trong kỳ đã chọn'
            }
          />
        )}
      </Card>

      {moXuat && (
        <XuatExcelBaoCaoThang
          userId={user.id}
          dsKhoa={dsDonVi}
          khoaCoDinh={laDDTruong ? user.ten_don_vi || 'Đơn vị của bạn' : null}
          macDinh={{
            khoa: khoaLoc,
            ky:
              cheDo === 'thang' ? { kieu: 'thang', thang: ky.thang, nam: ky.nam }
                : cheDo === 'nam' ? { kieu: 'nam', nam: ky.nam }
                  : {},
          }}
          onClose={() => setMoXuat(false)}
        />
      )}

      {taoMoi && (
        <TaoBaoCaoThang
          userId={user.id}
          donViMacDinh={user.don_vi_id}
          onChon={(r, k) => {
            setTaoMoi(false)
            nav(`/bao-cao/nhap/${r.don_vi_id}?thang=${k.thang}&nam=${k.nam}`)
          }}
          onClose={() => setTaoMoi(false)}
        />
      )}

      <XacNhan
        open={Boolean(xoa)}
        danger
        title="Xoá báo cáo tháng"
        message={`Xoá báo cáo tháng ${xoa?.thang}/${xoa?.nam} của đơn vị "${xoa?.ten}"? Thao tác này không hoàn tác được và sẽ xoá toàn bộ số liệu đã nhập của phiếu.`}
        okText="Xoá"
        onOk={() => xoaMut.mutate(xoa.bao_cao_id)}
        onCancel={() => setXoa(null)}
      />

      <Modal
        open={Boolean(traLai)}
        title={huyDuyet ? 'Huỷ duyệt báo cáo' : 'Trả lại báo cáo'}
        onClose={() => setTraLai(null)}
        footer={
          <>
            <button className="btn" onClick={() => setTraLai(null)}>
              Huỷ
            </button>
            <button
              className="btn danger"
              onClick={() => duyetMut.mutate({ id: traLai.bao_cao_id, duyet: false, ghiChu: lyDo, huyDuyet })}
              disabled={duyetMut.isPending}
            >
              {huyDuyet ? 'Huỷ duyệt' : 'Trả lại'}
            </button>
          </>
        }
      >
        <p>
          {huyDuyet ? 'Huỷ duyệt' : 'Trả lại'} báo cáo tháng {traLai?.thang}/{traLai?.nam} của <b>{traLai?.ten}</b>
          {huyDuyet
            ? '. Báo cáo chuyển về trạng thái "Trả lại" — đơn vị sửa rồi nộp lại, Phòng ĐD duyệt lại từ đầu.'
            : ' để đơn vị sửa và nộp lại.'}
        </p>
        <div className="field">
          <label>Lý do / yêu cầu chỉnh sửa</label>
          <textarea
            className="textarea"
            value={lyDo}
            onChange={(e) => setLyDo(e.target.value)}
            placeholder="Ví dụ: số liệu chăm sóc cấp I chưa khớp với sổ giao ban…"
          />
        </div>
      </Modal>
    </>
  )
}

/* ─────────────── Tạo báo cáo mới: chọn kỳ → chọn đơn vị chưa tạo ─────────────── */

function TaoBaoCaoThang({ userId, donViMacDinh, onChon, onClose }) {
  const [k, setK] = useState(kyHienTai)
  const [donVi, setDonVi] = useState('') // '' = tự lấy đơn vị của user (nếu có)

  const { data: rows = [], isPending } = useQuery({
    queryKey: ['ds_bao_cao', 'chon', userId, k.thang, k.nam],
    queryFn: () => rpc('ds_bao_cao', { p_actor_id: userId, p_thang: k.thang, p_nam: k.nam }),
  })
  const chuaTao = rows.filter((r) => r.trang_thai === 'chua_tao')
  // Chưa chọn tay thì tự điền đơn vị của user (khi đơn vị đó còn chưa có báo cáo).
  const coMacDinh = donViMacDinh != null && chuaTao.some((r) => String(r.don_vi_id) === String(donViMacDinh))
  const donViChon = donVi || (coMacDinh ? String(donViMacDinh) : '')
  const chon = chuaTao.find((r) => String(r.don_vi_id) === String(donViChon))

  return (
    <Modal
      open
      title="Tạo báo cáo tháng"
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose}>
            Huỷ
          </button>
          <button className="btn primary" disabled={!chon} onClick={() => onChon(chon, k)}>
            <Check size={16} /> Tiếp tục nhập
          </button>
        </>
      }
    >
      <div className="form-grid">
        <Field label="Tháng">
          <ChonTimKiem
            value={k.thang}
            onChange={(v) => { setK({ ...k, thang: Number(v) }); setDonVi('') }}
            options={DANH_SACH_THANG.map((t) => ({ value: t.v, label: t.t }))}
          />
        </Field>
        <Field label="Năm">
          <ChonTimKiem
            value={k.nam}
            onChange={(v) => { setK({ ...k, nam: Number(v) }); setDonVi('') }}
            options={DANH_SACH_NAM.map((y) => ({ value: y, label: String(y) }))}
          />
        </Field>
        <Field label="Đơn vị" hint={chuaTao.length ? 'Chỉ hiện đơn vị chưa có báo cáo kỳ này' : undefined} full>
          <ChonTimKiem
            value={donViChon}
            onChange={setDonVi}
            placeholder={isPending ? 'Đang tải…' : chuaTao.length ? '— Chọn đơn vị —' : 'Không còn đơn vị nào'}
            options={chuaTao.map((r) => ({ value: r.don_vi_id, label: tenDonVi(r) }))}
          />
        </Field>
      </div>

      {!isPending && !chuaTao.length && (
        <div className="alert ok mt">
          <Check size={16} />
          <span className="small">Tất cả đơn vị đã tạo báo cáo cho kỳ {k.thang}/{k.nam}.</span>
        </div>
      )}
    </Modal>
  )
}
