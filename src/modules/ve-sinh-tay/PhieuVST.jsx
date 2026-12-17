// src/modules/ve-sinh-tay/PhieuVST.jsx
// Phiếu quan sát tuân thủ vệ sinh tay — WHO 5 thời điểm.
//
// Mỗi phiếu = một lần quan sát một nhân viên y tế: ghi kết quả 5 thời điểm,
// mỗi thời điểm Đạt / Không đạt / Không áp dụng. CƠ HỘI = số thời điểm có áp
// dụng; tỉ lệ tuân thủ = Đạt / Cơ hội (server tính lại trong RPC `luu_vst`).
import { useState, useEffect, useMemo } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Save, ArrowLeft, CheckCircle2, User, Users } from 'lucide-react'
import { rpc } from '../../lib/api'
import { useAuth } from '../../auth/AuthContext'
import { useDonVi } from '../../lib/hooks'
import { Card, Field, Badge, Loading, ErrorBox } from '../../components/ui'
import { useToast } from '../../components/ToastContext'
import ChonTimKiem from '../../components/ChonTimKiem'
import NhapNgay from '../../components/NhapNgay'
import { isoNgay } from '../../lib/format'
import { CAP_GIAM_SAT, MAU_CAP_GIAM_SAT, nhanChucDanh, tenDonVi } from '../../lib/constants'
import { THOI_DIEM_VST, DOI_TUONG_VST, LA_CO_HOI } from '../../../chung/ve-sinh-tay.js'

const TRANG_THAI = [
  { v: 'dat', nhan: 'Đạt', ngan: 'Đạt' },
  { v: 'khong_dat', nhan: 'Không đạt', ngan: 'K.đạt' },
  { v: 'khong_ap_dung', nhan: 'Không áp dụng', ngan: 'K. áp dụng' },
]

const chamRong = () =>
  Object.fromEntries(THOI_DIEM_VST.map((t) => [t.so, { ket_qua: 'khong_ap_dung', ghi_chu: '' }]))

