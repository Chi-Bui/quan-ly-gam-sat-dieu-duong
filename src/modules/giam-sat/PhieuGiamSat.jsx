// src/modules/giam-sat/PhieuGiamSat.jsx
// Phiếu giám sát quy trình kỹ thuật.
//
// Phần hành chính dùng 4 trường giám sát (KHÔNG dùng mẫu thi "họ tên thí sinh / ngày thi"):
//   Thời gian giám sát · Người giám sát (read-only) · Khoa được giám sát · Người được giám sát
// Thứ tự phụ thuộc: chọn Khoa TRƯỚC → mới đổ danh sách Người được giám sát theo khoa đó.
//
// Bảng kiểm có 2 dạng: phẳng (1→N) và có nhóm (nhóm cha mang điểm cộng dồn,
// tiểu mục X.Y mới là mục lá được chấm). Dòng nhóm in đậm, KHÔNG có ô tick.
//
// Mỗi mục lá có thêm cột HÌNH ẢNH MINH CHỨNG: chụp thẳng bằng camera điện thoại
// hoặc lấy ảnh có sẵn trong máy, nén ngay ở máy rồi tải lên R2 (xem AnhMinhChung).
//
// Điểm hiển thị dấu phẩy (vi-VN), tổng chuẩn 10. Kết quả Đạt/Không đạt do SERVER
// tính lại trong RPC `luu_giam_sat` — phần tính ở đây chỉ để xem trước.
import { useState, useMemo, useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Check, X, Save, ArrowLeft, Info, Printer } from 'lucide-react'
import { rpc } from '../../lib/api'
import { useAuth } from '../../auth/AuthContext'
import { useDonVi, useQuyTrinh, useBangKiem, useCaiDat } from '../../lib/hooks'
import { Card, Field, Badge, Loading, ErrorBox } from '../../components/ui'
import { useToast } from '../../components/ToastContext'
import ChonTimKiem from '../../components/ChonTimKiem'
import KyTen from '../../components/KyTen'
import AnhMinhChung from './AnhMinhChung'
import { diem, phanTram, isoNgayGio } from '../../lib/format'
import { CAP_GIAM_SAT, MAU_CAP_GIAM_SAT, nhanChucDanh, tenDonVi } from '../../lib/constants'

