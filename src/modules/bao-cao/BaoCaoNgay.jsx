// src/modules/bao-cao/BaoCaoNgay.jsx
// 5c — Báo cáo ngày của đơn vị. Hai biểu mẫu: khối lâm sàng (khoa khối Nội +
// khối Ngoại) và khối cận lâm sàng (nhân lực KTV + bảng thực hiện / từ chối
// DVKT — xem BaoCaoNgayCls.jsx). Các ô suy ra được (tổng vắng, số ĐD trực tiếp chăm sóc, tỉ lệ ĐD/NB, tỉ lệ sử
// dụng giường) không nhập tay mà tính ngay trên biểu mẫu, nên báo cáo không bao
// giờ lệch với số đã nhập.
//
// Màn danh sách là nơi TRA CỨU các phiếu đã nộp: lọc theo Tất cả / theo tháng
// (kỳ tháng M = 26/(M−1) → 25/M) / theo khoảng ngày, mỗi dòng là một phiếu của một khoa trong một ngày. Việc nhập
// phiếu mới nằm ở nút "Tạo báo cáo" (chọn ngày, khoa tự điền theo tài khoản → mở
// trang biểu mẫu /bao-cao/ngay/nhap/:donViId); mỗi khoa chỉ có đúng một phiếu cho một ngày (ràng buộc ở CSDL).
import { useState, useMemo, useEffect, useId, useRef } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { ArrowLeftRight, PencilLine, Download, AlertTriangle, Check, Eye, X, Plus, Trash2, Search, LineChart, BarChart3 } from 'lucide-react'
import {
  FormBaoCaoCls, ChiTietBaoCaoCls, xuatExcelCls, COT_CLS, COT_EXCEL_CLS, SHEET_CLS,
} from './BaoCaoNgayCls'
import XuatExcelBaoCaoNgay from './XuatExcelBaoCaoNgay'
import ThongKeLuotBaoCaoNgay from './ThongKeLuotBaoCaoNgay'
import BangThuDung, { dungDongThuDung } from './BangThuDung'
import KhungBieuMau from './KhungBieuMau'
import ONgayBaoCao, { loiNgayBaoCao } from './ONgayBaoCao'
import { conLai, tongNoiTru } from '../../../chung/thu-dung.js'
import { rpc } from '../../lib/api'
import { useAuth } from '../../auth/AuthContext'
import { Card, Field, Badge, Loading, ErrorBox, Empty } from '../../components/ui'
import DataTable from '../../components/DataTable'
import ChonTimKiem from '../../components/ChonTimKiem'
import NhapNgay from '../../components/NhapNgay'
import Modal, { XacNhan } from '../../components/Modal'
import { useToast } from '../../components/ToastContext'
import {
  isoNgay, ngay, so, phanTram, diem, laNgayBaoCao, kyChuaHomNay, khoangKyBaoCao, DANH_SACH_THANG, DANH_SACH_NAM, boDau,
} from '../../lib/format'
import { KHOI_DON_VI, tenDonVi } from '../../lib/constants'
import { useCaiDat, useDonVi } from '../../lib/hooks'

const KHOI = [
  { id: 'lam_sang', nhan: 'Khối lâm sàng' },
  { id: 'cls', nhan: 'Khối cận lâm sàng' },
]

/** Khối của đơn vị (danh mục) → tab báo cáo ngày tương ứng; khối khác → null. */
const TAB_THEO_KHOI = { noi: 'lam_sang', ngoai: 'lam_sang', cls: 'cls' }

const RONG = {
  nghi_truc: 0, nghi_phep: 0, cong_tac: 0, vong_ngoai: 0, dd_ngoai_tru: 0,
  so_bn_dieu_tri: 0, so_bn_ngoai_tru: 0, giuong_ke_hoach: 0, nb_csc1: 0, nb_csc2_3: 0, y_kien: '',
}

/**
 * Dựng biểu mẫu từ một dòng danh sách. Khoa chưa báo cáo thì số giường lấy sẵn
 * từ danh mục đơn vị (Cấu hình → Đơn vị / khoa) — vẫn sửa được nếu hôm đó kê khác.
 */
const moBieuMau = (r) => ({
  ...RONG,
  ...r,
  giuong_ke_hoach: r.bao_cao_id ? r.giuong_ke_hoach : (r.giuong_ke_hoach_dv ?? 0),
  dvkt_thuc_hien: r.dvkt_thuc_hien ?? [],
  dvkt_tu_choi: r.dvkt_tu_choi ?? [],
})

const n0 = (v) => Number(v) || 0