export default function PhieuVST() {
  const { id } = useParams()
  const suaId = id && id !== 'moi' ? Number(id) : null
  const nav = useNavigate()
  const qc = useQueryClient()
  const toast = useToast()
  const { user, laDDTruong, donViKhoa, capGiamSat } = useAuth()

  const { data: donVi = [] } = useDonVi()

  const [h, setH] = useState({
    don_vi_id: donViKhoa || '',
    nhan_su_id: '',
    nguoi_duoc_gs: '',
    doi_tuong: 'DD',
    thoi_gian_gs: isoNgay(),
    ghi_chu: '',
    cap_giam_sat: capGiamSat,
  })
  const [cham, setCham] = useState(chamRong)

  const { data: phieuCu, isPending: dangTai, error: loiPhieu } = useQuery({
    queryKey: ['vst_ct', suaId],
    enabled: Boolean(suaId),
    queryFn: () => rpc('chi_tiet_vst', { p_id: suaId }),
  })

  useEffect(() => {
    if (!phieuCu?.phieu) return
    const p = phieuCu.phieu
    setH({
      don_vi_id: String(p.don_vi_id),
      nhan_su_id: p.nhan_su_id ? String(p.nhan_su_id) : '',
      nguoi_duoc_gs: p.nhan_su_id ? '' : p.nguoi_duoc_gs || '',
      doi_tuong: p.doi_tuong || 'DD',
      thoi_gian_gs: isoNgay(p.thoi_gian_gs),
      ghi_chu: p.ghi_chu || '',
      cap_giam_sat: p.cap_giam_sat || capGiamSat,
    })
    setCham(
      Object.fromEntries(
        (phieuCu.chi_tiet || []).map((c) => [c.thoi_diem, { ket_qua: c.ket_qua, ghi_chu: c.ghi_chu || '' }]),
      ),
    )
  }, [phieuCu])

  // Nhân sự của khoa được giám sát (đổ sau khi chọn khoa)
  const { data: nhanSu = [] } = useQuery({
    queryKey: ['nhan_su_chon', user.id, h.don_vi_id],
    enabled: Boolean(h.don_vi_id),
    queryFn: () => rpc('ds_nhan_su_chon', { p_don_vi_id: Number(h.don_vi_id) }),
  })

  const tinh = useMemo(() => {
    const ds = Object.values(cham)
    const coHoi = ds.filter((c) => LA_CO_HOI(c.ket_qua)).length
    const dat = ds.filter((c) => c.ket_qua === 'dat').length
    return { coHoi, dat, tiLe: coHoi ? (dat / coHoi) * 100 : null }
  }, [cham])

  const laCheo = h.cap_giam_sat === 'cheo'

  const luuMut = useMutation({
    mutationFn: () =>
      rpc('luu_vst', {
        p_id: suaId,
        p_header: {
          don_vi_id: h.don_vi_id,
          nhan_su_id: h.nhan_su_id || null,
          nguoi_duoc_gs: h.nhan_su_id ? null : h.nguoi_duoc_gs,
          doi_tuong: h.doi_tuong,
          thoi_gian_gs: h.thoi_gian_gs,
          ghi_chu: h.ghi_chu,
          cap_giam_sat: h.cap_giam_sat,
        },
        p_chi_tiet: THOI_DIEM_VST.map((t) => ({
          thoi_diem: t.so,
          ket_qua: cham[t.so]?.ket_qua || 'khong_ap_dung',
          ghi_chu: cham[t.so]?.ghi_chu || null,
        })),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['vst'] })
      qc.invalidateQueries({ queryKey: ['thong_ke_vst'] })
      toast.ok('Đã lưu phiếu giám sát vệ sinh tay')
      nav('/giam-sat?loai=co_hoi_vst')
    },
    onError: (e) => toast.loi(e),
  })

  const doiKhoa = (v) => setH((s) => ({ ...s, don_vi_id: v, nhan_su_id: '', nguoi_duoc_gs: '' }))
  const doiHinhThuc = (cap) =>
    setH((s) => ({
      ...s,
      cap_giam_sat: cap,
      don_vi_id: cap === 'cheo' ? '' : donViKhoa || '',
      nhan_su_id: '',
      nguoi_duoc_gs: '',
    }))
  const datKetQua = (so, kq) => setCham((s) => ({ ...s, [so]: { ...s[so], ket_qua: kq } }))
  const datGhiChu = (so, gc) => setCham((s) => ({ ...s, [so]: { ...s[so], ghi_chu: gc } }))

  if (suaId && dangTai) return <Loading text="Đang tải phiếu…" />
  if (loiPhieu) return <ErrorBox error={loiPhieu} />

  const thieu = !h.don_vi_id || (!h.nhan_su_id && !h.nguoi_duoc_gs.trim())

  return (
    <>
      <div className="page-head">
        <button className="btn ghost icon" onClick={() => nav('/giam-sat?loai=co_hoi_vst')} aria-label="Quay lại">
          <ArrowLeft size={19} />
        </button>
        <div>
          <h1>{suaId ? 'Sửa phiếu vệ sinh tay' : 'Quan sát tuân thủ vệ sinh tay'}</h1>
          <p>
            Cấp giám sát:{' '}
            <Badge tone={MAU_CAP_GIAM_SAT[h.cap_giam_sat] || 'info'}>{CAP_GIAM_SAT[h.cap_giam_sat]}</Badge>{' '}
            {laDDTruong ? '— chọn hình thức ở ô bên dưới' : '— do vai trò tài khoản quyết định'}
          </p>
        </div>
        <span className="spacer" />
        <button
          className="btn primary"
          disabled={thieu || luuMut.isPending}
          onClick={() => luuMut.mutate()}
        >
          <Save size={16} /> {luuMut.isPending ? 'Đang lưu…' : 'Lưu phiếu'}
        </button>
      </div>

      {/* ── Phần hành chính ── */}
      <Card className="mb">
        <div className="vst-head">
          <Field label="Ngày giám sát" required>
            <NhapNgay value={h.thoi_gian_gs} onChange={(v) => setH({ ...h, thoi_gian_gs: v })} />
          </Field>

          <Field label="Người giám sát" hint="Theo tài khoản đăng nhập">
            <div className="vst-ro"><User size={15} /> {user.ho_ten}</div>
          </Field>

          {laDDTruong && (
            <Field label="Hình thức giám sát" required>
              <ChonTimKiem
                value={h.cap_giam_sat}
                onChange={doiHinhThuc}
                options={[
                  { value: 'don_vi', label: CAP_GIAM_SAT.don_vi },
                  { value: 'cheo', label: CAP_GIAM_SAT.cheo },
                ]}
              />
            </Field>
          )}

          <Field
            label="Khoa được giám sát"
            required
            hint={laDDTruong && !laCheo ? 'Khoá theo đơn vị của bạn' : undefined}
          >
            <ChonTimKiem
              value={h.don_vi_id}
              onChange={doiKhoa}
              disabled={laDDTruong && !laCheo}
              placeholder="— Chọn khoa —"
              options={[
                { value: '', label: '— Chọn khoa —' },
                ...donVi
                  .filter((d) => !laCheo || String(d.id) !== String(donViKhoa))
                  .map((d) => ({ value: d.id, label: tenDonVi(d) })),
              ]}
            />
          </Field>

          <Field label="Đối tượng" required>
            <ChonTimKiem
              value={h.doi_tuong}
              onChange={(v) => setH({ ...h, doi_tuong: v })}
              options={Object.entries(DOI_TUONG_VST).map(([k, v]) => ({ value: k, label: v }))}
            />
          </Field>

          <Field
            label="Người được giám sát"
            hint={h.don_vi_id ? 'Lấy tên trong danh sách khoa' : 'Chọn khoa trước'}
          >
            <ChonTimKiem
              value={h.nhan_su_id}
              onChange={(v) => setH({ ...h, nhan_su_id: v, nguoi_duoc_gs: '' })}
              disabled={!h.don_vi_id}
              placeholder="— Không có trong danh sách —"
              options={[
                { value: '', label: '— Không có trong danh sách —' },
                ...nhanSu.map((n) => ({
                  value: n.id,
                  label: `${n.ho_ten}${n.chuc_danh ? ` (${nhanChucDanh(n.chuc_danh)})` : ''}`,
                })),
              ]}
            />
          </Field>

          <Field label="Hoặc nhập tên NVYT" hint="Khi chưa có trong danh sách khoa">
            <input
              className="input"
              value={h.nguoi_duoc_gs}
              disabled={Boolean(h.nhan_su_id)}
              placeholder="Họ tên NVYT"
              onChange={(e) => setH({ ...h, nguoi_duoc_gs: e.target.value })}
            />
          </Field>
        </div>
      </Card>

      {/* ── Bảng quan sát 5 thời điểm ── */}
      <Card title="Bảng quan sát chi tiết (5 thời điểm)" icon={CheckCircle2} tight>
        {/* Desktop: bảng */}
        <table className="vst-bang only-desktop">
          <thead>
            <tr>
              <th className="td-ten">Thời điểm</th>
              <th className="td-radio">Đạt</th>
              <th className="td-radio">Không đạt</th>
              <th className="td-radio">Không áp dụng</th>
              <th>Ghi chú chi tiết</th>
            </tr>
          </thead>
          <tbody>
            {THOI_DIEM_VST.map((t) => (
              <tr key={t.so}>
                <td className="td-ten">
                  <b>{t.so}.</b> {t.ten}
                </td>
                {TRANG_THAI.map((tt) => (
                  <td key={tt.v} className="td-radio">
                    <label className="vst-radio" aria-label={`${t.ten} — ${tt.nhan}`}>
                      <input
                        type="radio"
                        name={`td${t.so}`}
                        checked={cham[t.so]?.ket_qua === tt.v}
                        onChange={() => datKetQua(t.so, tt.v)}
                      />
                    </label>
                  </td>
                ))}
                <td>
                  <input
                    className="input"
                    value={cham[t.so]?.ghi_chu || ''}
                    placeholder="…"
                    onChange={(e) => datGhiChu(t.so, e.target.value)}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* Mobile: xếp thẻ dọc */}
        <div className="vst-mobile only-mobile">
          {THOI_DIEM_VST.map((t) => (
            <div key={t.so} className="vst-m-card">
              <div className="vst-m-ten">
                <span className="so">{t.so}</span> {t.ten}
              </div>
              <div className="vst-m-chon">
                {TRANG_THAI.map((tt) => (
                  <label key={tt.v} className={`vst-m-opt${cham[t.so]?.ket_qua === tt.v ? ' on' : ''}`}>
                    <input
                      type="radio"
                      name={`m-td${t.so}`}
                      checked={cham[t.so]?.ket_qua === tt.v}
                      onChange={() => datKetQua(t.so, tt.v)}
                    />
                    {tt.ngan}
                  </label>
                ))}
              </div>
              <input
                className="input"
                value={cham[t.so]?.ghi_chu || ''}
                placeholder="Ghi chú chi tiết…"
                onChange={(e) => datGhiChu(t.so, e.target.value)}
              />
            </div>
          ))}
        </div>

        {/* Footer: cơ hội / đạt */}
        <div className="vst-tong">
          <div className="o">
            <span className="lb"><Users size={14} /> Cơ hội</span>
            <span className="v">{tinh.coHoi}</span>
          </div>
          <div className="o">
            <span className="lb"><CheckCircle2 size={14} /> Đạt</span>
            <span className="v ok">{tinh.dat}</span>
          </div>
          <div className="o">
            <span className="lb">Tỉ lệ tuân thủ</span>
            <span className="v">{tinh.tiLe === null ? '—' : `${Math.round(tinh.tiLe)}%`}</span>
          </div>
        </div>
      </Card>

      {/* ── Ghi chú chung ── */}
      <Card title="Ghi chú" className="mt">
        <Field full>
          <textarea
            className="textarea"
            placeholder="Nhận xét chung, nhắc nhở tại chỗ…"
            value={h.ghi_chu}
            onChange={(e) => setH({ ...h, ghi_chu: e.target.value })}
          />
        </Field>
        <div className="btn-row mt" style={{ justifyContent: 'flex-end' }}>
          <button className="btn primary" disabled={thieu || luuMut.isPending} onClick={() => luuMut.mutate()}>
            <Save size={16} /> {luuMut.isPending ? 'Đang lưu…' : 'Lưu phiếu'}
          </button>
        </div>
      </Card>
    </>
  )
}
