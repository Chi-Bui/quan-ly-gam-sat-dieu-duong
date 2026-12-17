// src/modules/bao-cao/BaoCaoNgay.jsx
// 5c — Báo cáo ngày của đơn vị. Ba khối dùng ba biểu mẫu khác nhau; hiện mới có
// biểu mẫu khối lâm sàng (khoa khối Nội + khối Ngoại), hai khối còn lại đang xây.
// Các ô suy ra được (tổng vắng, số ĐD trực tiếp chăm sóc, tỉ lệ ĐD/NB, tỉ lệ sử
// dụng giường) không nhập tay mà tính ngay trên biểu mẫu, nên báo cáo không bao
// giờ lệch với số đã nhập.
//
// Màn danh sách là nơi TRA CỨU các phiếu đã nộp: lọc theo Tất cả / theo tháng /
// theo khoảng ngày, mỗi dòng là một phiếu của một khoa trong một ngày. Việc nhập
// phiếu mới nằm ở nút "Tạo báo cáo" (chọn ngày → chọn khoa chưa nộp → điền biểu
// mẫu); mỗi khoa chỉ có đúng một phiếu cho một ngày (ràng buộc ở CSDL).
import { useState, useMemo, useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { PencilLine, Download, AlertTriangle, Check, Eye, X, Plus, Trash2, Search } from 'lucide-react'
import { rpc } from '../../lib/api'
import { useAuth } from '../../auth/AuthContext'
import { Card, Field, Badge, Loading, ErrorBox } from '../../components/ui'
import DataTable from '../../components/DataTable'
import ChonTimKiem from '../../components/ChonTimKiem'
import NhapNgay from '../../components/NhapNgay'
import Modal, { XacNhan } from '../../components/Modal'
import { useToast } from '../../components/ToastContext'
import {
  isoNgay, ngay, so, phanTram, diem, laNgayBaoCao, DANH_SACH_THANG, DANH_SACH_NAM,
} from '../../lib/format'
import { KHOI_DON_VI, tenDonVi } from '../../lib/constants'
import { useCaiDat } from '../../lib/hooks'

const KHOI = [
  { id: 'lam_sang', nhan: 'Khối lâm sàng', mo: true },
  { id: 'cls', nhan: 'Khối CLS', mo: false },
  { id: 'co_quan', nhan: 'Khối cơ quan', mo: false },
]

const RONG = {
  nghi_truc: 0, nghi_phep: 0, cong_tac: 0, vong_ngoai: 0,
  so_bn_dieu_tri: 0, giuong_ke_hoach: 0, nb_csc1: 0, nb_csc2_3: 0, y_kien: '',
}

/**
 * Dựng biểu mẫu từ một dòng danh sách. Khoa chưa báo cáo thì số giường lấy sẵn
 * từ danh mục đơn vị (Cấu hình → Đơn vị / khoa) — vẫn sửa được nếu hôm đó kê khác.
 */
const moBieuMau = (r) => ({
  ...RONG,
  ...r,
  giuong_ke_hoach: r.bao_cao_id ? r.giuong_ke_hoach : (r.giuong_ke_hoach_dv ?? 0),
})

const n0 = (v) => Number(v) || 0
export const tongVang = (r) => n0(r.nghi_truc) + n0(r.nghi_phep) + n0(r.cong_tac)
export const soCoMat = (r) => n0(r.tong_dd) - tongVang(r)
/** ĐD trực tiếp chăm sóc = số có mặt − số vòng ngoài (lĩnh thuốc, chạy ngoài…). */
export const trucTiepCS = (r) => Math.max(0, soCoMat(r) - n0(r.vong_ngoai))
/** Tỉ lệ ĐD/NB đọc là "1 điều dưỡng chăm mấy người bệnh". */
export const tiLeDdNb = (r) => (n0(r.truc_tiep_cham_soc) ? n0(r.so_bn_dieu_tri) / n0(r.truc_tiep_cham_soc) : null)
export const tiLeGiuong = (r) => (n0(r.giuong_ke_hoach) ? (n0(r.so_bn_dieu_tri) / n0(r.giuong_ke_hoach)) * 100 : null)

export default function BaoCaoNgay() {
  const { user, laDDTruong, laAdmin, chiXem } = useAuth()
  const qc = useQueryClient()
  const toast = useToast()

  const now = new Date()
  const [khoi, setKhoi] = useState('lam_sang')
  const [cheDo, setCheDo] = useState('tat_ca') // 'tat_ca' | 'thang' | 'khoang' — mặc định Tất cả
  const [ky, setKy] = useState({ thang: now.getMonth() + 1, nam: now.getFullYear() })
  const [khoang, setKhoang] = useState({ tu: isoNgay(), den: isoNgay() })
  const [tuKhoa, setTuKhoa] = useState('')

  const [taoMoi, setTaoMoi] = useState(false) // mở modal tạo báo cáo
  const [form, setForm] = useState(null)      // biểu mẫu nhập / sửa
  const [xem, setXem] = useState(null)        // xem chi tiết một phiếu
  const [xoa, setXoa] = useState(null)        // xác nhận xoá

  const khoiHienTai = KHOI.find((k) => k.id === khoi)

  // Khoảng ngày gửi lên server theo chế độ lọc. Tất cả → không giới hạn.
  const kyLoc = useMemo(() => {
    if (cheDo === 'thang') {
      const p = (n) => String(n).padStart(2, '0')
      const cuoi = new Date(ky.nam, ky.thang, 0).getDate() // ngày cuối tháng
      return { tu: `${ky.nam}-${p(ky.thang)}-01`, den: `${ky.nam}-${p(ky.thang)}-${p(cuoi)}` }
    }
    if (cheDo === 'khoang') return { tu: khoang.tu || null, den: khoang.den || null }
    return { tu: null, den: null }
  }, [cheDo, ky, khoang])

  const { data: rows = [], isPending: isLoading, error } = useQuery({
    queryKey: ['bao_cao_ngay', 'ky', user.id, khoi, kyLoc],
    enabled: khoiHienTai.mo,
    queryFn: () =>
      rpc('ds_bao_cao_ngay_ky', {
        p_actor_id: user.id, p_khoi: khoi, p_tu: kyLoc.tu, p_den: kyLoc.den,
      }),
  })

  const luuMut = useMutation({
    mutationFn: (f) =>
      rpc('luu_bao_cao_ngay', {
        p_actor_id: user.id,
        p_don_vi_id: f.don_vi_id,
        p_ngay: f.ngay,
        p_data: {
          nghi_truc: n0(f.nghi_truc),
          nghi_phep: n0(f.nghi_phep),
          cong_tac: n0(f.cong_tac),
          vong_ngoai: n0(f.vong_ngoai),
          so_bn_dieu_tri: n0(f.so_bn_dieu_tri),
          giuong_ke_hoach: n0(f.giuong_ke_hoach),
          nb_csc1: n0(f.nb_csc1),
          nb_csc2_3: n0(f.nb_csc2_3),
          y_kien: f.y_kien || '',
        },
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['bao_cao_ngay'] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
      toast.ok('Đã lưu báo cáo ngày')
      setForm(null)
    },
    onError: (e) => toast.loi(e),
  })

  const xoaMut = useMutation({
    mutationFn: (id) => rpc('xoa_bao_cao_ngay', { p_actor_id: user.id, p_id: id }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['bao_cao_ngay'] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
      toast.ok('Đã xoá báo cáo ngày')
      setXoa(null)
    },
    onError: (e) => toast.loi(e),
  })

  const xuatExcel = async () => {
    const XLSX = await import('xlsx')
    const ws = XLSX.utils.json_to_sheet(
      rows.map((r) => ({
        Ngày: ngay(r.ngay),
        Khối: KHOI_DON_VI[r.khoi] || r.khoi || '',
        Khoa: r.ten,
        'Người báo cáo': r.nguoi_bao_cao || '',
        'Tổng số điều dưỡng': n0(r.tong_dd),
        'Tổng số vắng': tongVang(r),
        'Nghỉ trực': r.nghi_truc ?? '',
        'Nghỉ phép/tranh thủ/thai sản': r.nghi_phep ?? '',
        'Công tác': r.cong_tac ?? '',
        'Số ĐD có mặt': soCoMat(r),
        'Số ĐD vòng ngoài': r.vong_ngoai ?? '',
        'Trực tiếp chăm sóc NB': r.truc_tiep_cham_soc ?? '',
        'Số BN điều trị': r.so_bn_dieu_tri ?? '',
        'Tỷ lệ ĐD/NB': tiLeDdNb(r) ? Number(tiLeDdNb(r).toFixed(2)) : '',
        'Số giường kế hoạch': r.giuong_ke_hoach ?? '',
        'Tỷ lệ SD giường (%)': tiLeGiuong(r) ? Number(tiLeGiuong(r).toFixed(1)) : '',
        'Số NB CSC1': r.nb_csc1 ?? '',
        'Số NB CSC2-3': r.nb_csc2_3 ?? '',
        'Ý kiến khác': r.y_kien || '',
      })),
    )
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Bao cao ngay')
    const hau =
      cheDo === 'tat_ca' ? 'tat-ca'
        : cheDo === 'thang' ? `thang-${ky.thang}-${ky.nam}`
          : `${khoang.tu}-den-${khoang.den}`
    XLSX.writeFile(wb, `bao-cao-ngay-${hau}.xlsx`)
  }

  const cols = [
    {
      key: 'ngay',
      nhan: 'Ngày',
      width: '9%',
      render: (r) => <span className="nowrap small">{ngay(r.ngay)}</span>,
    },
    { key: 'khoi', nhan: 'Khối', width: '8%', anDesktop: false, render: (r) => KHOI_DON_VI[r.khoi] || r.khoi || '—' },
    {
      key: 'ten',
      nhan: 'Khoa',
      width: '15%',
      mobileTieuDe: true,
      timKiemThem: ['ma'],
      render: (r) => (
        <>
          <b>{r.ten}</b>
          <div className="small muted">{r.ma}</div>
        </>
      ),
    },
    { key: 'nguoi_bao_cao', nhan: 'Người báo cáo', width: '12%', render: (r) => r.nguoi_bao_cao || '—' },
    { key: 'tong_dd', nhan: 'Tổng ĐD', num: true, width: '6%', render: (r) => so(r.tong_dd) },
    {
      key: '_vang',
      nhan: 'Vắng',
      num: true,
      width: '6%',
      sortable: false,
      render: (r) => (
        <span title={`Nghỉ trực ${r.nghi_truc} · Nghỉ phép ${r.nghi_phep} · Công tác ${r.cong_tac}`}>
          {so(tongVang(r))}
        </span>
      ),
    },
    { key: 'vong_ngoai', nhan: 'Vòng ngoài', num: true, width: '7%', render: (r) => so(r.vong_ngoai) },
    { key: 'truc_tiep_cham_soc', nhan: 'Trực tiếp CS', num: true, width: '8%', render: (r) => so(r.truc_tiep_cham_soc) },
    { key: 'so_bn_dieu_tri', nhan: 'Số BN', num: true, width: '6%', render: (r) => so(r.so_bn_dieu_tri) },
    {
      key: '_ti_le_dd',
      nhan: 'ĐD/NB',
      width: '8%',
      sortable: false,
      render: (r) => (tiLeDdNb(r) ? `1 : ${diem(tiLeDdNb(r).toFixed(1))}` : '—'),
    },
    {
      key: '_ti_le_giuong',
      nhan: 'SD giường',
      width: '8%',
      sortable: false,
      render: (r) => (tiLeGiuong(r) === null ? '—' : phanTram(tiLeGiuong(r).toFixed(1))),
    },
    { key: 'nb_csc1', nhan: 'CSC1', num: true, width: '5%', anDesktop: true, render: (r) => so(r.nb_csc1) },
    { key: 'nb_csc2_3', nhan: 'CSC2-3', num: true, width: '5%', anDesktop: true, render: (r) => so(r.nb_csc2_3) },
    { key: 'y_kien', nhan: 'Ý kiến khác', anDesktop: true },
    {
      key: '_actions',
      nhan: '',
      sortable: false,
      timKiem: false,
      render: (r) => {
        // Chỉ người tạo phiếu hoặc admin mới sửa/xoá được.
        const coSua = !chiXem && (laAdmin || r.nguoi_bao_cao_id === user.id)
        return (
          <div className="btn-row" style={{ justifyContent: 'flex-end' }}>
            <button className="btn sm" onClick={() => setXem(r)} title="Xem chi tiết">
              <Eye size={15} /> Xem
            </button>
            {coSua && (
              <>
                <button className="btn sm" onClick={() => setForm(moBieuMau(r))} title="Sửa phiếu">
                  <PencilLine size={15} /> Sửa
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
          <h1>Báo cáo ngày</h1>
          <p>
            {laDDTruong ? `Khoa: ${user.ten_don_vi}` : 'Toàn viện'}
            {khoiHienTai.mo && ` · ${rows.length} phiếu`}
          </p>
        </div>
        <span className="spacer" />
        <div className="btn-row">
          {khoiHienTai.mo && (
            <button className="btn" onClick={xuatExcel} disabled={!rows.length}>
              <Download size={16} /> Xuất Excel
            </button>
          )}
          {khoiHienTai.mo && !chiXem && (
            <button className="btn primary" onClick={() => setTaoMoi(true)}>
              <Plus size={16} /> Tạo báo cáo
            </button>
          )}
        </div>
      </div>

      <div className="tabs">
        {KHOI.map((k) => (
          <button
            key={k.id}
            className={`tab${khoi === k.id ? ' active' : ''}`}
            onClick={() => setKhoi(k.id)}
          >
            {k.nhan}
          </button>
        ))}
      </div>

      <div className="toolbar">
        <Field label="Tìm kiếm">
          <div style={{ position: 'relative' }}>
            <Search size={15} style={{ position: 'absolute', left: 10, top: 10, color: 'var(--text-3)' }} />
            <input
              className="input"
              style={{ paddingLeft: 31 }}
              placeholder="Khoa, người báo cáo…"
              value={tuKhoa}
              onChange={(e) => setTuKhoa(e.target.value)}
            />
          </div>
        </Field>
        <Field label="Khoảng thời gian">
          <div className="btn-row" style={{ flexWrap: 'nowrap' }}>
            {[['tat_ca', 'Tất cả'], ['thang', 'Theo tháng'], ['khoang', 'Khoảng ngày']].map(([id, nhan]) => (
              <button
                key={id}
                type="button"
                className={`btn sm${cheDo === id ? ' primary' : ''}`}
                style={{ flex: 1 }}
                onClick={() => setCheDo(id)}
              >
                {nhan}
              </button>
            ))}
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
        {cheDo === 'khoang' && (
          <>
            <Field label="Từ ngày">
              <NhapNgay
                value={khoang.tu}
                onChange={(v) => setKhoang({ ...khoang, tu: v })}
              />
            </Field>
            <Field label="Đến ngày">
              <NhapNgay
                value={khoang.den}
                onChange={(v) => setKhoang({ ...khoang, den: v })}
              />
            </Field>
          </>
        )}
      </div>

      {!khoiHienTai.mo ? (
        <Card>
          <div className="alert warn">
            <AlertTriangle size={17} />
            <span>
              Biểu mẫu báo cáo ngày cho <b>{khoiHienTai.nhan}</b> đang được xây dựng. Hiện mới dùng
              được biểu mẫu của khối lâm sàng (các khoa khối Nội và khối Ngoại).
            </span>
          </div>
        </Card>
      ) : (
        <>
          <ErrorBox error={error} />
          <Card tight>
            {isLoading ? (
              <Loading />
            ) : (
              <DataTable
                cols={cols}
                rows={rows}
                tuKhoa={tuKhoa}
                emptyText="Chưa có báo cáo ngày nào trong khoảng thời gian này"
              />
            )}
          </Card>
        </>
      )}

      {taoMoi && (
        <TaoBaoCaoNgay
          khoi={khoi}
          userId={user.id}
          donViMacDinh={user.don_vi_id}
          onChon={(row, d) => {
            setTaoMoi(false)
            setForm(moBieuMau({ ...row, ngay: d }))
          }}
          onClose={() => setTaoMoi(false)}
        />
      )}

      {xem && (
        <ChiTietBaoCaoNgay
          bc={xem}
          onSua={
            chiXem || !(laAdmin || xem.nguoi_bao_cao_id === user.id)
              ? null
              : () => {
                  setXem(null)
                  setForm(moBieuMau(xem))
                }
          }
          onClose={() => setXem(null)}
        />
      )}

      {form && (
        <FormBaoCaoNgay
          key={`${form.don_vi_id}-${form.ngay}`}
          form={form}
          nguoiBaoCao={user.ho_ten}
          dangLuu={luuMut.isPending}
          onLuu={(f) => luuMut.mutate(f)}
          onClose={() => setForm(null)}
        />
      )}

      <XacNhan
        open={Boolean(xoa)}
        danger
        title="Xoá báo cáo ngày"
        message={`Xoá báo cáo ngày ${ngay(xoa?.ngay)} của khoa "${xoa?.ten}"? Thao tác này không hoàn tác được và sẽ làm thay đổi số liệu thống kê.`}
        okText="Xoá"
        onOk={() => xoaMut.mutate(xoa.bao_cao_id)}
        onCancel={() => setXoa(null)}
      />
    </>
  )
}

/* ─────────────── Tạo báo cáo mới: chọn ngày → chọn khoa chưa nộp ─────────────── */

function TaoBaoCaoNgay({ khoi, userId, donViMacDinh, onChon, onClose }) {
  const [d, setD] = useState(isoNgay())
  const [donVi, setDonVi] = useState('')

  const { data: caiDat = {} } = useCaiDat()
  const dungNgay = laNgayBaoCao(
    d, caiDat.bao_cao_ngay_thu, caiDat.bao_cao_ngay_nghi_le,
    caiDat.bao_cao_ngay_le_tu_dong !== '0',
  )

  // Danh sách khoa của khối trong ngày đã chọn — lọc ra khoa CHƯA có báo cáo.
  const { data: rows = [], isPending } = useQuery({
    queryKey: ['bao_cao_ngay', 'chon', userId, d, khoi],
    enabled: Boolean(d),
    queryFn: () => rpc('ds_bao_cao_ngay', { p_actor_id: userId, p_ngay: d, p_khoi: khoi }),
  })
  const chuaNop = rows.filter((r) => !r.bao_cao_id)
  const chon = chuaNop.find((r) => String(r.don_vi_id) === String(donVi))

  // Tự chọn sẵn khoa theo tài khoản đăng nhập (ĐD trưởng chỉ có đúng khoa mình),
  // miễn là khoa đó chưa nộp báo cáo ngày đã chọn. Đổi ngày sẽ bỏ chọn rồi effect
  // này chọn lại nếu khoa vẫn còn trong danh sách chưa nộp.
  useEffect(() => {
    if (donVi || !donViMacDinh) return
    if (chuaNop.some((r) => String(r.don_vi_id) === String(donViMacDinh))) {
      setDonVi(String(donViMacDinh))
    }
  }, [rows, donVi, donViMacDinh]) // eslint-disable-line react-hooks/exhaustive-deps

  const doiNgay = (v) => {
    if (!v) return
    const ng = v > isoNgay() ? isoNgay() : v // chặn cả khi gõ tay vượt hôm nay
    setD(ng)
    setDonVi('') // danh sách khoa chưa nộp đổi theo ngày, bỏ lựa chọn cũ
  }

  return (
    <Modal
      open
      title="Tạo báo cáo ngày"
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose}>
            Huỷ
          </button>
          <button className="btn primary" disabled={!chon} onClick={() => onChon(chon, d)}>
            <Check size={16} /> Tiếp tục nhập
          </button>
        </>
      }
    >
      <div className="form-grid">
        <Field label="Ngày báo cáo" hint="Gõ tay dd/mm/yyyy · báo bù ngày trước được, không nhận ngày chưa tới">
          <NhapNgay value={d} onChange={doiNgay} />
        </Field>
        <Field
          label="Khoa"
          hint={chuaNop.length ? 'Chỉ hiện khoa chưa có báo cáo ngày này' : undefined}
        >
          <ChonTimKiem
            value={donVi}
            onChange={setDonVi}
            placeholder={isPending ? 'Đang tải…' : chuaNop.length ? '— Chọn khoa —' : 'Không còn khoa nào'}
            options={chuaNop.map((r) => ({
              value: r.don_vi_id,
              label: tenDonVi(r),
            }))}
          />
        </Field>
      </div>

      {!dungNgay && (
        <div className="alert info mt">
          <AlertTriangle size={16} />
          <span className="small">
            {ngay(d)} không thuộc ngày phải nộp báo cáo (nghỉ / lễ theo quy định). Vẫn nhập bù được,
            chỉ là hệ thống không tính là thiếu báo cáo.
          </span>
        </div>
      )}

      {!isPending && !chuaNop.length && (
        <div className="alert ok mt">
          <Check size={16} />
          <span className="small">Tất cả khoa trong khối đã có báo cáo cho ngày {ngay(d)}.</span>
        </div>
      )}
    </Modal>
  )
}

/* ─────────────── Biểu mẫu khối lâm sàng ─────────────── */

function FormBaoCaoNgay({ form, nguoiBaoCao, dangLuu, onLuu, onClose }) {
  const [f, setF] = useState(form)
  const dat = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const oSo = (k, nhan, goiY) => (
    <Field label={nhan} hint={goiY}>
      <input type="number" min="0" className="input" value={f[k] ?? 0} onChange={dat(k)} />
    </Field>
  )

  const vang = tongVang(f)
  const coMat = soCoMat(f)
  const trucTiep = trucTiepCS(f)
  const tiLe = tiLeDdNb({ ...f, truc_tiep_cham_soc: trucTiep })
  const giuong = tiLeGiuong(f)

  return (
    <Modal
      open
      wide
      title={`Báo cáo ngày ${ngay(f.ngay)} — ${form.ten}`}
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose}>
            Huỷ
          </button>
          <button className="btn primary" disabled={dangLuu} onClick={() => onLuu(f)}>
            <Check size={16} /> {dangLuu ? 'Đang lưu…' : 'Lưu báo cáo'}
          </button>
        </>
      }
    >
      <div className="form-grid">
        <Field label="Khối">
          <input className="input" value={KHOI_DON_VI[form.khoi] || form.khoi || ''} disabled />
        </Field>
        <Field label="Khoa">
          <input className="input" value={form.ten} disabled />
        </Field>
        <Field label="Người báo cáo" hint="Tự lấy theo tài khoản đăng nhập">
          <input className="input" value={nguoiBaoCao} disabled />
        </Field>
        <Field label="Tổng số điều dưỡng" hint="Tự đếm hồ sơ nhân sự đang làm việc của khoa">
          <input className="input" value={so(f.tong_dd)} disabled />
        </Field>

        <span className="form-sep">Nhân lực trong ngày</span>

        {oSo('nghi_truc', 'Số nghỉ trực')}
        {oSo('nghi_phep', 'Số nghỉ phép / tranh thủ / thai sản')}
        {oSo('cong_tac', 'Số đi công tác')}
        <Field label="Tổng số vắng" hint="Nghỉ trực + nghỉ phép + công tác">
          <input
            className={`input${coMat < 0 ? ' loi' : ''}`}
            value={`${so(vang)}  (có mặt ${so(coMat)})`}
            disabled
          />
        </Field>
        {oSo('vong_ngoai', 'Số ĐD vòng ngoài', 'Lĩnh thuốc, chạy ngoài…')}
        <Field label="Số ĐD trực tiếp chăm sóc NB" hint="Số có mặt − số vòng ngoài">
          <input
            className={`input${n0(f.vong_ngoai) > coMat ? ' loi' : ''}`}
            value={so(trucTiep)}
            disabled
          />
        </Field>

        <span className="form-sep">Người bệnh</span>

        {oSo('so_bn_dieu_tri', 'Số người bệnh điều trị')}
        <Field
          label="Số giường kế hoạch"
          hint={
            form.giuong_ke_hoach_dv
              ? `Danh mục đơn vị ghi ${so(form.giuong_ke_hoach_dv)} giường — sửa nếu hôm nay kê khác`
              : 'Chưa khai trong danh mục đơn vị — vào Cấu hình → Đơn vị / khoa để đỡ phải gõ lại'
          }
        >
          <input
            type="number"
            min="0"
            className="input"
            value={f.giuong_ke_hoach ?? 0}
            onChange={dat('giuong_ke_hoach')}
          />
        </Field>
        <Field label="Tỷ lệ ĐD/NB" hint="1 điều dưỡng trực tiếp chăm sóc bao nhiêu người bệnh">
          <input className="input" value={tiLe ? `1 : ${diem(tiLe.toFixed(1))}` : '—'} disabled />
        </Field>
        <Field label="Tỷ lệ sử dụng giường" hint="Số BN điều trị / số giường kế hoạch">
          <input className="input" value={giuong === null ? '—' : phanTram(giuong.toFixed(1))} disabled />
        </Field>
        {oSo('nb_csc1', 'Số NB chăm sóc cấp 1')}
        {oSo('nb_csc2_3', 'Số NB chăm sóc cấp 2-3')}

        <Field label="Ý kiến khác" full>
          <textarea className="textarea" value={f.y_kien || ''} onChange={dat('y_kien')} />
        </Field>
      </div>

      {coMat < 0 && (
        <div className="alert warn mt">
          <AlertTriangle size={17} />
          <span>
            Số vắng ({so(vang)}) đang lớn hơn tổng số điều dưỡng của khoa ({so(f.tong_dd)}) — kiểm
            tra lại hoặc cập nhật danh sách nhân sự.
          </span>
        </div>
      )}

      {coMat >= 0 && n0(f.vong_ngoai) > coMat && (
        <div className="alert warn mt">
          <AlertTriangle size={17} />
          <span>
            Số ĐD vòng ngoài ({so(f.vong_ngoai)}) đang lớn hơn số có mặt ({so(coMat)}) — kiểm tra
            lại số nghỉ trực / nghỉ phép / công tác.
          </span>
        </div>
      )}
    </Modal>
  )
}

/* ─────────────── Xem chi tiết một phiếu ─────────────── */

/** Một dòng nhãn — giá trị; trên mobile vẫn giữ 2 cột, căn lề trái. */
function Dong({ nhan, children }) {
  return (
    <>
      <span className="bcn-nhan">{nhan}</span>
      <span className="bcn-gt">{children}</span>
    </>
  )
}

function ChiTietBaoCaoNgay({ bc, onSua, onClose }) {
  const vang = tongVang(bc)
  const tiLe = tiLeDdNb(bc)
  const giuong = tiLeGiuong(bc)

  return (
    <Modal
      open
      title={`Báo cáo ngày ${ngay(bc.ngay)} — ${bc.ten}`}
      onClose={onClose}
      footer={
        <>
          {onSua && (
            <button className="btn" onClick={onSua}>
              <PencilLine size={16} /> Sửa báo cáo
            </button>
          )}
          <button className="btn primary" onClick={onClose}>
            <X size={16} /> Đóng
          </button>
        </>
      }
    >
      <div className="bcn-ct">
        <span className="bcn-muc">Thông tin chung</span>
        <Dong nhan="Ngày">{ngay(bc.ngay)}</Dong>
        <Dong nhan="Khối">{KHOI_DON_VI[bc.khoi] || bc.khoi || '—'}</Dong>
        <Dong nhan="Khoa">
          {bc.ten} {bc.ma ? `(${bc.ma})` : ''}
        </Dong>
        <Dong nhan="Người báo cáo">{bc.nguoi_bao_cao || '—'}</Dong>

        <span className="bcn-muc">Nhân lực</span>
        <Dong nhan="Tổng số điều dưỡng">{so(bc.tong_dd)}</Dong>
        <Dong nhan="Tổng số vắng">
          <b>{so(vang)}</b> · có mặt {so(soCoMat(bc))}
        </Dong>
        <Dong nhan="Nghỉ trực">{so(bc.nghi_truc)}</Dong>
        <Dong nhan="Nghỉ phép / tranh thủ / thai sản">{so(bc.nghi_phep)}</Dong>
        <Dong nhan="Công tác">{so(bc.cong_tac)}</Dong>
        <Dong nhan="ĐD vòng ngoài (lĩnh thuốc, chạy ngoài…)">{so(bc.vong_ngoai)}</Dong>
        <Dong nhan="Trực tiếp chăm sóc NB">{so(bc.truc_tiep_cham_soc)}</Dong>

        <span className="bcn-muc">Người bệnh</span>
        <Dong nhan="Số BN điều trị">{so(bc.so_bn_dieu_tri)}</Dong>
        <Dong nhan="Tỷ lệ ĐD/NB">{tiLe ? `1 : ${diem(tiLe.toFixed(1))}` : '—'}</Dong>
        <Dong nhan="Số giường kế hoạch">{so(bc.giuong_ke_hoach)}</Dong>
        <Dong nhan="Tỷ lệ sử dụng giường">
          {giuong === null ? (
            '—'
          ) : (
            <Badge tone={giuong > 100 ? 'warn' : 'ok'}>{phanTram(giuong.toFixed(1))}</Badge>
          )}
        </Dong>
        <Dong nhan="Số NB chăm sóc cấp 1">{so(bc.nb_csc1)}</Dong>
        <Dong nhan="Số NB chăm sóc cấp 2-3">{so(bc.nb_csc2_3)}</Dong>

        <span className="bcn-muc">Ý kiến khác</span>
        <span className="bcn-yk">{bc.y_kien || <span className="muted">Không có</span>}</span>
      </div>
    </Modal>
  )
}