/** Cột Excel khối lâm sàng — popup xuất Excel cho tích chọn từng cột. */
const COT_EXCEL_LS = [
  { nhan: 'Ngày', gt: (r) => ngay(r.ngay) },
  { nhan: 'Khối', gt: (r) => KHOI_DON_VI[r.khoi] || r.khoi || '' },
  { nhan: 'Khoa', gt: (r) => r.ten },
  { nhan: 'Người báo cáo', gt: (r) => r.nguoi_bao_cao || '' },
  { nhan: 'Tổng số điều dưỡng', gt: (r) => n0(r.tong_dd) },
  { nhan: 'Tổng số vắng', gt: (r) => tongVang(r) },
  { nhan: 'Nghỉ trực', gt: (r) => r.nghi_truc ?? '' },
  { nhan: 'Nghỉ phép/tranh thủ/thai sản', gt: (r) => r.nghi_phep ?? '' },
  { nhan: 'Công tác', gt: (r) => r.cong_tac ?? '' },
  { nhan: 'Số ĐD có mặt', gt: (r) => soCoMat(r) },
  { nhan: 'Số ĐD vòng ngoài', gt: (r) => r.vong_ngoai ?? '' },
  { nhan: 'Số ĐD CS ngoại trú', gt: (r) => r.dd_ngoai_tru ?? '' },
  { nhan: 'Trực tiếp chăm sóc NB nội trú', gt: (r) => r.truc_tiep_cham_soc ?? '' },
  { nhan: 'Số NB điều trị nội trú', gt: (r) => r.so_bn_dieu_tri ?? '' },
  { nhan: 'Số NB điều trị ngoại trú', gt: (r) => r.so_bn_ngoai_tru ?? '' },
  { nhan: 'Tỷ lệ ĐD/NB nội trú', gt: (r) => (tiLeDdNb(r) ? Number(tiLeDdNb(r).toFixed(2)) : '') },
  { nhan: 'Số giường kế hoạch', gt: (r) => r.giuong_ke_hoach ?? '' },
  { nhan: 'Tỷ lệ SD giường (%)', gt: (r) => (tiLeGiuong(r) ? Number(tiLeGiuong(r).toFixed(1)) : '') },
  { nhan: 'Số NB CSC1', gt: (r) => r.nb_csc1 ?? '' },
  { nhan: 'Số NB CSC2-3', gt: (r) => r.nb_csc2_3 ?? '' },
  { nhan: 'Ý kiến khác', gt: (r) => r.y_kien || '' },
]
export const tongVang = (r) => n0(r.nghi_truc) + n0(r.nghi_phep) + n0(r.cong_tac)
export const soCoMat = (r) => n0(r.tong_dd) - tongVang(r)
/** ĐD trực tiếp chăm sóc NB nội trú = có mặt − vòng ngoài (lĩnh thuốc, chạy ngoài…) − CS ngoại trú. */
export const trucTiepCS = (r) => Math.max(0, soCoMat(r) - n0(r.vong_ngoai) - n0(r.dd_ngoai_tru))
/** Tỉ lệ ĐD/NB (nội trú) đọc là "1 điều dưỡng chăm mấy người bệnh". */
export const tiLeDdNb = (r) => (n0(r.truc_tiep_cham_soc) ? n0(r.so_bn_dieu_tri) / n0(r.truc_tiep_cham_soc) : null)
export const tiLeGiuong = (r) => (n0(r.giuong_ke_hoach) ? (n0(r.so_bn_dieu_tri) / n0(r.giuong_ke_hoach)) * 100 : null)