export default function PhieuGiamSat() {
  const { id } = useParams()
  const suaId = id && id !== 'moi' ? Number(id) : null
  const nav = useNavigate()
  const qc = useQueryClient()
  const toast = useToast()
  const { user, laDDTruong, donViKhoa, capGiamSat } = useAuth()

  const { data: donVi = [] } = useDonVi()
  const { data: quyTrinh = [] } = useQuyTrinh()
  const { data: caiDat = {} } = useCaiDat()
  const nguong = Number(caiDat.nguong_dat_giam_sat ?? 90)

  const [h, setH] = useState({
    quy_trinh_id: '',
    don_vi_id: donViKhoa || '',
    nhan_su_id: '',
    nguoi_duoc_gs: '',
    thoi_gian_gs: isoNgayGio(),
    ket_luan: '',
    kien_nghi: '',
    chu_ky: '',
    // ĐD trưởng chọn: 'don_vi' = khoa mình tự chấm, 'cheo' = sang chấm khoa bạn.
    // Phòng ĐD / admin luôn là cấp 'phong', server tự suy ra lại.
    cap_giam_sat: capGiamSat,
  })
  const [cham, setCham] = useState({}) // { [bang_kiem_muc_id]: { dat, diem_dat } }
  const [anh, setAnh] = useState({}) // { [bang_kiem_muc_id]: [đường dẫn ảnh] }
  // Đếm số ảnh đang tải lên: còn dở thì chưa cho lưu, kẻo mất ảnh vừa chọn
  const [dangUpAnh, setDangUpAnh] = useState(0)

  // Nạp phiếu cũ khi sửa
  const { data: phieuCu, isPending: dangTaiPhieu, error: loiPhieu } = useQuery({
    queryKey: ['giam_sat_ct', suaId],
    enabled: Boolean(suaId),
    queryFn: () => rpc('chi_tiet_giam_sat', { p_actor_id: user.id, p_id: suaId }),
  })

  useEffect(() => {
    if (!phieuCu?.phieu) return
    const p = phieuCu.phieu
    setH({
      quy_trinh_id: String(p.quy_trinh_id),
      don_vi_id: String(p.don_vi_id),
      nhan_su_id: p.nhan_su_id ? String(p.nhan_su_id) : '',
      nguoi_duoc_gs: p.nhan_su_id ? '' : p.nguoi_duoc_gs || '',
      thoi_gian_gs: isoNgayGio(p.thoi_gian_gs),
      ket_luan: p.ket_luan || '',
      kien_nghi: p.kien_nghi || '',
      chu_ky: p.chu_ky || '',
      cap_giam_sat: p.cap_giam_sat || capGiamSat,
    })
        const la = (phieuCu.chi_tiet || []).filter(
      (m) => !m.la_nhom && m.dat !== null && m.dat !== undefined,
    )

    setCham(
      Object.fromEntries(
        la.map((m) => [
          m.bang_kiem_muc_id,
          {
            dat: Boolean(m.dat),
            diem_dat: Number(m.diem_dat ?? 0),
          },
        ]),
      ),
    )
    setAnh(
      Object.fromEntries(
        la
          .filter((m) => m.anh_minh_chung?.length)
          .map((m) => [m.bang_kiem_muc_id, m.anh_minh_chung]),
      ),
    )
  }, [phieuCu])

  const { data: bangKiem = [], isPending: dangTaiBK } = useBangKiem(h.quy_trinh_id || null)

  // Danh sách nhân sự CỦA KHOA ĐƯỢC GIÁM SÁT (đổ sau khi chọn khoa)
  const { data: nhanSu = [] } = useQuery({
    queryKey: ['nhan_su_chon', user.id, h.don_vi_id],
    enabled: Boolean(h.don_vi_id),
    queryFn: () =>
      rpc('ds_nhan_su_chon', { p_actor_id: user.id, p_don_vi_id: Number(h.don_vi_id) }),
  })

  const qtHienTai = quyTrinh.find((q) => String(q.id) === String(h.quy_trinh_id))
  // Bảng kiểm Đạt/Không đạt: kết quả = tỉ lệ % số mục đạt, không chấm điểm
  const theoTiLeDat = qtHienTai?.kieu_danh_gia === 'ti_le_dat'
  const soMucLa = bangKiem.filter((m) => !m.la_nhom).length
  const diemToiDa = theoTiLeDat ? soMucLa : Number(qtHienTai?.tong_diem_chuan ?? 10)

  const tinh = useMemo(() => {
  const la = bangKiem.filter((m) => !m.la_nhom)

  // Chỉ tính những mục đã chọn Đạt hoặc Không đạt.
  // Không chọn nút nào = Không áp dụng.
  const apDung = la.filter((m) => cham[m.id] !== undefined)

  const tong = theoTiLeDat
    ? apDung.filter((m) => cham[m.id].dat).length
    : apDung.reduce(
        (s, m) => s + Number(cham[m.id]?.diem_dat ?? 0),
        0,
      )

  const diemToiDaApDung = theoTiLeDat
    ? apDung.length
    : apDung.reduce((s, m) => s + Number(m.diem_toi_da ?? 0), 0)

  const failQuanTrong = apDung.some(
    (m) => m.la_muc_quan_trong && !cham[m.id].dat,
  )

  const tiLe = diemToiDaApDung
    ? (tong / diemToiDaApDung) * 100
    : 0

  return {
    tong,
    tiLe,
    dat: diemToiDaApDung > 0 && tiLe >= nguong && !failQuanTrong,
    failQuanTrong,
    soDaCham: apDung.length,
    soMucLa: la.length,
    soAnh: la.reduce((s, m) => s + (anh[m.id]?.length ?? 0), 0),
    diemToiDaApDung,
  }
}, [bangKiem, cham, anh, nguong, theoTiLeDat])

  const luuMut = useMutation({
    mutationFn: () =>
      rpc('luu_giam_sat', {
        p_actor_id: user.id,
        p_id: suaId,
        p_header: {
          quy_trinh_id: h.quy_trinh_id,
          don_vi_id: h.don_vi_id,
          nhan_su_id: h.nhan_su_id || null,
          nguoi_duoc_gs: h.nhan_su_id ? null : h.nguoi_duoc_gs,
          thoi_gian_gs: new Date(h.thoi_gian_gs).toISOString(),
          ket_luan: h.ket_luan,
          kien_nghi: h.kien_nghi,
          chu_ky: h.chu_ky || '',
          cap_giam_sat: h.cap_giam_sat,
        },
               p_chi_tiet: bangKiem
          .filter((m) => !m.la_nhom)
          .map((m) => ({
            bang_kiem_muc_id: m.id,
            diem_dat: cham[m.id] === undefined
              ? null
              : Number(cham[m.id]?.diem_dat ?? 0),
            dat: cham[m.id] === undefined
              ? null
              : cham[m.id].dat,
            ghi_chu: null,
            anh_minh_chung: anh[m.id] || [],
          })),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['giam_sat'] })
      qc.invalidateQueries({ queryKey: ['thong_ke_gs'] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
      toast.ok('Đã lưu phiếu giám sát')
      nav('/giam-sat')
    },
    onError: (e) => toast.loi(e),
  })

  const doiKhoa = (id) => {
    // Đổi khoa thì reset lại người được giám sát
    setH((s) => ({ ...s, don_vi_id: id, nhan_su_id: '', nguoi_duoc_gs: '' }))
  }

  const laCheo = h.cap_giam_sat === 'cheo'

  const doiHinhThuc = (cap) =>
    setH((s) => ({
      ...s,
      cap_giam_sat: cap,
      // Tự giám sát thì khoá lại khoa của mình; chéo thì để trống cho chọn khoa bạn
      don_vi_id: cap === 'cheo' ? '' : donViKhoa || '',
      nhan_su_id: '',
      nguoi_duoc_gs: '',
    }))

  const doiQuyTrinh = (id) => {
    setH((s) => ({ ...s, quy_trinh_id: id }))
    setCham({})
    setAnh({})
  }

  // AnhMinhChung trả về hàm cập nhật để hai lần chọn ảnh liên tiếp không đè nhau
  const doiAnh = (m, capNhat) => setAnh((s) => ({ ...s, [m.id]: capNhat(s[m.id] || []) }))

    // 3 trạng thái:
  // true  = Đạt
  // false = Không đạt
  // không có thuộc tính trong cham = Không áp dụng
  const tick = (m, dat) =>
    setCham((s) => {
      const hienTai = s[m.id]

      // Bấm lại đúng nút đang chọn thì bỏ chọn -> Không áp dụng
      if (hienTai && hienTai.dat === dat) {
        const moi = { ...s }
        delete moi[m.id]
        return moi
      }

      return {
        ...s,
        [m.id]: {
          dat,
          diem_dat: dat ? Number(m.diem_toi_da) : 0,
        },
      }
    })

  const doiDiem = (m, v) => {
    const d = Math.max(0, Math.min(Number(m.diem_toi_da), Number(String(v).replace(',', '.')) || 0))
    setCham((s) => ({ ...s, [m.id]: { dat: d >= Number(m.diem_toi_da), diem_dat: d } }))
  }

  if (suaId && dangTaiPhieu) return <Loading text="Đang tải phiếu…" />
  if (loiPhieu) return <ErrorBox error={loiPhieu} />

  // Bắt buộc người giám sát ký phiếu (server cũng chặn lại trong luu_giam_sat)
  const chuaKy = !h.chu_ky
  const thieu =
    !h.quy_trinh_id || !h.don_vi_id || (!h.nhan_su_id && !h.nguoi_duoc_gs.trim()) || chuaKy
  const nhacKy = chuaKy && (
    <a
      href="#ky-ten-giam-sat"
      className="small nowrap"
      style={{ color: 'var(--danger)', alignSelf: 'center' }}
      onClick={(e) => {
        e.preventDefault()
        document.getElementById('ky-ten-giam-sat')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      }}
    >
      Chưa ký tên người giám sát ↓
    </a>
  )

  return (
    <>
      <div className="page-head">
        <button className="btn ghost icon" onClick={() => nav('/giam-sat')} aria-label="Quay lại">
          <ArrowLeft size={19} />
        </button>
        <div>
          <h1>{suaId ? 'Sửa phiếu giám sát' : 'Phiếu giám sát quy trình kỹ thuật'}</h1>
          <p>
            Cấp giám sát:{' '}
            <Badge tone={MAU_CAP_GIAM_SAT[h.cap_giam_sat] || 'info'}>
              {CAP_GIAM_SAT[h.cap_giam_sat]}
            </Badge>{' '}
            {laDDTruong ? '— chọn hình thức ở ô bên dưới' : '— do vai trò tài khoản quyết định'}
          </p>
        </div>
        <span className="spacer" />
        <div className="btn-row">
          {nhacKy}
          <button className="btn" onClick={() => window.print()}>
            <Printer size={16} /> In phiếu
          </button>
          <button
            className="btn primary"
            disabled={thieu || luuMut.isPending || dangUpAnh > 0 || !bangKiem.length}
            onClick={() => luuMut.mutate()}
          >
            <Save size={16} /> {luuMut.isPending ? 'Đang lưu…' : 'Lưu phiếu'}
          </button>
        </div>
      </div>

      {/* ── Phần hành chính ── */}
      <Card title="Thông tin giám sát" className="mb">
        <div className="form-grid">
          <Field label="Quy trình kỹ thuật" required>
            <ChonTimKiem
              value={h.quy_trinh_id}
              onChange={doiQuyTrinh}
              placeholder="— Chọn quy trình —"
              options={[
                { value: '', label: '— Chọn quy trình —' },
                ...quyTrinh.map((q) => ({ value: q.id, label: `${q.ma ? `${q.ma} — ` : ''}${q.ten}` })),
              ]}
            />
          </Field>

          <Field label="Thời gian giám sát" required>
            <input
              type="datetime-local"
              className="input"
              value={h.thoi_gian_gs}
              onChange={(e) => setH({ ...h, thoi_gian_gs: e.target.value })}
            />
          </Field>

          <Field label="Người giám sát" hint="Tự lấy theo tài khoản đăng nhập">
            <input className="input" value={user.ho_ten} disabled />
          </Field>

          {laDDTruong && (
            <Field label="Hình thức giám sát" required hint="Chọn trước khi chấm bảng kiểm">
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
            hint={
              laDDTruong && !laCheo
                ? 'Khoá theo đơn vị của bạn'
                : laCheo
                  ? 'Chọn khoa bạn sang giám sát chéo'
                  : 'Phòng ĐD chọn khoa xuống giám sát'
            }
          >
            <ChonTimKiem
              value={h.don_vi_id}
              onChange={doiKhoa}
              disabled={laDDTruong && !laCheo}
              placeholder="— Chọn khoa —"
              options={[
                { value: '', label: '— Chọn khoa —' },
                // Giám sát chéo thì bỏ chính khoa của mình khỏi danh sách
                ...donVi
                  .filter((d) => !laCheo || String(d.id) !== String(donViKhoa))
                  .map((d) => ({ value: d.id, label: tenDonVi(d) })),
              ]}
            />
          </Field>

          <Field
            label="Người được giám sát"
            required
            hint={h.don_vi_id ? 'Danh sách lọc theo khoa đã chọn' : 'Chọn khoa trước'}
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

          <Field label="Hoặc nhập tên tự do" hint="Dùng khi người được giám sát chưa có trong danh mục nhân sự">
            <input
              className="input"
              value={h.nguoi_duoc_gs}
              disabled={Boolean(h.nhan_su_id)}
              placeholder="Họ và tên"
              onChange={(e) => setH({ ...h, nguoi_duoc_gs: e.target.value })}
            />
          </Field>
        </div>
      </Card>

      {/* ── Bảng kiểm ── */}
      {!h.quy_trinh_id ? (
        <Card>
          <div className="alert info">
            <Info size={17} />
            <span>Chọn quy trình kỹ thuật để nạp bảng kiểm.</span>
          </div>
        </Card>
      ) : dangTaiBK ? (
        <Loading text="Đang nạp bảng kiểm…" />
      ) : !bangKiem.length ? (
        <Card>
          <div className="alert warn">
            <Info size={17} />
            <span>
              Quy trình này chưa có bảng kiểm. Vào <b>Cấu hình → Quy trình kỹ thuật</b> để thêm các
              mục chấm.
            </span>
          </div>
        </Card>
      ) : (
        <Card
  title={`Bảng kiểm — ${qtHienTai?.ten || ''}`}
  tight
  actions={
    <div className="btn-row">
      <Badge
        tone={qtHienTai?.bo_phan_giam_sat === 'ksnk' ? 'warning' : 'brand'}
      >
        {qtHienTai?.bo_phan_giam_sat === 'ksnk'
          ? 'Kiểm soát nhiễm khuẩn'
          : 'Quy trình kỹ thuật'}
      </Badge>
      <span className="small muted">
        Đã chấm {tinh.soDaCham}/{tinh.soMucLa} mục
        {theoTiLeDat
          ? ' · đánh giá Đạt/Không đạt'
          : ` · thang điểm ${diem(diemToiDa)}`}
        {tinh.soAnh > 0 && ` · ${tinh.soAnh} ảnh minh chứng`}
      </span>
    </div>
  }
>
          {bangKiem.map((m) =>
            m.la_nhom ? (
              <div key={m.id} className="phieu-muc nhom">
                <span className="ma">{m.ma_muc}</span>
                <span className="nd">{m.noi_dung}</span>
                {!theoTiLeDat && (
                  <span className="cham">
                    <span className="dm">{diem(m.diem_toi_da)} đ</span>
                  </span>
                )}
              </div>
            ) : (
              <div key={m.id} className="phieu-muc">
                <span className="ma">{m.ma_muc}</span>
                <span className="nd">
                  {m.noi_dung}
                  {m.la_muc_quan_trong && <div className="qt">● Mục quan trọng — không đạt là trượt cả quy trình</div>}
                </span>
                <div className="phieu-hang">
                  <AnhMinhChung
                    anh={anh[m.id] || []}
                    nhan={m.ma_muc}
                    onChange={(capNhat) => doiAnh(m, capNhat)}
                    onBusy={(dang) => setDangUpAnh((n) => n + (dang ? 1 : -1))}
                  />
                  <span className="cham">
                    {!theoTiLeDat && (
                      <>
                        <ONhapDiem
                          giaTri={cham[m.id]?.diem_dat ?? 0}
                          nhan={`Điểm mục ${m.ma_muc}`}
                          onDoi={(v) => doiDiem(m, v)}
                        />
                        <span className="dm">/ {diem(m.diem_toi_da)}</span>
                      </>
                    )}
                    <button
                      className={`tick${cham[m.id]?.dat ? ' on' : ''}`}
                      onClick={() => tick(m, true)}
                      title="Đạt"
                      aria-label={`Mục ${m.ma_muc} đạt`}
                    >
                      <Check size={16} />
                    </button>
                    <button
                      className={`tick off${cham[m.id] && !cham[m.id].dat ? ' on' : ''}`}
                      onClick={() => tick(m, false)}
                      title="Không đạt"
                      aria-label={`Mục ${m.ma_muc} không đạt`}
                    >
                      <X size={16} />
                    </button>
                  </span>
                </div>
              </div>
            ),
          )}

          <div className="phieu-tong">
            <div>
              <div className="small muted">{theoTiLeDat ? 'Số mục đạt' : 'Tổng điểm'}</div>
              <div className="big">
  {diem(tinh.tong)} <span className="muted small">/ {diem(tinh.diemToiDaApDung)}</span>
</div>
            </div>
            <div>
              <div className="small muted">{theoTiLeDat ? 'Kết quả' : 'Tỉ lệ'}</div>
              <div className="big">{theoTiLeDat ? `Đạt ${phanTram(tinh.tiLe)}` : phanTram(tinh.tiLe)}</div>
            </div>
            {!theoTiLeDat && <div>
              <div className="small muted">Kết quả (ngưỡng {nguong}%)</div>
              <Badge tone={tinh.dat ? 'ok' : 'danger'}>{tinh.dat ? 'ĐẠT' : 'KHÔNG ĐẠT'}</Badge>
              {tinh.failQuanTrong && (
                <div className="small" style={{ color: 'var(--danger)' }}>
                  Có mục quan trọng không đạt
                </div>
              )}
            </div>}
            <span className="spacer" style={{ flex: 1 }} />
            {nhacKy}
            <button
              className="btn primary"
              disabled={thieu || luuMut.isPending || dangUpAnh > 0}
              onClick={() => luuMut.mutate()}
            >
              <Save size={16} /> {dangUpAnh > 0 ? 'Đang tải ảnh…' : 'Lưu phiếu'}
            </button>
          </div>
        </Card>
      )}

      {/* ── Kết luận & kiến nghị ── */}
      <Card title="Kết luận của người giám sát" className="mt">
        <div className="form-grid">
          <Field label="Nhận xét / kết luận" full>
            <textarea className="textarea" value={h.ket_luan} onChange={(e) => setH({ ...h, ket_luan: e.target.value })} />
          </Field>
          <Field label="Kiến nghị" full>
            <textarea className="textarea" value={h.kien_nghi} onChange={(e) => setH({ ...h, kien_nghi: e.target.value })} />
          </Field>
        </div>
        <div className="form-grid mt" id="ky-ten-giam-sat">
          <Field
            label="Chữ ký người giám sát"
            required
            full
            hint={`Bắt buộc ký trước khi lưu phiếu; chữ ký lưu cùng phiếu và hiện ở bản in — ${user.ho_ten}`}
          >
            <KyTen value={h.chu_ky} onChange={(v) => setH((s) => ({ ...s, chu_ky: v }))} />
          </Field>
        </div>
      </Card>
    </>
  )
}

/**
 * Ô nhập điểm — giữ nguyên chuỗi người dùng đang gõ để đánh được số thập phân
 * ("0,5" / "1,5" / "2,5"). Nếu ép định dạng ngay từng ký tự thì dấu phẩy vừa gõ
 * sẽ bị nuốt mất và không bao giờ nhập được phần thập phân.
 */
function ONhapDiem({ giaTri, nhan, onDoi }) {
  const [txt, setTxt] = useState(diem(giaTri))
  const [dangGo, setDangGo] = useState(false)

  // Điểm đổi từ nơi khác (bấm nút Đạt/Không đạt, nạp phiếu cũ) thì đồng bộ lại.
  useEffect(() => {
    if (!dangGo) setTxt(diem(giaTri))
  }, [giaTri, dangGo])

  return (
    <input
      className="input"
      style={{ width: 62, textAlign: 'right' }}
      inputMode="decimal"
      value={txt}
      aria-label={nhan}
      onFocus={(e) => {
        setDangGo(true)
        e.target.select()
      }}
      onBlur={() => {
        setDangGo(false)
        setTxt(diem(giaTri))
      }}
      onChange={(e) => {
        // Chỉ nhận chữ số và một dấu thập phân (chấp nhận cả , và .)
        const v = e.target.value.replace(/[^\d.,]/g, '').replace(/([.,])(?=.*[.,])/g, '')
        setTxt(v)
        onDoi(v)
      }}
    />
  )
}