export default function BaoCaoNgay() {
  const { user, laDDTruong, laAdmin, chiXem } = useAuth()
  const qc = useQueryClient()
  const toast = useToast()
  const nav = useNavigate()
  const [sp] = useSearchParams()

  // Quay về từ trang biểu mẫu thì giữ đúng tab khối vừa nhập.
  const [khoi, setKhoi] = useState(sp.get('khoi') === 'cls' ? 'cls' : 'lam_sang')

  // ĐD trưởng chỉ thấy tab đúng khối của khoa mình (Nội/Ngoại → lâm sàng, CLS →
  // cận lâm sàng). Phòng ĐD, quản trị, lãnh đạo — hoặc đơn vị không thuộc hai
  // khối này — thấy đủ cả hai tab.
  const { data: dsDonVi = [] } = useDonVi(false)
  const khoiCuaToi = laDDTruong
    ? TAB_THEO_KHOI[dsDonVi.find((d) => String(d.id) === String(user.don_vi_id))?.khoi] ?? null
    : null
  const cacTab = khoiCuaToi ? KHOI.filter((k) => k.id === khoiCuaToi) : KHOI
  useEffect(() => {
    if (khoiCuaToi) setKhoi(khoiCuaToi)
  }, [khoiCuaToi])
  const [cheDo, setCheDo] = useState('tat_ca') // 'tat_ca' | 'thang' | 'khoang' — mặc định Tất cả
  const [ky, setKy] = useState(kyChuaHomNay)
  const [khoang, setKhoang] = useState({ tu: isoNgay(), den: isoNgay() })
  const [tuKhoa, setTuKhoa] = useState('')
  const [khoaLoc, setKhoaLoc] = useState('') // '' = tất cả khoa của khối đang xem
  // 'da' = phiếu đã nộp (theo khoảng thời gian) · 'chua' = khoa chưa báo cáo của MỘT ngày
  const [tinhTrang, setTinhTrang] = useState('da')
  const [ngayChua, setNgayChua] = useState(isoNgay())

  const [taoMoi, setTaoMoi] = useState(false) // mở modal tạo báo cáo
  const [xem, setXem] = useState(null)        // xem chi tiết một phiếu
  const [xoa, setXoa] = useState(null)        // xác nhận xoá
  const [moXuat, setMoXuat] = useState(false) // popup xuất Excel
  const [moThongKe, setMoThongKe] = useState(false) // popup thống kê lượt báo cáo

  const laCls = khoi === 'cls'
  const tenKhoi = KHOI.find((k) => k.id === khoi)?.nhan ?? ''
  const moNhap = (r) => nav(`/bao-cao/ngay/nhap/${r.don_vi_id}?ngay=${r.ngay}&khoi=${khoi}`)

  // Toàn bộ phiếu của khối (không giới hạn ngày) — dùng chung cache với bảng ở
  // chế độ "Tất cả", để lấy ngày báo cáo gần nhất khi tạo phiếu mới.
  const layTatCaPhieu = () =>
    qc.fetchQuery({
      queryKey: ['bao_cao_ngay', 'ky', user.id, khoi, { tu: null, den: null }],
      queryFn: () =>
        rpc('ds_bao_cao_ngay_ky', { p_actor_id: user.id, p_khoi: khoi, p_tu: null, p_den: null }),
    })

  const [dangMoTao, setDangMoTao] = useState(false)
  // ĐD trưởng: khoa + ngày tự điền (ngày gần nhất của khoa + 1), vào thẳng biểu mẫu.
  // Phòng ĐD / quản trị: mở popup chọn khoa, ngày mặc định = ngày gần nhất của khối + 1.
  const batDauTao = async () => {
    // Tài khoản gắn với một khoa thuộc khối đang xem (ĐD trưởng, hoặc tài khoản
    // khác có khai khoa) → bỏ popup. Phòng ĐD / tài khoản toàn viện → popup chọn khoa.
    const khoaToi = dsDonVi.find((d) => String(d.id) === String(user.don_vi_id))
    const coKhoaTrongKhoi = khoaToi && TAB_THEO_KHOI[khoaToi.khoi] === khoi
    if (chiXem || !coKhoaTrongKhoi) {
      setTaoMoi(true)
      return
    }
    setDangMoTao(true)
    try {
      const ds = (await layTatCaPhieu()) ?? []
      const cuaKhoa = ds.filter((r) => String(r.don_vi_id) === String(user.don_vi_id))
      const ngayTiep = ngayKeTiep(cuaKhoa)
      if (ngayTiep > isoNgay()) {
        toast.loi(`Khoa đã báo cáo đến ngày ${ngay(isoNgay())}, chưa tới ngày báo cáo tiếp theo`)
        return
      }
      moNhap({ don_vi_id: user.don_vi_id, ngay: ngayTiep })
    } catch (e) {
      toast.loi(e)
    } finally {
      setDangMoTao(false)
    }
  }

  // Khoảng ngày gửi lên server theo chế độ lọc. Tất cả → không giới hạn.
  const kyLoc = useMemo(() => {
    if (cheDo === 'thang') return khoangKyBaoCao(ky)
    if (cheDo === 'khoang') return { tu: khoang.tu || null, den: khoang.den || null }
    return { tu: null, den: null }
  }, [cheDo, ky, khoang])

  const { data: rows = [], isPending: isLoading, error } = useQuery({
    queryKey: ['bao_cao_ngay', 'ky', user.id, khoi, kyLoc],
    queryFn: () =>
      rpc('ds_bao_cao_ngay_ky', {
        p_actor_id: user.id, p_khoi: khoi, p_tu: kyLoc.tu, p_den: kyLoc.den,
      }),
  })

  // Khoa phải báo cáo (đúng khối đang xem) mà chưa có phiếu trong ngày đã chọn
  const { data: dsNgay = [], isPending: dangTaiChua, error: loiChua } = useQuery({
    queryKey: ['bao_cao_ngay', 'tinh_trang', user.id, khoi, ngayChua],
    enabled: tinhTrang === 'chua' && Boolean(ngayChua),
    queryFn: () =>
      rpc('ds_bao_cao_ngay', { p_actor_id: user.id, p_ngay: ngayChua, p_khoi: khoi }),
  })
  const chuaBaoCao = useMemo(
    () => dsNgay.filter((r) => !r.bao_cao_id).map((r) => ({ ...r, ngay: ngayChua })),
    [dsNgay, ngayChua],
  )

  // Lọc theo khoa (Phòng ĐD / lãnh đạo) — áp cho bảng, biểu đồ và file Excel.
  // ĐD trưởng vốn chỉ thấy khoa mình nên không có bộ lọc này.
  const dsKhoaLoc = useMemo(
    () => dsDonVi.filter((d) => TAB_THEO_KHOI[d.khoi] === khoi),
    [dsDonVi, khoi],
  )
  const khoaDangLoc = dsKhoaLoc.find((d) => String(d.id) === String(khoaLoc))
  const theoKhoa = (ds) => (khoaLoc ? ds.filter((r) => String(r.don_vi_id) === String(khoaLoc)) : ds)
  const rowsLoc = useMemo(() => theoKhoa(rows), [rows, khoaLoc])
  const chuaLoc = useMemo(() => theoKhoa(chuaBaoCao), [chuaBaoCao, khoaLoc])

  const { data: caiDat = {} } = useCaiDat()
  const ngayChuaPhaiNop = laNgayBaoCao(
    ngayChua, caiDat.bao_cao_ngay_thu, caiDat.bao_cao_ngay_nghi_le,
    caiDat.bao_cao_ngay_le_tu_dong !== '0',
  )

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
    const hauKhoa = khoaDangLoc ? `-${khoaDangLoc.ma || khoaDangLoc.id}` : ''
    if (tinhTrang === 'chua') {
      const XLSX = await import('xlsx')
      const ws = XLSX.utils.json_to_sheet(
        chuaLoc.map((r) => ({
          Ngày: ngay(r.ngay),
          Khối: KHOI_DON_VI[r.khoi] || r.khoi || '',
          Mã: r.ma || '',
          Khoa: r.ten,
        })),
      )
      const wb = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(wb, ws, 'Chua bao cao')
      return XLSX.writeFile(wb, `chua-bao-cao-ngay-${ngayChua}${hauKhoa}.xlsx`)
    }
    // Phiếu đã nộp: mở popup chọn đơn vị / kỳ / nội dung trước khi xuất
    setMoXuat(true)
  }

  // Ghi file theo lựa chọn ở popup (rows đã được popup tải đúng kỳ + khoa)
  const ghiExcel = async (ds, chon, hau) => {
    if (laCls) return xuatExcelCls(ds, `bao-cao-ngay-cls-${hau}.xlsx`, chon)
    const XLSX = await import('xlsx')
    const cot = COT_EXCEL_LS.filter((c) => chon.cot.includes(c.nhan))
    const ws = XLSX.utils.json_to_sheet(ds.map((r) => Object.fromEntries(cot.map((c) => [c.nhan, c.gt(r)]))))
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Bao cao ngay')
    XLSX.writeFile(wb, `bao-cao-ngay-${hau}.xlsx`)
  }

  const cotThaoTac = {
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
              <button className="btn sm" onClick={() => moNhap(r)} title="Sửa phiếu">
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
  }

  const colsLamSang = [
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
    { key: 'tong_dd', nhan: 'Tổng ĐD', num: true, width: '6%', anDesktop: true, render: (r) => so(r.tong_dd) },
    {
      key: '_vang',
      nhan: 'Vắng',
      num: true,
      width: '6%',
      sortable: false,
      anDesktop: true,
      render: (r) => (
        <span title={`Nghỉ trực ${r.nghi_truc} · Nghỉ phép ${r.nghi_phep} · Công tác ${r.cong_tac}`}>
          {so(tongVang(r))}
        </span>
      ),
    },
    { key: 'vong_ngoai', nhan: 'Vòng ngoài', num: true, width: '7%', anDesktop: true, render: (r) => so(r.vong_ngoai) },
    { key: 'dd_ngoai_tru', nhan: 'ĐD ngoại trú', num: true, width: '7%', anDesktop: true, render: (r) => so(r.dd_ngoai_tru) },
    { key: 'truc_tiep_cham_soc', nhan: 'Trực tiếp CS nội trú', num: true, width: '8%', anDesktop: true, render: (r) => so(r.truc_tiep_cham_soc) },
    { key: 'so_bn_dieu_tri', nhan: 'NB nội trú', num: true, width: '6%', anDesktop: true, render: (r) => so(r.so_bn_dieu_tri) },
    { key: 'so_bn_ngoai_tru', nhan: 'NB ngoại trú', num: true, width: '6%', anDesktop: true, render: (r) => so(r.so_bn_ngoai_tru) },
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
    cotThaoTac,
  ]

  const colsChua = [
    ...colsLamSang.filter((c) => ['ngay', 'khoi', 'ten'].includes(c.key)),
    {
      key: '_actions',
      nhan: '',
      sortable: false,
      timKiem: false,
      render: (r) =>
        !chiXem && (
          <div className="btn-row" style={{ justifyContent: 'flex-end' }}>
            <button className="btn sm primary" onClick={() => moNhap(r)} title="Lập báo cáo ngày này">
              <Plus size={15} /> Báo cáo
            </button>
          </div>
        ),
    },
  ]

  const dangXemChua = tinhTrang === 'chua'
  const hien = dangXemChua ? chuaLoc : rowsLoc

  // Khối CLS: giữ Ngày / Khoa / Người báo cáo, phần số liệu thay bằng cột riêng.
  const colsCls = [
    ...colsLamSang.filter((c) => ['ngay', 'ten', 'nguoi_bao_cao'].includes(c.key)),
    ...COT_CLS,
    cotThaoTac,
  ]

  return (
    <>
      <div className="page-head">
        <div>
          {/* Khối đang xem gộp vào tiêu đề. Trên điện thoại thanh tab khối ẩn đi;
              ai xem được 2 khối thì chạm vào tên khối để đổi. */}
          <h1 className="bcn-tieu-de">
            Báo cáo ngày{' '}
            {cacTab.length > 1 ? (
              <button
                type="button"
                className="bcn-doi-khoi"
                title="Đổi khối"
                onClick={() => {
                  const sau = cacTab[(cacTab.findIndex((k) => k.id === khoi) + 1) % cacTab.length]
                  setKhoi(sau.id)
                  setKhoaLoc('')
                }}
              >
                ({tenKhoi})
                <ArrowLeftRight size={15} className="only-mobile" />
              </button>
            ) : (
              <span className="bcn-khoi">({tenKhoi})</span>
            )}
          </h1>
          <p>
            {laDDTruong ? `Khoa: ${user.ten_don_vi}` : khoaDangLoc ? `Khoa: ${khoaDangLoc.ten}` : 'Toàn viện'}
            {dangXemChua
              ? ` · ${chuaLoc.length} khoa chưa báo cáo ngày ${ngay(ngayChua)}`
              : ` · ${rowsLoc.length} phiếu${cheDo === 'thang' ? ` · kỳ ${ngay(kyLoc.tu)} – ${ngay(kyLoc.den)}` : ''}`}
          </p>
        </div>
        <span className="spacer" />
        <div className="btn-row bcn-nut">
          <button className="btn" onClick={() => setMoThongKe(true)} title="Số lượt báo cáo của từng đơn vị trong kỳ tháng">
            <BarChart3 size={16} /> Thống kê<span className="only-desktop">&nbsp;lượt báo cáo</span>
          </button>
          <button className="btn only-desktop" onClick={xuatExcel} disabled={dangXemChua && !hien.length}>
            <Download size={16} /> Xuất Excel
          </button>
          {!chiXem && (
            <button className="btn primary" onClick={batDauTao} disabled={dangMoTao}>
              <Plus size={16} /> Tạo báo cáo
            </button>
          )}
        </div>
      </div>

      <div className="tabs only-desktop">
        {cacTab.map((k) => (
          <button
            key={k.id}
            className={`tab${khoi === k.id ? ' active' : ''}`}
            onClick={() => {
              setKhoi(k.id)
              setKhoaLoc('')
            }}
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
        {!laDDTruong && (
          <Field label="Khoa">
            <ChonTimKiem
              value={khoaLoc}
              onChange={setKhoaLoc}
              placeholder="Tất cả khoa"
              options={[
                { value: '', label: 'Tất cả khoa' },
                ...dsKhoaLoc.map((d) => ({ value: d.id, label: tenDonVi(d) })),
              ]}
            />
          </Field>
        )}
        <Field label="Tình trạng">
          <div className="btn-row chia-deu" style={{ flexWrap: 'nowrap' }}>
            {[['da', 'Đã báo cáo'], ['chua', 'Chưa báo cáo']].map(([id, nhan]) => (
              <button
                key={id}
                type="button"
                className={`btn sm${tinhTrang === id ? ' primary' : ''}`}
                style={{ flex: 1 }}
                onClick={() => setTinhTrang(id)}
              >
                {nhan}
              </button>
            ))}
          </div>
        </Field>
        {dangXemChua && (
          <Field label="Ngày">
            <NhapNgay
              value={ngayChua}
              onChange={(v) => v && setNgayChua(v > isoNgay() ? isoNgay() : v)}
            />
          </Field>
        )}
        {!dangXemChua && (
        <Field label="Khoảng thời gian">
          <div className="btn-row chia-deu" style={{ flexWrap: 'nowrap' }}>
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
        )}
        {!dangXemChua && cheDo === 'thang' && (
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
        {!dangXemChua && cheDo === 'khoang' && (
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

      {dangXemChua && !ngayChuaPhaiNop && (
        <div className="alert info">
          <AlertTriangle size={16} />
          <span className="small">
            {ngay(ngayChua)} không thuộc ngày phải nộp báo cáo (nghỉ / lễ theo quy định).
          </span>
        </div>
      )}
      <ErrorBox error={dangXemChua ? loiChua : error} />
      {!dangXemChua && !laCls && !isLoading && (
        <Card title="Xu hướng người bệnh điều trị & tỷ lệ sử dụng giường theo ngày" icon={LineChart}>
          <BieuDoXuHuongNgay rows={rowsLoc} tuKhoa={tuKhoa} />
        </Card>
      )}

      <Card tight>
        {(dangXemChua ? dangTaiChua : isLoading) ? (
          <Loading />
        ) : (
          <DataTable
            key={`${khoi}-${tinhTrang}`}
            cols={dangXemChua ? colsChua : laCls ? colsCls : colsLamSang}
            rows={hien}
            tuKhoa={tuKhoa}
            emptyText={
              dangXemChua
                ? `Tất cả khoa đã báo cáo ngày ${ngay(ngayChua)}`
                : 'Chưa có báo cáo ngày nào trong khoảng thời gian này'
            }
          />
        )}
      </Card>

      {taoMoi && (
        <TaoBaoCaoNgay
          khoi={khoi}
          layTatCaPhieu={layTatCaPhieu}
          userId={user.id}
          donViMacDinh={user.don_vi_id}
          onChon={(row, d) => {
            setTaoMoi(false)
            moNhap({ ...row, ngay: d })
          }}
          onClose={() => setTaoMoi(false)}
        />
      )}

      {moXuat && (
        <XuatExcelBaoCaoNgay
          userId={user.id}
          khoi={khoi}
          dsKhoa={dsKhoaLoc}
          khoaCoDinh={laDDTruong ? user.ten_don_vi || 'Khoa của bạn' : null}
          macDinh={{
            khoa: khoaLoc,
            ky:
              cheDo === 'thang' ? { kieu: 'thang', ...ky }
                : cheDo === 'khoang' && khoang.tu && khoang.den ? { kieu: 'khoang', ...khoang }
                  : {},
          }}
          cot={laCls ? COT_EXCEL_CLS : COT_EXCEL_LS}
          sheet={laCls ? SHEET_CLS : []}
          onXuat={ghiExcel}
          onClose={() => setMoXuat(false)}
        />
      )}

      {moThongKe && <ThongKeLuotBaoCaoNgay userId={user.id} onClose={() => setMoThongKe(false)} />}

      {xem && (
        <ChiTiet
          laCls={laCls}
          bc={xem}
          onSua={
            chiXem || !(laAdmin || xem.nguoi_bao_cao_id === user.id)
              ? null
              : () => moNhap(xem)
          }
          onClose={() => setXem(null)}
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

/* ─────────────── Trang nhập / sửa một phiếu ─────────────── */

/** /bao-cao/ngay/nhap/:donViId?ngay=YYYY-MM-DD&khoi=lam_sang|cls */
export function TrangNhapBaoCaoNgay() {
  const { user } = useAuth()
  const { donViId } = useParams()
  const [sp] = useSearchParams()
  const nav = useNavigate()
  const qc = useQueryClient()
  const toast = useToast()
  const d = sp.get('ngay') || isoNgay()
  const khoi = sp.get('khoi') === 'cls' ? 'cls' : 'lam_sang'
  const veDanhSach = () => nav(`/bao-cao/ngay?khoi=${khoi}`)

  const { data: rows, error } = useQuery({
    queryKey: ['bao_cao_ngay', 'nhap', user.id, d, khoi],
    queryFn: () => rpc('ds_bao_cao_ngay', { p_actor_id: user.id, p_ngay: d, p_khoi: khoi }),
  })
  const dong = rows?.find((r) => String(r.don_vi_id) === String(donViId))

  // Các ngày khoa đã có phiếu — biểu mẫu chặn chọn trùng ngày (server cũng chặn).
  const { data: tatCaPhieu } = useQuery({
    queryKey: ['bao_cao_ngay', 'ky', user.id, khoi, { tu: null, den: null }],
    queryFn: () =>
      rpc('ds_bao_cao_ngay_ky', { p_actor_id: user.id, p_khoi: khoi, p_tu: null, p_den: null }),
  })
  const ngayDaCo = useMemo(
    () => new Set((tatCaPhieu ?? [])
      .filter((r) => String(r.don_vi_id) === String(donViId))
      .map((r) => String(r.ngay).slice(0, 10))),
    [tatCaPhieu, donViId],
  )
  const ngayGoc = dong?.bao_cao_id ? d : null // phiếu đang sửa: ngày gốc của nó

  const luuMut = useMutation({
    mutationFn: (f) =>
      rpc('luu_bao_cao_ngay', {
        p_actor_id: user.id,
        p_don_vi_id: f.don_vi_id,
        p_ngay: f.ngay,
        p_ngay_cu: ngayGoc,
        p_data: {
          nghi_truc: n0(f.nghi_truc),
          nghi_phep: n0(f.nghi_phep),
          cong_tac: n0(f.cong_tac),
          vong_ngoai: n0(f.vong_ngoai),
          dd_ngoai_tru: n0(f.dd_ngoai_tru),
          so_bn_dieu_tri: n0(f.so_bn_dieu_tri),
          so_bn_ngoai_tru: n0(f.so_bn_ngoai_tru),
          giuong_ke_hoach: n0(f.giuong_ke_hoach),
          nb_csc1: n0(f.nb_csc1),
          nb_csc2_3: n0(f.nb_csc2_3),
          y_kien: f.y_kien || '',
          thu_dung: f.thu_dung ?? null,
          dvkt_thuc_hien: f.dvkt_thuc_hien ?? [],
          dvkt_tu_choi: f.dvkt_tu_choi ?? [],
        },
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['bao_cao_ngay'] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
      qc.invalidateQueries({ queryKey: ['dvkt'] })
      toast.ok('Đã lưu báo cáo ngày')
      veDanhSach()
    },
    onError: (e) => toast.loi(e),
  })

  if (error) return <ErrorBox error={error} />
  if (!rows || !tatCaPhieu) return <Loading />
  if (!dong) {
    return (
      <Empty text="Không tìm thấy khoa cần báo cáo cho ngày này">
        <button className="btn mt" onClick={veDanhSach}>Về danh sách</button>
      </Empty>
    )
  }
  return (
    <FormTheoKhoi
      laCls={khoi === 'cls'}
      key={`${dong.don_vi_id}-${d}`}
      form={moBieuMau({ ...dong, ngay: d })}
      nguoiBaoCao={user.ho_ten}
      ngayDaCo={ngayDaCo}
      ngayGoc={ngayGoc}
      dangLuu={luuMut.isPending}
      onLuu={(f) => luuMut.mutate(f)}
      onClose={veDanhSach}
    />
  )
}

/* ─────────────── Biểu đồ xu hướng theo ngày (khối lâm sàng) ─────────────── */

/**
 * Gộp các phiếu theo ngày: tổng NB điều trị nội trú của các khoa và tỷ lệ sử
 * dụng giường = tổng NB / tổng giường kế hoạch (chỉ tính khoa có khai giường).
 * Theo đúng bộ lọc khoảng thời gian + ô tìm kiếm của danh sách, nên gõ tên một
 * khoa là xem được xu hướng riêng của khoa đó.
 */
function gopTheoNgay(rows, tuKhoa) {
  const q = boDau(tuKhoa.trim())
  const loc = q
    ? rows.filter((r) => [r.ten, r.ma, r.nguoi_bao_cao].some((v) => boDau(String(v ?? '')).includes(q)))
    : rows
  const theoNgay = new Map()
  for (const r of loc) {
    const g = theoNgay.get(r.ngay) ?? { ngay: r.ngay, nb: 0, nbCoGiuong: 0, giuong: 0 }
    g.nb += n0(r.so_bn_dieu_tri)
    if (n0(r.giuong_ke_hoach)) {
      g.nbCoGiuong += n0(r.so_bn_dieu_tri)
      g.giuong += n0(r.giuong_ke_hoach)
    }
    theoNgay.set(r.ngay, g)
  }
  return [...theoNgay.values()]
    .sort((a, b) => (a.ngay < b.ngay ? -1 : 1))
    .map((g) => ({ ...g, tiLe: g.giuong ? (g.nbCoGiuong / g.giuong) * 100 : null }))
}

/** Làm tròn trần lên mốc "đẹp" (1, 2, 5 × 10^n) để chia trục. */
const tronDep = (v) => {
  if (v <= 0) return 1
  const mu = 10 ** Math.floor(Math.log10(v))
  return [1, 2, 5, 10].map((k) => k * mu).find((x) => x >= v)
}

/** Hai đường trên hai trục: số NB (trục trái) và tỷ lệ SD giường % (trục phải). */
function BieuDoXuHuongNgay({ rows, tuKhoa }) {
  const uid = useId().replace(/:/g, '')
  const data = useMemo(() => gopTheoNgay(rows, tuKhoa), [rows, tuKhoa])
  if (!data.length) return <Empty text="Chưa có báo cáo ngày để vẽ biểu đồ" />

  const W = 640, H = 250, L = 40, R = 44, T = 16, B = 30
  const iw = W - L - R, ih = H - T - B
  const MAU_NB = 'var(--c2)', MAU_GIUONG = 'var(--c3)'

  const maxNb = tronDep(Math.max(...data.map((d) => d.nb)) / 4) * 4
  // Trục % chia 4 vạch tròn 5 (25 / 30 / 35…) và luôn chạm ít nhất 100%.
  const maxTl = Math.max(25, Math.ceil(Math.max(0, ...data.map((d) => d.tiLe ?? 0)) / 20) * 5) * 4
  const px = (i) => (data.length === 1 ? L + iw / 2 : L + (iw * i) / (data.length - 1))
  const pyNb = (v) => T + ih - (ih * v) / maxNb
  const pyTl = (v) => T + ih - (ih * Math.min(v, maxTl)) / maxTl

  const buoc = Math.max(1, Math.ceil(data.length / 8))
  const hienNhan = (i) => (data.length - 1 - i) % buoc === 0 // đếm lùi từ mốc cuối cho khỏi đè
  const hienCham = data.length <= 45
  const nhanNgay = (d) => ngay(d).slice(0, 5) // dd/mm

  const duong = (pts) =>
    pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ')
  const ptNb = data.map((d, i) => [px(i), pyNb(d.nb)])
  // Ngày không có khoa nào khai giường thì ngắt đường tỷ lệ tại đó.
  const doanTl = []
  data.forEach((d, i) => {
    if (d.tiLe === null) return doanTl.push([])
    if (!doanTl.length) doanTl.push([])
    doanTl[doanTl.length - 1].push([px(i), pyTl(d.tiLe)])
  })

  const vach = [0, 1, 2, 3, 4]
  return (
    <>
      <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Xu hướng NB điều trị và tỷ lệ sử dụng giường">
        <defs>
          <linearGradient id={`g${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={MAU_NB} stopOpacity=".22" />
            <stop offset="100%" stopColor={MAU_NB} stopOpacity="0" />
          </linearGradient>
        </defs>

        {vach.map((k) => {
          const y = T + ih - (ih * k) / 4
          return (
            <g key={k}>
              <line className="axis" x1={L} y1={y} x2={W - R} y2={y} />
              <text className="glabel" x={L - 7} y={y + 4} textAnchor="end" style={{ fill: MAU_NB }}>
                {so((maxNb * k) / 4)}
              </text>
              <text className="glabel" x={W - R + 7} y={y + 4} textAnchor="start" style={{ fill: MAU_GIUONG }}>
                {Math.round((maxTl * k) / 4)}%
              </text>
            </g>
          )
        })}

        {maxTl > 100 && (
          <line
            x1={L} y1={pyTl(100)} x2={W - R} y2={pyTl(100)}
            stroke={MAU_GIUONG} strokeWidth="1.2" strokeDasharray="5 4" opacity=".6"
          />
        )}

        <path
          d={`${duong(ptNb)} L${ptNb[ptNb.length - 1][0].toFixed(1)},${T + ih} L${ptNb[0][0].toFixed(1)},${T + ih} Z`}
          fill={`url(#g${uid})`}
        />
        <path d={duong(ptNb)} fill="none" stroke={MAU_NB} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        {doanTl.filter((d) => d.length).map((d, k) => (
          <path key={k} d={duong(d)} fill="none" stroke={MAU_GIUONG} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        ))}

        {data.map((d, i) => (
          <g key={d.ngay}>
            <title>
              {`${ngay(d.ngay)}
NB điều trị nội trú: ${so(d.nb)}
Tỷ lệ SD giường: ${
                d.tiLe === null ? '—' : phanTram(d.tiLe.toFixed(1))
              }${d.giuong ? ` (${so(d.nbCoGiuong)}/${so(d.giuong)} giường)` : ''}`}
            </title>
            {/* Vùng rê chuột cả cột để tooltip dễ bắt */}
            <rect
              x={px(i) - iw / Math.max(1, data.length - 1) / 2} y={T}
              width={iw / Math.max(1, data.length - 1)} height={ih} fill="transparent"
            />
            {hienCham && <circle className="dot" cx={px(i)} cy={pyNb(d.nb)} r="4" fill={MAU_NB} />}
            {hienCham && d.tiLe !== null && (
              <circle className="dot" cx={px(i)} cy={pyTl(d.tiLe)} r="4" fill={MAU_GIUONG} />
            )}
            {hienNhan(i) && (
              <text className="glabel" x={px(i)} y={H - 9} textAnchor="middle">{nhanNgay(d.ngay)}</text>
            )}
          </g>
        ))}
      </svg>

      <div className="chart-legend-row mt">
        <span className="item"><i className="ln" style={{ background: MAU_NB }} /> Số NB điều trị nội trú (trục trái)</span>
        <span className="item"><i className="ln" style={{ background: MAU_GIUONG }} /> Tỷ lệ sử dụng giường % (trục phải)</span>
      </div>
    </>
  )
}

/* ─────────────── Tạo báo cáo mới: chọn ngày, khoa tự điền theo tài khoản ─────────────── */

/** Ngày kế tiếp sau phiếu gần nhất trong danh sách (chưa có phiếu nào → hôm nay). */
function ngayKeTiep(ds) {
  const ganNhat = ds.reduce((m, r) => (r.ngay && r.ngay > m ? r.ngay : m), '')
  if (!ganNhat) return isoNgay()
  const [y, m, dd] = ganNhat.slice(0, 10).split('-').map(Number)
  return isoNgay(new Date(y, m - 1, dd + 1))
}

function TaoBaoCaoNgay({ khoi, userId, donViMacDinh, layTatCaPhieu, onChon, onClose }) {
  const [d, setD] = useState(isoNgay())
  const [donVi, setDonVi] = useState('') // '' = tự lấy khoa của tài khoản (nếu có)
  const daChinhNgay = useRef(false) // người dùng đã tự đổi ngày → không ghi đè

  // Ngày mặc định = ngày báo cáo gần nhất (của khoa mặc định, nếu có; không thì
  // của cả khối) + 1, không vượt quá hôm nay.
  useEffect(() => {
    let huy = false
    layTatCaPhieu()
      .then((ds = []) => {
        if (huy || daChinhNgay.current) return
        const cuaKhoa = donViMacDinh
          ? ds.filter((r) => String(r.don_vi_id) === String(donViMacDinh))
          : []
        const tiep = ngayKeTiep(cuaKhoa.length ? cuaKhoa : ds)
        setD(tiep > isoNgay() ? isoNgay() : tiep)
      })
      .catch(() => {})
    return () => { huy = true }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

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
  // Chưa chọn tay thì tự điền khoa của tài khoản, hoặc khoa duy nhất còn lại.
  const macDinh = chuaNop.find((r) => String(r.don_vi_id) === String(donViMacDinh))
    ?? (chuaNop.length === 1 ? chuaNop[0] : null)
  const donViChon = donVi || (macDinh ? String(macDinh.don_vi_id) : '')
  const chon = chuaNop.find((r) => String(r.don_vi_id) === String(donViChon))

  const doiNgay = (v) => {
    if (!v) return
    const ng = v > isoNgay() ? isoNgay() : v // chặn cả khi gõ tay vượt hôm nay
    setD(ng)
    daChinhNgay.current = true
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
            value={donViChon}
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

/* ─────────────── Chọn biểu mẫu / màn xem theo khối ─────────────── */

function FormTheoKhoi({ laCls, ...props }) {
  return laCls ? <FormBaoCaoCls {...props} /> : <FormBaoCaoNgay {...props} />
}

function ChiTiet({ laCls, ...props }) {
  return laCls ? <ChiTietBaoCaoCls {...props} /> : <ChiTietBaoCaoNgay {...props} />
}

/* ─────────────── Biểu mẫu khối lâm sàng ─────────────── */

function FormBaoCaoNgay({ form, nguoiBaoCao, ngayDaCo, ngayGoc, dangLuu, onLuu, onClose }) {
  const { user } = useAuth()
  const [nhap, setF] = useState(form)
  const [bangSua, setBangSua] = useState(null) // null = chưa sửa, dùng số đã tải

  // Bảng biến động: phiếu cũ (đã có từ trước, không có bảng) giữ ô nhập tay số NB.
  // Phiếu mới: số cũ theo ngày đang chọn. Phiếu đang sửa: giữ bảng của phiếu gốc
  // (server tự tính lại số cũ theo ngày mới khi lưu).
  const ngayThuDung = form.bao_cao_id ? form.ngay : nhap.ngay
  const { data: thuDung, error: loiThuDung } = useQuery({
    queryKey: ['bao_cao_ngay', 'thu_dung', user.id, form.don_vi_id, ngayThuDung],
    queryFn: () =>
      rpc('thu_dung_ngay', { p_actor_id: user.id, p_don_vi_id: form.don_vi_id, p_ngay: ngayThuDung }),
    placeholderData: (truocDo) => truocDo,
  })
  const truoc = thuDung?.truoc
  const coBang = Boolean(thuDung) && (!form.bao_cao_id || thuDung.hien_tai.length > 0)
  const bangGoc = bangSua
    ?? dungDongThuDung(thuDung?.hien_tai, (ma, d) => (truoc ? truoc.con_lai[ma] ?? 0 : d?.so_cu ?? 0))
  // Đổi ngày phiếu mới → số cũ luôn theo phiếu liền trước của ngày đang chọn.
  const bang = truoc && !form.bao_cao_id
    ? bangGoc.map((r) => ({ ...r, so_cu: truoc.con_lai[r.doi_tuong] ?? 0 }))
    : bangGoc
  const doiBang = (doiTuong, k, v) =>
    setBangSua(bang.map((r) => (r.doi_tuong === doiTuong ? { ...r, [k]: v } : r)))
  const bangAm = coBang && bang.some((r) => conLai(r) < 0)

  const f = coBang ? { ...nhap, so_bn_dieu_tri: tongNoiTru(bang) } : nhap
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
  const vuotCoMat = n0(f.vong_ngoai) + n0(f.dd_ngoai_tru) > coMat
  const loiNgay = loiNgayBaoCao(f.ngay, { ngayDaCo, ngayGoc })

  return (
    <KhungBieuMau
      title={`Báo cáo ngày ${ngay(f.ngay)} — ${form.ten}`}
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose}>
            Huỷ
          </button>
          <button
            className="btn primary"
            disabled={dangLuu || !thuDung || bangAm || Boolean(loiNgay)}
            onClick={() => onLuu(coBang ? { ...f, thu_dung: bang } : f)}
          >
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
        <ONgayBaoCao
          value={f.ngay}
          onChange={(v) => setF({ ...f, ngay: v })}
          ngayDaCo={ngayDaCo}
          ngayGoc={ngayGoc}
        />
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
        {oSo('dd_ngoai_tru', 'Số ĐD CS ngoại trú', 'ĐD chăm sóc người bệnh ngoại trú trong ngày')}
        <Field label="Số ĐD trực tiếp chăm sóc NB nội trú" hint="Số có mặt − vòng ngoài − CS ngoại trú">
          <input
            className={`input${vuotCoMat ? ' loi' : ''}`}
            value={so(trucTiep)}
            disabled
          />
        </Field>

        <span className="form-sep">Người bệnh</span>

        {coBang && (
          <div style={{ gridColumn: '1 / -1', minWidth: 0 }}>
            <p className="small muted" style={{ margin: '0 0 6px' }}>
              <b>Biến động người bệnh.</b>{' '}
              {truoc
                ? `Số cũ lấy từ "Còn lại" của báo cáo ${ngay(truoc.ngay)}.`
                : 'Chưa có báo cáo trước đó — nhập Số cũ cho lần đầu.'}{' '}
              Cộng tăng, cộng giảm và còn lại tự tính.
            </p>
            <BangThuDung rows={bang} onDoi={doiBang} soCuNhap={!truoc} />
          </div>
        )}
        {coBang ? (
          <Field label="Số NB điều trị nội trú" hint="Tổng còn lại của các dòng nội trú">
            <input className="input" value={so(f.so_bn_dieu_tri)} disabled />
          </Field>
        ) : (
          oSo('so_bn_dieu_tri', 'Số NB điều trị nội trú')
        )}
        {oSo('so_bn_ngoai_tru', 'Số NB điều trị ngoại trú')}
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
        <Field label="Tỷ lệ ĐD/NB nội trú" hint="1 ĐD trực tiếp chăm sóc nội trú / bao nhiêu NB nội trú">
          <input className="input" value={tiLe ? `1 : ${diem(tiLe.toFixed(1))}` : '—'} disabled />
        </Field>
        <Field label="Tỷ lệ sử dụng giường" hint="Số NB nội trú / số giường kế hoạch">
          <input className="input" value={giuong === null ? '—' : phanTram(giuong.toFixed(1))} disabled />
        </Field>
        {oSo('nb_csc1', 'Số NB chăm sóc cấp 1')}
        {oSo('nb_csc2_3', 'Số NB chăm sóc cấp 2-3')}

        <Field label="Ý kiến khác" full>
          <textarea className="textarea" value={f.y_kien || ''} onChange={dat('y_kien')} />
        </Field>
      </div>

      <ErrorBox error={loiThuDung} />
      {bangAm && (
        <div className="alert warn mt">
          <AlertTriangle size={17} />
          <span>Có dòng số giảm lớn hơn số cũ + số tăng — kiểm tra lại bảng biến động người bệnh.</span>
        </div>
      )}

      {coMat < 0 && (
        <div className="alert warn mt">
          <AlertTriangle size={17} />
          <span>
            Số vắng ({so(vang)}) đang lớn hơn tổng số điều dưỡng của khoa ({so(f.tong_dd)}) — kiểm
            tra lại hoặc cập nhật danh sách nhân sự.
          </span>
        </div>
      )}

      {coMat >= 0 && vuotCoMat && (
        <div className="alert warn mt">
          <AlertTriangle size={17} />
          <span>
            Số ĐD vòng ngoài + CS ngoại trú ({so(n0(f.vong_ngoai) + n0(f.dd_ngoai_tru))}) đang lớn hơn
            số có mặt ({so(coMat)}) — kiểm tra lại số nghỉ trực / nghỉ phép / công tác.
          </span>
        </div>
      )}
    </KhungBieuMau>
  )
}

/* ─────────────── Xem chi tiết một phiếu ─────────────── */

/** Một dòng nhãn — giá trị; trên mobile vẫn giữ 2 cột, căn lề trái. */
export function Dong({ nhan, children }) {
  return (
    <>
      <span className="bcn-nhan">{nhan}</span>
      <span className="bcn-gt">{children}</span>
    </>
  )
}

function ChiTietBaoCaoNgay({ bc, onSua, onClose }) {
  const { user } = useAuth()
  const { data: thuDung } = useQuery({
    queryKey: ['bao_cao_ngay', 'thu_dung', user.id, bc.don_vi_id, bc.ngay],
    queryFn: () =>
      rpc('thu_dung_ngay', { p_actor_id: user.id, p_don_vi_id: bc.don_vi_id, p_ngay: bc.ngay }),
  })
  const vang = tongVang(bc)
  const tiLe = tiLeDdNb(bc)
  const giuong = tiLeGiuong(bc)

  return (
    <Modal
      open
      wide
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
        <Dong nhan="ĐD chăm sóc ngoại trú">{so(bc.dd_ngoai_tru)}</Dong>
        <Dong nhan="Trực tiếp chăm sóc NB nội trú">{so(bc.truc_tiep_cham_soc)}</Dong>

        <span className="bcn-muc">Người bệnh</span>
        <Dong nhan="Số NB điều trị nội trú">{so(bc.so_bn_dieu_tri)}</Dong>
        <Dong nhan="Số NB điều trị ngoại trú">{so(bc.so_bn_ngoai_tru)}</Dong>
        <Dong nhan="Tỷ lệ ĐD/NB nội trú">{tiLe ? `1 : ${diem(tiLe.toFixed(1))}` : '—'}</Dong>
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

      {thuDung?.hien_tai.length > 0 && (
        <div className="mt">
          <div className="bcn-muc" style={{ marginBottom: 8 }}>Biến động người bệnh</div>
          <BangThuDung rows={dungDongThuDung(thuDung.hien_tai)} />
        </div>
      )}
    </Modal>
  )
}
