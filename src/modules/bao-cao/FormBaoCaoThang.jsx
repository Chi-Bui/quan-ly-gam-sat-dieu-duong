// src/modules/bao-cao/FormBaoCaoThang.jsx
// Biểu mẫu báo cáo tháng — bố cục theo ĐÚNG mẫu Word xuất ra để nhập gì thấy nấy
// khớp bản in. Khoa lâm sàng: mục I–V, bảng nhân lực, Bảng A, tự chấm C6. Khoa
// cận lâm sàng (khoi = 'cls'): mục II.4–II.5 là bảng DVKT thực hiện / từ chối
// tổng hợp từ báo cáo ngày; số lớp ĐTLT và đề tài NCKH tự lấy từ các báo cáo đó.
// Phần tường thuật + Bảng A + C6 lưu trong cột JSON `noi_dung`; các chỉ số thống
// kê vẫn dùng danh mục `chi_so_bao_cao` như cũ và có thể tự điền từ báo cáo ngày.
// Trạng thái: nhap → da_nop → da_duyet (hoặc tra_lai → về nhap).
import { useState, useEffect, useMemo, useRef } from 'react'
import { useParams, useSearchParams, useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Save, Send, Info, CalendarDays, Wand2, FileText, RotateCcw, RefreshCw, Copy, Plus, Trash2 } from 'lucide-react'
import { rpc } from '../../lib/api'
import { useAuth } from '../../auth/AuthContext'
import { Card, Field, Badge, Loading, ErrorBox, Empty } from '../../components/ui'
import { XacNhan } from '../../components/Modal'
import { useToast } from '../../components/ToastContext'
import { kyHienTai, so, diem } from '../../lib/format'
import BangThuDung from './BangThuDung'
import { xuatWordBaoCao, BANG_A, C6 } from '../../lib/xuatWordBaoCao'
import { TRANG_THAI_BAO_CAO, MAU_TRANG_THAI_BAO_CAO, TRANG_THAI_DE_TAI, CAP_DE_TAI, DAT_GIAI_HOI_THAO, VAI_TRO_BAI_BAO } from '../../lib/constants'

const CAP_TD = [['SDH', 'Sau ĐH'], ['DH', 'Đại học'], ['CD', 'Cao đẳng'], ['TC', 'Trung cấp'], ['SC', 'Sơ cấp']]

/** Khung nội dung theo mẫu — khoá vắng mặt = để trống. */
const MAC_ND = {
  thuan_loi: '',
  ddt: { ho_ten: '', nam_sinh: '', gioi_tinh: '', cap_bac_chuc_vu: '', so_dien_thoai: '', trinh_do: '', chung_chi_qldd: '' },
  tong_bac_si: '',
  bien_dong: { tuyen_moi: '', nghi_chuyen: '', thai_san: '' },
  muc2_1: '', muc2_2: '', muc2_3: '',
  dao_tao: { so_lop: '', hoc_vien_dat: '' },
  muc2_4: { ti_le_24h: '', ti_le_hsba: '', ti_le_sbar: '', ti_le_danhgia: '' },
  // Hiệu chỉnh tay các số tổng hợp từ báo cáo ngày — khoá có mặt = đã sửa.
  th_ngay: {},
  bang_a: Array.from({ length: BANG_A.length }, () => ({ sl: '', dat: '', ty_le: '' })),
  c6: C6.map(() => ''),
  danh_gia: { uu_diem: '', ton_tai: '', nguyen_nhan_cq: '', nguyen_nhan_kq: '', bai_hoc: '' },
  phuong_huong: '', kien_nghi_bgd: '', kien_nghi_pdd: '',
  // Khối CLS: nhận xét thêm dưới bảng DVKT thực hiện / từ chối.
  cls_chuyen_mon: '', cls_tu_choi: '',
  // Khối CLS — hiệu chỉnh tay số tổng hợp (khoá vắng mặt = dùng số hệ thống):
  //   cls_sua_th / cls_sua_tc: mảng dòng DVKT thực hiện / từ chối đã sửa,
  //   cls_sua_ktv: TB KTV làm việc / ngày đã sửa.
}

/** Dòng DVKT trống khi thêm tay. */
const DONG_DVKT = { ten_dvkt: '', noi_tru: '', ngoai_tru: '', khoa_chi_dinh: '', ly_do: '' }

/** Chuẩn hoá dòng DVKT (số nội/ngoại trú về Number) — bỏ dòng trống hẳn. */
const chuanDvkt = (ds = []) => ds
  .map((d) => ({ ...d, ten_dvkt: String(d.ten_dvkt ?? '').trim(), noi_tru: Number(d.noi_tru) || 0, ngoai_tru: Number(d.ngoai_tru) || 0 }))
  .filter((d) => d.ten_dvkt || d.noi_tru || d.ngoai_tru)

/** dd/mm/yyyy từ 'yyyy-mm-dd…'; '' nếu trống. */
const ngayVN = (s) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || ''))
  return m ? `${m[3]}/${m[2]}/${m[1]}` : ''
}

/**
 * Đề tài NCKH + sáng kiến, cải tiến + báo cáo khoa học + bài báo → các dòng
 * tường thuật cho mục II.3 (số lượng + liệt kê thông tin từng mục).
 */
const vanBanNckh = ({ nckh = [], sang_kien: sk = [], khoa_hoc: kh = [], bai_bao: bb = [] } = {}) => {
  if (!nckh.length && !sk.length && !kh.length && !bb.length) return ''
  const dongKh = kh.map((d) => {
    const tt = [
      d.hoi_nghi ? `Hội nghị: ${d.hoi_nghi}` : '',
      d.bao_cao_vien ? `Báo cáo viên: ${d.bao_cao_vien}` : '',
      ngayVN(d.ngay_bao_cao),
    ].filter(Boolean).join('; ')
    return `  + ${d.ten_bao_cao}${tt ? ` (${tt})` : ''}`
  })
  const dongBb = bb.map((d) => {
    const tg = d.tac_gia ? `${d.tac_gia}${d.vai_tro ? ` – ${VAI_TRO_BAI_BAO[d.vai_tro] || d.vai_tro}` : ''}` : (d.vai_tro ? VAI_TRO_BAI_BAO[d.vai_tro] || d.vai_tro : '')
    const tt = [
      d.tap_chi ? `Tạp chí: ${d.tap_chi}` : '',
      tg ? `Tác giả: ${tg}` : '',
      ngayVN(d.ngay_dang) ? `Ngày đăng: ${ngayVN(d.ngay_dang)}` : '',
    ].filter(Boolean).join('; ')
    return `  + ${d.ten_bai_bao}${tt ? ` (${tt})` : ''}`
  })
  const dongNc = nckh.map((d) => `  + ${d.ten_de_tai}${d.cap_thuc_hien ? ` [${CAP_DE_TAI[d.cap_thuc_hien] || d.cap_thuc_hien}]` : ''}${d.chu_nhiem ? ` (Chủ nhiệm: ${d.chu_nhiem})` : ''} — ${TRANG_THAI_DE_TAI[d.trang_thai] || d.trang_thai}`)
  const dongSk = sk.map((d) => {
    const kq = [
      d.dang_ky && d.xep_loai ? `Xếp loại ${d.xep_loai}` : '',
      d.hoi_thao ? `Hội thao: ${DAT_GIAI_HOI_THAO[d.dat_giai] || 'tham gia'}` : '',
    ].filter(Boolean).join('; ')
    return `  + ${d.ten_sang_kien}${d.cap_cong_nhan ? ` [${CAP_DE_TAI[d.cap_cong_nhan] || d.cap_cong_nhan}]` : ''}${d.tac_gia_chinh ? ` (Tác giả: ${d.tac_gia_chinh})` : ''}${kq ? ` — ${kq}` : ''}`
  })
  return [
    `- Nghiên cứu khoa học: ${nckh.length} đề tài`, ...dongNc,
    `- Sáng kiến, cải tiến: ${sk.length} sáng kiến`, ...dongSk,
    `- Báo cáo khoa học: ${kh.length} báo cáo`, ...dongKh,
    `- Bài báo: ${bb.length} bài`, ...dongBb,
  ].join('\n')
}

/** Tỷ lệ % = Số đạt / SL thực hiện × 100, làm tròn 1 chữ số; '' nếu chưa đủ dữ liệu. */
function tinhTyLe(sl, dat) {
  const n = Number(sl)
  if (sl === '' || dat === '' || sl == null || dat == null || !(n > 0)) return ''
  return String(Math.round((Number(dat) / n) * 1000) / 10)
}

/** Các số tổng hợp từ báo cáo ngày — [khoá, nhãn, phụ chú]; đều cho sửa tay. */
const TH_NGAY = [
  ['tong_bn_dieu_tri', 'Số ngày điều trị (cộng dồn)', 'patient-days'],
  ['tong_csc1', 'NB chăm sóc cấp I (thu dung + chuyển khoa đến)'],
  ['tong_csc2_3', 'NB chăm sóc cấp II–III (cộng dồn)'],
  ['tb_bn_ngay', 'TB người bệnh / ngày'],
  ['tb_truc_tiep_cs', 'TB ĐD trực tiếp chăm sóc / ngày'],
  ['tb_ti_le_dd_nb', 'Tỉ lệ ĐD/NB (TB ngày thường) — 1 : x'],
  ['ti_le_giuong', 'Tỉ lệ sử dụng giường (%)'],
  ['tong_dd_hien_tai', 'Tổng ĐD/HS/KTV hiện tại'],
]

/** Gộp nội dung đã lưu lên khung mặc định (đảm bảo đủ khoá lồng nhau, mảng). */
function hopNhat(nd = {}) {
  return {
    ...MAC_ND, ...nd,
    ddt: { ...MAC_ND.ddt, ...(nd.ddt || {}) },
    bien_dong: { ...MAC_ND.bien_dong, ...(nd.bien_dong || {}) },
    dao_tao: { ...MAC_ND.dao_tao, ...(nd.dao_tao || {}) },
    muc2_4: { ...MAC_ND.muc2_4, ...(nd.muc2_4 || {}) },
    danh_gia: { ...MAC_ND.danh_gia, ...(nd.danh_gia || {}) },
    th_ngay: { ...(nd.th_ngay || {}) },
    bang_a: MAC_ND.bang_a.map((r, i) => {
      const row = { ...r, ...((nd.bang_a || [])[i] || {}) }
      const tl = tinhTyLe(row.sl, row.dat)
      return tl === '' ? row : { ...row, ty_le: tl }
    }),
    c6: MAC_ND.c6.map((_, i) => (nd.c6 || [])[i] ?? ''),
  }
}

export default function FormBaoCaoThang() {
  const { donViId } = useParams()
  const [sp] = useSearchParams()
  const nav = useNavigate()
  const qc = useQueryClient()
  const toast = useToast()
  const { user, laDDTruong, laAdmin, chiXem } = useAuth()

  const mac = kyHienTai()
  const thang = Number(sp.get('thang') || mac.thang)
  const nam = Number(sp.get('nam') || mac.nam)

  const [giaTri, setGiaTri] = useState({})
  const [ghiChu, setGhiChu] = useState('')
  const [noiDung, setNoiDung] = useState(MAC_ND)
  const [xacNhanNop, setXacNhanNop] = useState(false)
  const [dangXuat, setDangXuat] = useState(false)
  const [xacNhanChep, setXacNhanChep] = useState(false)
  const [dangChep, setDangChep] = useState(false)

  const { data, isPending: isLoading, error } = useQuery({
    queryKey: ['bao_cao', user.id, donViId, thang, nam],
    queryFn: () => rpc('lay_bao_cao', { p_actor_id: user.id, p_don_vi_id: Number(donViId), p_thang: thang, p_nam: nam }),
  })

  // Tổng hợp từ báo cáo NGÀY (gợi ý điền) và cơ cấu nhân lực (hiện bảng theo mẫu).
  const { data: thNgay } = useQuery({
    queryKey: ['tong_hop_ngay', user.id, donViId, thang, nam],
    queryFn: () => rpc('tong_hop_ngay_thang', { p_actor_id: user.id, p_don_vi_id: Number(donViId), p_thang: thang, p_nam: nam }),
  })
  const { data: coCau } = useQuery({
    queryKey: ['co_cau', user.id, donViId],
    queryFn: () => rpc('co_cau_nhan_luc', { p_actor_id: user.id, p_don_vi_id: Number(donViId) }),
  })
  const laCls = data?.khoi === 'cls'
  // ĐTLT + NCKH của đơn vị trong tháng báo cáo — điền mục II.2 / II.3 (mọi khối).
  const { data: dtNc } = useQuery({
    queryKey: ['dtlt_nckh_thang', user.id, donViId, thang, nam],
    queryFn: () => rpc('tong_hop_dtlt_nckh_thang', { p_actor_id: user.id, p_don_vi_id: Number(donViId), p_thang: thang, p_nam: nam }),
  })
  // Khối CLS: DVKT từ báo cáo ngày + ĐTLT + NCKH trong tháng.
  const { data: thClsSong } = useQuery({
    queryKey: ['tong_hop_cls', user.id, donViId, thang, nam],
    enabled: laCls,
    queryFn: () => rpc('tong_hop_cls_thang', { p_actor_id: user.id, p_don_vi_id: Number(donViId), p_thang: thang, p_nam: nam }),
  })

  useEffect(() => {
    if (!data) return
    setGiaTri(
      Object.fromEntries(
        (data.chi_so || []).map((c) => [c.chi_so_id, c.kieu_du_lieu === 'text' ? (c.gia_tri_text ?? '') : (c.gia_tri_so ?? '')]),
      ),
    )
    setGhiChu(data.bao_cao?.ghi_chu || '')
    const nd = hopNhat(data.bao_cao?.noi_dung || {})
    // Tự điền ĐD trưởng từ tài khoản đang đăng nhập (chỉ khi ĐD trưởng tự làm
    // báo cáo khoa mình, và ô còn trống — không ghi đè dữ liệu đã lưu).
    if (laDDTruong) {
      const dd = nd.ddt
      if (!dd.ho_ten) dd.ho_ten = user.ho_ten || ''
      if (!dd.cap_bac_chuc_vu) dd.cap_bac_chuc_vu = user.chuc_vu || ''
      if (!dd.nam_sinh) dd.nam_sinh = user.nam_sinh || ''
      if (!dd.gioi_tinh) dd.gioi_tinh = user.gioi_tinh || ''
      if (!dd.so_dien_thoai) dd.so_dien_thoai = user.so_dien_thoai || ''
      if (!dd.chung_chi_qldd) dd.chung_chi_qldd = user.chung_chi_qldd || ''
      if (!dd.trinh_do) dd.trinh_do = user.trinh_do || ''
    }
    setNoiDung(nd)
  }, [data])

  // "Tổng số bác sĩ" còn trống → điền sẵn từ số bác sỹ khai ở danh mục đơn vị /
  // thông tin cá nhân. Chạy một lần mỗi lần nạp báo cáo; không ghi đè số đã lưu.
  const daDienBacSy = useRef(null)
  useEffect(() => {
    if (!data || !coCau?.so_bac_sy || daDienBacSy.current === data) return
    daDienBacSy.current = data
    if (['da_nop', 'da_duyet'].includes(data.bao_cao?.trang_thai)) return // bản đã nộp: giữ nguyên
    setNoiDung((p) => (String(p.tong_bac_si ?? '').trim() ? p : { ...p, tong_bac_si: String(coCau.so_bac_sy) }))
  }, [data, coCau])

  const trangThai = data?.bao_cao?.trang_thai || 'chua_tao'
  const tenDonVi = data?.ten_don_vi || ''
  // Chỉ người tạo phiếu hoặc admin mới sửa được nội dung. Phiếu đã nộp/đã duyệt
  // thì người tạo cũng không sửa (phải nhờ Phòng ĐD trả lại); admin toàn quyền.
  const nguoiTao = data?.bao_cao?.nguoi_tao_id
  const khongPhaiChu = nguoiTao != null && nguoiTao !== user.id && !laAdmin
  const khoaSua =
    chiXem || khongPhaiChu || (!laAdmin && ['da_nop', 'da_duyet'].includes(trangThai))

  // Khối CLS: đã nộp / đã duyệt thì bám bản số liệu chốt lúc lưu (không trôi theo
  // báo cáo ngày sửa về sau); còn nháp thì luôn lấy số mới nhất.
  const daChot = ['da_nop', 'da_duyet'].includes(data?.bao_cao?.trang_thai)
  const { data: dmDvkt = [] } = useQuery({
    queryKey: ['dvkt'],
    enabled: laCls,
    queryFn: () => rpc('ds_dvkt', { p_actor_id: user.id }),
    staleTime: 5 * 60_000,
  })
  const thCls = (daChot && noiDung.cls_so_lieu) || thClsSong || noiDung.cls_so_lieu || null
  // Số hiệu lực = số hệ thống tổng hợp, đè bởi phần người dùng đã sửa tay.
  const coSua = (k) => Object.prototype.hasOwnProperty.call(noiDung, k) && noiDung[k] != null
  const suaTh = coSua('cls_sua_th')
  const suaTc = coSua('cls_sua_tc')
  const suaKtv = coSua('cls_sua_ktv') && String(noiDung.cls_sua_ktv).trim() !== ''
  const thClsHL = useMemo(() => {
    if (!thCls && !suaTh && !suaTc && !suaKtv) return null
    const g = thCls || { so_ngay: 0, tb_lam_viec: null, thuc_hien: [], tu_choi: [] }
    return {
      ...g,
      thuc_hien: suaTh ? chuanDvkt(noiDung.cls_sua_th) : (g.thuc_hien || []),
      tu_choi: suaTc ? chuanDvkt(noiDung.cls_sua_tc) : (g.tu_choi || []),
      tb_lam_viec: suaKtv ? Number(noiDung.cls_sua_ktv) : g.tb_lam_viec,
      da_sua: suaTh || suaTc || suaKtv,
    }
  }, [thCls, suaTh, suaTc, suaKtv, noiDung.cls_sua_th, noiDung.cls_sua_tc, noiDung.cls_sua_ktv])
  const boSuaCls = (k) => setNoiDung((p) => {
    const n = { ...p }
    for (const x of k ? [k] : ['cls_sua_th', 'cls_sua_tc', 'cls_sua_ktv']) delete n[x]
    return n
  })

  // Ô ĐTLT / NCKH còn trống → điền sẵn từ báo cáo tương ứng của tháng báo cáo
  // (một lần mỗi lần nạp, không ghi đè số đã nhập, bỏ qua bản đã nộp).
  const daDienDtNc = useRef(null)
  useEffect(() => {
    if (!data || !dtNc || daDienDtNc.current === data || daChot) return
    daDienDtNc.current = data
    setNoiDung((p) => ({
      ...p,
      dao_tao: {
        so_lop: String(p.dao_tao.so_lop ?? '').trim() ? p.dao_tao.so_lop : String(dtNc.dao_tao.so_lop || ''),
        hoc_vien_dat: String(p.dao_tao.hoc_vien_dat ?? '').trim() ? p.dao_tao.hoc_vien_dat : String(dtNc.dao_tao.so_nguoi || ''),
      },
      muc2_3: String(p.muc2_3 ?? '').trim() ? p.muc2_3 : vanBanNckh(dtNc),
    }))
  }, [data, dtNc, daChot])

  const layLaiDaoTao = () => {
    if (!dtNc) return
    setNoiDung((p) => ({ ...p, dao_tao: { so_lop: String(dtNc.dao_tao.so_lop), hoc_vien_dat: String(dtNc.dao_tao.so_nguoi) } }))
    toast.ok(`Đã lấy ${dtNc.dao_tao.so_lop} lớp / ${dtNc.dao_tao.so_nguoi} người từ báo cáo đào tạo liên tục tháng ${thang}/${nam}`)
  }
  const layLaiNckh = () => {
    if (!dtNc) return
    const soSk = dtNc.sang_kien?.length || 0
    const soKh = dtNc.khoa_hoc?.length || 0
    const soBb = dtNc.bai_bao?.length || 0
    setNoiDung((p) => ({ ...p, muc2_3: vanBanNckh(dtNc) }))
    toast.ok(dtNc.nckh.length || soSk || soKh || soBb
      ? `Đã lấy ${dtNc.nckh.length} đề tài NCKH, ${soSk} sáng kiến, ${soKh} báo cáo khoa học, ${soBb} bài báo tháng ${thang}/${nam}`
      : `Không có đề tài NCKH / sáng kiến / báo cáo khoa học / bài báo nào trong tháng ${thang}/${nam}`)
  }
  const goiYDaoTao = dtNc ? `Báo cáo ĐTLT tháng ${thang}/${nam}: ${so(dtNc.dao_tao.so_lop)} lớp` : undefined
  const goiYHocVien = dtNc ? `Báo cáo ĐTLT: ${so(dtNc.dao_tao.so_nguoi)} người tham gia` : undefined
  const nutDaoTao = (
    <Field label=" ">
      <button type="button" className="btn sm" disabled={khoaSua || !dtNc} onClick={layLaiDaoTao}>
        <RefreshCw size={14} /> Lấy dữ liệu từ báo cáo ĐTLT
      </button>
    </Field>
  )
  const nutNckh = (
    <div className="full">
      <button type="button" className="btn sm" disabled={khoaSua || !dtNc} onClick={layLaiNckh}>
        <RefreshCw size={14} /> Lấy dữ liệu từ NCKH, sáng kiến, báo cáo khoa học, bài báo
      </button>
    </div>
  )

  const nhomChiSo = useMemo(() => {
    const m = new Map()
    for (const c of data?.chi_so || []) {
      const k = c.nhom || 'Khác'
      if (!m.has(k)) m.set(k, [])
      m.get(k).push(c)
    }
    return [...m.entries()]
  }, [data])

  // Số tổng hợp hiệu lực = số hệ thống tính, đè bởi giá trị người dùng đã sửa.
  const suaNgay = noiDung.th_ngay || {}
  const daSuaNgay = Object.keys(suaNgay).length > 0
  const thNgayHL = useMemo(() => {
    if (!thNgay) return null
    const r = { ...thNgay, da_sua: daSuaNgay }
    for (const [k, v] of Object.entries(suaNgay)) r[k] = v === '' ? null : Number(v)
    r.goi_y = { ...(thNgay.goi_y || {}), NS01: r.tong_dd_hien_tai, CS02: r.tong_bn_dieu_tri, CS03: r.tong_csc1, CS04: r.tong_csc2_3 }
    return r
  }, [thNgay, suaNgay, daSuaNgay])

  // Setters cho noi_dung
  const setTop = (k, v) => setNoiDung((p) => ({ ...p, [k]: v }))
  const setGrp = (g, k, v) => setNoiDung((p) => ({ ...p, [g]: { ...p[g], [k]: v } }))
  const setBangA = (i, k, v) => setNoiDung((p) => ({
    ...p,
    bang_a: p.bang_a.map((r, j) => {
      if (j !== i) return r
      const row = { ...r, [k]: v }
      return { ...row, ty_le: tinhTyLe(row.sl, row.dat) }
    }),
  }))
  const setC6 = (i, v) => setNoiDung((p) => ({ ...p, c6: p.c6.map((x, j) => (j === i ? v : x)) }))
  const khoiPhucNgay = (k) => setNoiDung((p) => {
    const th = { ...p.th_ngay }
    if (k) delete th[k]
    return { ...p, th_ngay: k ? th : {} }
  })

  const dienTuNgay = () => {
    if (!thNgayHL?.goi_y || !data?.chi_so) return
    const theoMa = Object.fromEntries(data.chi_so.map((c) => [c.ma, c.chi_so_id]))
    const capNhat = {}
    for (const [ma, val] of Object.entries(thNgayHL.goi_y)) {
      if (val === null || val === undefined) continue
      const id = theoMa[ma]
      if (id != null) capNhat[id] = val
    }
    const n = Object.keys(capNhat).length
    setGiaTri((prev) => ({ ...prev, ...capNhat }))
    toast.ok(n ? `Đã điền ${n} chỉ số từ báo cáo ngày — kiểm tra lại trước khi lưu` : 'Không có chỉ số khớp để điền')
  }

  const xuatWord = async () => {
    try {
      setDangXuat(true)
      const cc = coCau || (await rpc('co_cau_nhan_luc', { p_actor_id: user.id, p_don_vi_id: Number(donViId) }))
      const chiSoData = (data.chi_so || []).map((c) => ({
        ma: c.ma, ten: c.ten, don_vi_tinh: c.don_vi_tinh, nhom: c.nhom, gia_tri: giaTri[c.chi_so_id] ?? '',
      }))
      await xuatWordBaoCao(laCls
        ? { tenDonVi, thang, nam, coCau: cc, chiSo: [], thNgay: null, ghiChu, noiDung, laCls, thCls: thClsHL }
        : { tenDonVi, thang, nam, coCau: cc, chiSo: chiSoData, thNgay: thNgayHL, ghiChu, noiDung })
      toast.ok('Đã xuất báo cáo Word')
    } catch (e) {
      toast.loi(e)
    } finally {
      setDangXuat(false)
    }
  }

  // Sao chép từ báo cáo tháng trước — CHỈ các mục I, II.4, II.6, III, IV.
  // Không chép II.1–3, Bảng A, số tổng hợp báo cáo ngày, chỉ số thống kê, mục V.
  const kyTruoc = thang <= 1 ? { thang: 12, nam: nam - 1 } : { thang: thang - 1, nam }
  const chepThangTruoc = async () => {
    setXacNhanChep(false)
    try {
      setDangChep(true)
      const r = await rpc('lay_bao_cao', { p_actor_id: user.id, p_don_vi_id: Number(donViId), p_thang: kyTruoc.thang, p_nam: kyTruoc.nam })
      if (!r?.bao_cao) {
        toast.loi(`Chưa có báo cáo tháng ${kyTruoc.thang}/${kyTruoc.nam} để sao chép`)
        return
      }
      const cu = hopNhat(r.bao_cao.noi_dung || {})
      setNoiDung((p) => ({
        ...p,
        // I. Đặc điểm tình hình
        thuan_loi: cu.thuan_loi,
        ddt: { ...cu.ddt },
        tong_bac_si: cu.tong_bac_si,
        bien_dong: { ...cu.bien_dong },
        // II.4 + II.6
        muc2_4: { ...cu.muc2_4 },
        c6: [...cu.c6],
        // III + IV
        danh_gia: { ...cu.danh_gia },
        phuong_huong: cu.phuong_huong,
      }))
      // "Khó khăn" lưu ở ghi_chu — bản bị trả lại thì ghi_chu là lý do trả lại, không chép.
      if (r.bao_cao.trang_thai !== 'tra_lai') setGhiChu(r.bao_cao.ghi_chu || '')
      toast.ok(`Đã sao chép mục I, II.4, II.6, III, IV từ báo cáo tháng ${kyTruoc.thang}/${kyTruoc.nam} — kiểm tra rồi Lưu nháp`)
    } catch (e) {
      toast.loi(e)
    } finally {
      setDangChep(false)
    }
  }

  const luuBaoCao = () =>
    rpc('luu_bao_cao', {
      p_actor_id: user.id,
      p_don_vi_id: Number(donViId),
      p_thang: thang,
      p_nam: nam,
      p_ghi_chu: ghiChu || null,
      // Khối CLS: chốt kèm bảng DVKT tổng hợp để bản đã nộp giữ nguyên số liệu.
      p_noi_dung: laCls && thCls ? { ...noiDung, cls_so_lieu: thCls } : noiDung,
      p_gia_tri: laCls ? [] : (data.chi_so || []).map((c) => ({
        chi_so_id: c.chi_so_id,
        gia_tri_so: c.kieu_du_lieu === 'text' ? null : (giaTri[c.chi_so_id] ?? ''),
        gia_tri_text: c.kieu_du_lieu === 'text' ? (giaTri[c.chi_so_id] ?? '') : null,
      })),
    })

  const luuMut = useMutation({
    mutationFn: luuBaoCao,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['bao_cao'] })
      qc.invalidateQueries({ queryKey: ['ds_bao_cao'] })
      toast.ok('Đã lưu bản nháp')
    },
    onError: (e) => toast.loi(e),
  })

  const nopMut = useMutation({
    mutationFn: async () => {
      const id = await luuBaoCao()
      return rpc('nop_bao_cao', { p_bao_cao_id: id, p_nguoi_dung_id: user.id })
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['bao_cao'] })
      qc.invalidateQueries({ queryKey: ['ds_bao_cao'] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
      toast.ok('Đã nộp báo cáo cho Phòng Điều dưỡng')
      setXacNhanNop(false)
      nav('/bao-cao')
    },
    onError: (e) => {
      toast.loi(e)
      setXacNhanNop(false)
    },
  })

  if (isLoading) return <Loading />
  if (error) return <ErrorBox error={error} />

  const dis = khoaSua
  const tyleDdGiuong = coCau && coCau.giuong_ke_hoach ? diem(Math.round((coCau.tong / coCau.giuong_ke_hoach) * 100) / 100) : null
  const tongNl = (coCau?.tong || 0) + (coCau?.tong_phu || 0)
  const tyleKtvBs = Number(noiDung.tong_bac_si) > 0 && tongNl
    ? diem(Math.round((tongNl / Number(noiDung.tong_bac_si)) * 100) / 100)
    : null
  // Kỳ số liệu: từ 26 tháng trước đến 25 tháng của kỳ báo cáo.
  const thangTruoc = thang <= 1 ? { thang: 12, nam: nam - 1 } : { thang: thang - 1, nam }
  const kySoLieu = `Số liệu lấy từ 26/${thangTruoc.thang}/${thangTruoc.nam} – 25/${thang}/${nam}`

  return (
    <>
      <div className="page-head">
        <button className="btn ghost icon" onClick={() => nav('/bao-cao')} aria-label="Quay lại">
          <ArrowLeft size={19} />
        </button>
        <div>
          <h1>{laCls ? 'Báo cáo công tác tháng' : 'Báo cáo công tác điều dưỡng tháng'} {thang}/{nam}</h1>
          <p>
            {tenDonVi} · <Badge tone={MAU_TRANG_THAI_BAO_CAO[trangThai]}>{TRANG_THAI_BAO_CAO[trangThai]}</Badge>
          </p>
          {!laCls && <p className="small muted">{kySoLieu}</p>}
        </div>
        <span className="spacer" />
        <div className="btn-row">
          <button className="btn" disabled={dis || dangChep} onClick={() => setXacNhanChep(true)}
            title={`Chép mục I, II.4, II.6, III, IV từ báo cáo tháng ${kyTruoc.thang}/${kyTruoc.nam}`}>
            <Copy size={16} /> {dangChep ? 'Đang sao chép…' : 'Sao chép tháng trước'}
          </button>
          <button className="btn" disabled={dangXuat} onClick={xuatWord}>
            <FileText size={16} /> {dangXuat ? 'Đang xuất…' : 'Xuất Word'}
          </button>
          <button className="btn" disabled={dis || luuMut.isPending} onClick={() => luuMut.mutate()}>
            <Save size={16} /> {luuMut.isPending ? 'Đang lưu…' : 'Lưu nháp'}
          </button>
          <button
            className="btn primary"
            disabled={dis || nopMut.isPending || trangThai === 'da_duyet'}
            onClick={() => setXacNhanNop(true)}
          >
            <Send size={16} /> Nộp báo cáo
          </button>
        </div>
      </div>

      {trangThai === 'tra_lai' && data?.bao_cao?.ghi_chu && (
        <div className="alert danger mb">
          <Info size={17} />
          <span><b>Phòng Điều dưỡng đã trả lại:</b> {data.bao_cao.ghi_chu}</span>
        </div>
      )}
      {dis && (
        <div className="alert info mb">
          <Info size={17} />
          <span>
            {chiXem
              ? 'Tài khoản lãnh đạo chỉ xem báo cáo, không chỉnh sửa.'
              : khongPhaiChu
                ? 'Báo cáo này do người khác lập — chỉ người lập hoặc quản trị mới sửa được.'
                : 'Báo cáo đã nộp — liên hệ Phòng Điều dưỡng để được trả lại nếu cần sửa.'}
          </span>
        </div>
      )}

      {/* ───────── I. ĐẶC ĐIỂM TÌNH HÌNH ───────── */}
      <Card title="I. Đặc điểm tình hình" className="mb">
        <div className="form-grid">
          <TA full label="Thuận lợi" value={noiDung.thuan_loi} dis={dis} onChange={(v) => setTop('thuan_loi', v)} />
          <TA full label="Khó khăn" value={ghiChu} dis={dis} onChange={setGhiChu}
            hint="Cũng là ghi chú / đề xuất chung của đơn vị gửi Phòng Điều dưỡng" />

          <span className="form-sep">1. Điều dưỡng trưởng / hành chính trưởng / KTV trưởng</span>
          <TX label="Họ và tên" value={noiDung.ddt.ho_ten} dis={dis} onChange={(v) => setGrp('ddt', 'ho_ten', v)} />
          <TX label="Năm sinh" value={noiDung.ddt.nam_sinh} dis={dis} onChange={(v) => setGrp('ddt', 'nam_sinh', v)} />
          <Field label="Giới tính">
            <select className="select" disabled={dis} value={noiDung.ddt.gioi_tinh} onChange={(e) => setGrp('ddt', 'gioi_tinh', e.target.value)}>
              <option value="">—</option><option value="Nam">Nam</option><option value="Nữ">Nữ</option>
            </select>
          </Field>
          <TX label="Chức vụ" value={noiDung.ddt.cap_bac_chuc_vu} dis={dis} onChange={(v) => setGrp('ddt', 'cap_bac_chuc_vu', v)} />
          <TX label="Số điện thoại" value={noiDung.ddt.so_dien_thoai} dis={dis} onChange={(v) => setGrp('ddt', 'so_dien_thoai', v)} />
          <TX label="Trình độ chuyên môn" value={noiDung.ddt.trinh_do} dis={dis} onChange={(v) => setGrp('ddt', 'trinh_do', v)} />
          <Field label="Chứng chỉ quản lý điều dưỡng">
            <select className="select" disabled={dis} value={noiDung.ddt.chung_chi_qldd} onChange={(e) => setGrp('ddt', 'chung_chi_qldd', e.target.value)}>
              <option value="">—</option>
              <option value="Đã có">Đã có</option>
              <option value="Chưa có">Chưa có</option>
            </select>
          </Field>

          <span className="form-sep">2. Cơ cấu nhân lực (tự tổng hợp từ hồ sơ nhân sự)</span>
          <div className="full">
            <BangNhanLuc coCau={coCau} laCls={laCls} />
            <div className="th-nl-phu">
              {laCls ? (
                <>
                  <span>Tổng nhân lực: <b>{coCau ? so(tongNl) : '—'}</b></span>
                  <span>Tỷ lệ KTV/Bác sĩ: <b>{tyleKtvBs ?? '—'}</b></span>
                </>
              ) : (
                <>
                  <span>Tổng giường kế hoạch: <b>{coCau ? so(coCau.giuong_ke_hoach) : '—'}</b></span>
                  <span>Tỷ lệ ĐD/giường: <b>{tyleDdGiuong ?? '—'}</b></span>
                  <span>Tổng ĐD/HS/KTV: <b>{coCau ? so(coCau.tong) : '—'}</b></span>
                </>
              )}
            </div>
          </div>
          <TX label="Tổng số bác sĩ tại đơn vị" value={noiDung.tong_bac_si} dis={dis} onChange={(v) => setTop('tong_bac_si', v)} />
          <NUM label="Biến động: tuyển mới" value={noiDung.bien_dong.tuyen_moi} dis={dis} onChange={(v) => setGrp('bien_dong', 'tuyen_moi', v)} />
          <NUM label="Nghỉ / chuyển công tác" value={noiDung.bien_dong.nghi_chuyen} dis={dis} onChange={(v) => setGrp('bien_dong', 'nghi_chuyen', v)} />
          <NUM label="Nghỉ thai sản / dài hạn" value={noiDung.bien_dong.thai_san} dis={dis} onChange={(v) => setGrp('bien_dong', 'thai_san', v)} />
        </div>
      </Card>

      {/* ───────── Tổng hợp từ báo cáo ngày ───────── */}
      {!laCls && thNgay && (
        <Card className="mb" tight
          title={thNgay.so_ngay
            ? `Tổng hợp từ báo cáo ngày (${thNgay.so_ngay} ngày trong tháng ${thang}/${nam})`
            : `Tổng hợp số liệu tháng ${thang}/${nam} (chưa có báo cáo ngày — nhập tay)`}>
          <div className="th-ngay-grid">
            {TH_NGAY.map(([k, nhan, phu]) => {
              const daSua = Object.prototype.hasOwnProperty.call(suaNgay, k)
              const goc = thNgay[k]
              return (
                <ThoNgay key={k} nhan={nhan} dis={dis} daSua={daSua}
                  value={daSua ? suaNgay[k] : (goc ?? '')}
                  onChange={(v) => setGrp('th_ngay', k, v)}
                  onKhoiPhuc={() => khoiPhucNgay(k)}
                  phu={daSua
                    ? `Hệ thống tính: ${goc === null || goc === undefined ? '—' : diem(goc)}`
                    : k === 'ti_le_giuong' ? `${so(thNgay.giuong_ke_hoach)} giường KH`
                    : k === 'tb_ti_le_dd_nb' ? `${so(thNgay.so_ngay_thuong ?? 0)} ngày thường, trừ T7–CN, lễ` : phu} />
              )
            })}
          </div>
          <div className="btn-row mt">
            <button className="btn primary sm" disabled={dis} onClick={dienTuNgay}>
              <Wand2 size={15} /> Điền số liệu vào chỉ số tương ứng
            </button>
            {daSuaNgay && (
              <button className="btn sm" disabled={dis} onClick={() => khoiPhucNgay()}>
                <RotateCcw size={15} /> Khôi phục số hệ thống
              </button>
            )}
            <span className="small muted" style={{ alignSelf: 'center' }}>
              <CalendarDays size={13} /> Điền CS02 (số ngày điều trị), CS03/CS04 (phân cấp chăm sóc), NS01 (tổng ĐD).
            </span>
          </div>
        </Card>
      )}

      {!laCls && thNgay?.thu_dung && (
        <Card className="mb" tight title="Thu dung người bệnh trong kỳ (tổng hợp từ báo cáo ngày)">
          <BangThuDung rows={thNgay.thu_dung} nhanSoCu="Đầu kỳ" nhanConLai="Cuối kỳ" />
        </Card>
      )}

      {/* ───────── II. KẾT QUẢ THỰC HIỆN NHIỆM VỤ (khối CLS) ───────── */}
      {laCls && (
        <datalist id="dm-dvkt-thang">
          {dmDvkt.map((d) => <option key={d.id} value={d.ten} />)}
        </datalist>
      )}
      {laCls && (
        <Card title="II. Kết quả thực hiện nhiệm vụ tháng trước" className="mb">
          <div className="form-grid">
            <TA full label="1. Sẵn sàng chiến đấu, phòng chống dịch, nhiệm vụ đột xuất" value={noiDung.muc2_1} dis={dis} onChange={(v) => setTop('muc2_1', v)} />

            <span className="form-sep">2. Tham mưu, quản lý, đào tạo, huấn luyện chuyên môn</span>
            <NUM label="Số lớp tham gia / tổ chức" value={noiDung.dao_tao.so_lop} dis={dis} onChange={(v) => setGrp('dao_tao', 'so_lop', v)} hint={goiYDaoTao} />
            <NUM label="Số học viên đạt chuẩn" value={noiDung.dao_tao.hoc_vien_dat} dis={dis} onChange={(v) => setGrp('dao_tao', 'hoc_vien_dat', v)} hint={goiYHocVien} />
            {nutDaoTao}
            <TA full label="Nội dung khác (tham mưu, quản lý…)" value={noiDung.muc2_2} dis={dis} onChange={(v) => setTop('muc2_2', v)} />

            <span className="form-sep">3. Nghiên cứu khoa học, cải tiến kỹ thuật chăm sóc</span>
            <TA full label="Đề tài, sáng kiến, báo cáo khoa học, bài báo" value={noiDung.muc2_3} dis={dis} rows={3} onChange={(v) => setTop('muc2_3', v)}
              hint={`Tự lấy từ báo cáo NCKH, Sáng kiến, Báo cáo khoa học, Bài báo tháng ${thang}/${nam} — sửa thêm được`} />
            {nutNckh}

            <span className="form-sep">4. Công tác chuyên môn <span className="small muted">(tự tổng hợp từ báo cáo ngày — sửa / thêm dòng được)</span></span>
            <div className="full">
              <div className="cls-th-dau">
                <p className="small muted" style={{ margin: 0 }}>
                  {!thCls && !thClsHL ? 'Đang tải…' : thCls?.so_ngay
                    ? `Tổng hợp ${thCls.so_ngay} báo cáo ngày trong tháng ${thang}/${nam}${daChot && noiDung.cls_so_lieu ? ' · số liệu đã chốt khi nộp' : ''}`
                    : `Chưa có báo cáo ngày nào trong tháng ${thang}/${nam} — nhập tay vào bảng.`}
                </p>
                <div className={`th-ngay-o cls-ktv${coSua('cls_sua_ktv') ? ' da-sua' : ''}`}>
                  <span className="th-ngay-nhan">KTV làm việc TB / ngày</span>
                  <div className="th-ngay-nhap">
                    <input type="number" min="0" step="any" className="input th-ngay-gt" disabled={dis}
                      value={coSua('cls_sua_ktv') ? noiDung.cls_sua_ktv : (thCls?.tb_lam_viec ?? '')}
                      onChange={(e) => setTop('cls_sua_ktv', e.target.value)} />
                    {coSua('cls_sua_ktv') && !dis && (
                      <button type="button" className="btn ghost icon sm" title="Khôi phục số hệ thống tính" onClick={() => boSuaCls('cls_sua_ktv')}>
                        <RotateCcw size={14} />
                      </button>
                    )}
                  </div>
                  {coSua('cls_sua_ktv') && <span className="th-ngay-phu">Hệ thống tính: {thCls?.tb_lam_viec == null ? '—' : diem(thCls.tb_lam_viec)}</span>}
                </div>
              </div>
              <BangDvktThang dis={dis} daSua={suaTh}
                ds={suaTh ? noiDung.cls_sua_th : (thCls?.thuc_hien || [])}
                onDoi={(ds) => setTop('cls_sua_th', ds)}
                onKhoiPhuc={() => boSuaCls('cls_sua_th')} />
            </div>
            <TA full label="Nhận xét thêm" value={noiDung.cls_chuyen_mon} dis={dis} onChange={(v) => setTop('cls_chuyen_mon', v)} />

            <span className="form-sep">5. Từ chối mẫu bệnh phẩm / chỉ định DVKT <span className="small muted">(tự tổng hợp từ báo cáo ngày — sửa / thêm dòng được)</span></span>
            <div className="full">
              <BangDvktThang tuChoi dis={dis} daSua={suaTc}
                ds={suaTc ? noiDung.cls_sua_tc : (thCls?.tu_choi || [])}
                onDoi={(ds) => setTop('cls_sua_tc', ds)}
                onKhoiPhuc={() => boSuaCls('cls_sua_tc')} />
            </div>
            <TA full label="Nhận xét thêm" value={noiDung.cls_tu_choi} dis={dis} onChange={(v) => setTop('cls_tu_choi', v)} />
          </div>
        </Card>
      )}

      {/* ───────── II. KẾT QUẢ THỰC HIỆN NHIỆM VỤ (khối lâm sàng) ───────── */}
      {!laCls && (
      <Card title="II. Kết quả thực hiện nhiệm vụ trong kỳ" className="mb">
        <div className="form-grid">
          <TA full label="1. Sẵn sàng chiến đấu, phòng chống dịch, nhiệm vụ đột xuất" value={noiDung.muc2_1} dis={dis} onChange={(v) => setTop('muc2_1', v)} />
          <TA full label="2. Tham mưu, quản lý, đào tạo, huấn luyện chuyên môn" value={noiDung.muc2_2} dis={dis} onChange={(v) => setTop('muc2_2', v)} />
          <NUM label="Số lớp tham gia / tổ chức" value={noiDung.dao_tao.so_lop} dis={dis} onChange={(v) => setGrp('dao_tao', 'so_lop', v)} hint={goiYDaoTao} />
          <NUM label="Số học viên đạt chuẩn" value={noiDung.dao_tao.hoc_vien_dat} dis={dis} onChange={(v) => setGrp('dao_tao', 'hoc_vien_dat', v)} hint={goiYHocVien} />
          {nutDaoTao}
          <TA full label="3. Nghiên cứu khoa học, cải tiến kỹ thuật chăm sóc" value={noiDung.muc2_3} dis={dis} rows={3} onChange={(v) => setTop('muc2_3', v)}
            hint={`Tự lấy từ báo cáo NCKH, Sáng kiến, Báo cáo khoa học, Bài báo tháng ${thang}/${nam} — sửa thêm được`} />
          {nutNckh}

          <span className="form-sep">4. Hoạt động chuyên môn chăm sóc người bệnh (TT 31/2021/TT-BYT)</span>
          <NUM label="Tỷ lệ nhận định & phân cấp CS trong 24h đầu (%)" value={noiDung.muc2_4.ti_le_24h} dis={dis} onChange={(v) => setGrp('muc2_4', 'ti_le_24h', v)} />
          <NUM label="Tỷ lệ ghi chép HSBA điện tử, ký số đúng hạn (%)" value={noiDung.muc2_4.ti_le_hsba} dis={dis} onChange={(v) => setGrp('muc2_4', 'ti_le_hsba', v)} />
          <NUM label="Tỷ lệ tuân thủ bàn giao SBAR (%)" value={noiDung.muc2_4.ti_le_sbar} dis={dis} onChange={(v) => setGrp('muc2_4', 'ti_le_sbar', v)} />
          <NUM label="Tỷ lệ đánh giá té ngã / loét / VTE khi nhập viện (%)" value={noiDung.muc2_4.ti_le_danhgia} dis={dis} onChange={(v) => setGrp('muc2_4', 'ti_le_danhgia', v)} />

          <span className="form-sep">5. Bảng A — Chỉ số chuyên môn khối lâm sàng <span className="small muted">(Tỷ lệ % tự tính = Số đạt / SL thực hiện)</span></span>
          <div className="full" style={{ overflowX: 'auto' }}>
            <table className="tbl bc-banga">
              <thead>
                <tr>
                  <th style={{ width: 34 }}>TT</th><th>Chỉ số</th>
                  <th style={{ width: 130 }}>SL thực hiện</th><th style={{ width: 130 }}>Số đạt</th>
                  <th style={{ width: 110 }}>Tỷ lệ %</th><th style={{ width: 150 }}>Ngưỡng</th>
                </tr>
              </thead>
              <tbody>
                {BANG_A.map(([ten, , nguong], i) => (
                  <tr key={i}>
                    <td className="small muted ba-tt">{i + 1}</td>
                    <td className="ba-ten" data-tt={i + 1}>{ten}</td>
                    <td className="ba-sl" data-nhan="SL thực hiện"><input type="number" min="0" className="input" disabled={dis} value={noiDung.bang_a[i].sl} onChange={(e) => setBangA(i, 'sl', e.target.value)} /></td>
                    <td className="ba-dat" data-nhan="Số đạt"><input type="number" min="0" className="input" disabled={dis} value={noiDung.bang_a[i].dat} onChange={(e) => setBangA(i, 'dat', e.target.value)} /></td>
                    <td className="ba-tyle" data-nhan="Tỷ lệ %">
                      <input className="input ba-tyle-tu" readOnly tabIndex={-1} title="Tự tính = Số đạt / SL thực hiện × 100"
                        value={noiDung.bang_a[i].ty_le === '' ? '' : `${diem(noiDung.bang_a[i].ty_le)}%`} />
                    </td>
                    <td className="small muted nowrap ba-nguong" data-nhan="Ngưỡng">{nguong}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <span className="form-sep">6. Tự chấm chất lượng điều dưỡng (Bộ tiêu chí CLBV — Mục C6)</span>
          {C6.map(([ma, noi], i) => (
            <Field key={ma} full label={`${ma} — ${noi}`}>
              <select className="select" style={{ maxWidth: 160 }} disabled={dis} value={noiDung.c6[i]} onChange={(e) => setC6(i, e.target.value)}>
                <option value="">— Mức 1–5 —</option>
                {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </Field>
          ))}
        </div>
      </Card>
      )}

      {/* ───────── Số liệu chỉ số thống kê (danh mục cấu hình) ───────── */}
      {!laCls && nhomChiSo.length > 0 && (
        <Card title="Số liệu chỉ số thống kê" className="mb" tight>
          <div className="bc-chiso-cols">
          {nhomChiSo.map(([nhom, ds]) => (
            <div key={nhom} className="bc-chiso-nhom">
              <div className="form-sep" style={{ marginTop: 0 }}>{nhom}</div>
              <table className="tbl bc-chiso">
                <thead>
                  <tr><th style={{ width: 80 }}>Mã</th><th>Chỉ số</th><th style={{ width: 110 }}>Đơn vị tính</th><th style={{ width: 220 }}>Giá trị</th></tr>
                </thead>
                <tbody>
                  {ds.map((c) => (
                    <tr key={c.chi_so_id}>
                      <td className="small muted bc-ma">{c.ma}</td>
                      <td className="bc-ten">{c.ten}</td>
                      <td className="small muted bc-dvt" data-nhan="Đơn vị tính">{c.don_vi_tinh || '—'}</td>
                      <td className="bc-gt">
                        {c.kieu_du_lieu === 'text' ? (
                          <textarea className="textarea" style={{ minHeight: 56 }} disabled={dis}
                            value={giaTri[c.chi_so_id] ?? ''} onChange={(e) => setGiaTri({ ...giaTri, [c.chi_so_id]: e.target.value })} />
                        ) : (
                          <input type="number" step={c.kieu_du_lieu === 'ti_le' ? '0.1' : '1'} min="0" className="input"
                            style={{ textAlign: 'right' }} disabled={dis}
                            value={giaTri[c.chi_so_id] ?? ''} onChange={(e) => setGiaTri({ ...giaTri, [c.chi_so_id]: e.target.value })} />
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
          </div>
        </Card>
      )}

      {/* ───────── III / IV / V ───────── */}
      <Card title="III. Đánh giá chung" className="mb">
        <div className="form-grid">
          <TA full label="1. Ưu điểm nổi bật" value={noiDung.danh_gia.uu_diem} dis={dis} onChange={(v) => setGrp('danh_gia', 'uu_diem', v)} />
          <TA full label="2. Tồn tại, hạn chế" value={noiDung.danh_gia.ton_tai} dis={dis} onChange={(v) => setGrp('danh_gia', 'ton_tai', v)} />
          <TA label="3a. Nguyên nhân chủ quan" value={noiDung.danh_gia.nguyen_nhan_cq} dis={dis} onChange={(v) => setGrp('danh_gia', 'nguyen_nhan_cq', v)} />
          <TA label="3b. Nguyên nhân khách quan" value={noiDung.danh_gia.nguyen_nhan_kq} dis={dis} onChange={(v) => setGrp('danh_gia', 'nguyen_nhan_kq', v)} />
          <TA full label="4. Bài học kinh nghiệm" value={noiDung.danh_gia.bai_hoc} dis={dis} onChange={(v) => setGrp('danh_gia', 'bai_hoc', v)} />
        </div>
      </Card>

      <Card title={`IV. Phương hướng nhiệm vụ trọng tâm ${laCls ? 'tháng' : 'kỳ'} tiếp theo`} className="mb">
        <TA noField value={noiDung.phuong_huong} dis={dis} onChange={(v) => setTop('phuong_huong', v)} rows={4} />
      </Card>

      <Card title="V. Kiến nghị, đề xuất" className="mb">
        <div className="form-grid">
          <TA full label="Đối với Ban Giám đốc Bệnh viện" value={noiDung.kien_nghi_bgd} dis={dis} onChange={(v) => setTop('kien_nghi_bgd', v)} />
          <TA full label="Đối với Phòng Điều dưỡng / phòng chức năng" value={noiDung.kien_nghi_pdd} dis={dis} onChange={(v) => setTop('kien_nghi_pdd', v)} />
        </div>
      </Card>

      <XacNhan
        open={xacNhanChep}
        title="Sao chép báo cáo tháng trước"
        message={`Chép nội dung từ báo cáo tháng ${kyTruoc.thang}/${kyTruoc.nam} vào các mục: I. Đặc điểm tình hình; II.4 Hoạt động chuyên môn chăm sóc người bệnh; II.6 Tự chấm C6; III. Đánh giá chung; IV. Phương hướng. Nội dung đang có ở các mục này sẽ bị thay thế (chưa lưu cho tới khi bấm Lưu nháp).`}
        okText="Sao chép"
        onOk={chepThangTruoc}
        onCancel={() => setXacNhanChep(false)}
      />

      <XacNhan
        open={xacNhanNop}
        title="Nộp báo cáo tháng"
        message={`Nộp báo cáo tháng ${thang}/${nam} của ${tenDonVi} cho Phòng Điều dưỡng? Sau khi nộp bạn không sửa được cho tới khi Phòng ĐD trả lại.`}
        okText="Nộp"
        onOk={() => nopMut.mutate()}
        onCancel={() => setXacNhanNop(false)}
      />
    </>
  )
}

/* ─────────────── Ô nhập dùng chung ─────────────── */

function TX({ label, value, onChange, dis, hint }) {
  return (
    <Field label={label} hint={hint}>
      <input className="input" disabled={dis} value={value ?? ''} onChange={(e) => onChange(e.target.value)} />
    </Field>
  )
}
function NUM({ label, value, onChange, dis, hint }) {
  return (
    <Field label={label} hint={hint}>
      <input type="number" min="0" className="input" disabled={dis} value={value ?? ''} onChange={(e) => onChange(e.target.value)} />
    </Field>
  )
}
function TA({ label, value, onChange, dis, hint, full, rows = 2, noField }) {
  const ta = (
    <textarea className="textarea" style={{ minHeight: rows * 22 }} disabled={dis} value={value ?? ''} onChange={(e) => onChange(e.target.value)} />
  )
  if (noField) return ta
  return <Field label={label} hint={hint} full={full}>{ta}</Field>
}

/** Ô tổng hợp báo cáo ngày — sửa được; ô đã sửa có viền nhấn + nút khôi phục. */
function ThoNgay({ nhan, value, onChange, onKhoiPhuc, daSua, dis, phu }) {
  return (
    <div className={`th-ngay-o${daSua ? ' da-sua' : ''}`}>
      <span className="th-ngay-nhan">{nhan}</span>
      <div className="th-ngay-nhap">
        <input type="number" min="0" step="any" className="input th-ngay-gt" disabled={dis}
          value={value ?? ''} onChange={(e) => onChange(e.target.value)} />
        {daSua && !dis && (
          <button type="button" className="btn ghost icon sm" title="Khôi phục số hệ thống tính" onClick={onKhoiPhuc}>
            <RotateCcw size={14} />
          </button>
        )}
      </div>
      {phu && <span className="th-ngay-phu">{phu}</span>}
    </div>
  )
}

/** Bảng cơ cấu nhân lực đọc-chỉ, dựng từ co_cau_nhan_luc (trình độ × giới tính). */
function BangNhanLuc({ coCau, laCls }) {
  const oo = (v) => (v ? so(v) : '')
  const o2 = (ma, g) => (coCau?.theo?.[ma]?.[g] || 0) + (coCau?.theo_phu?.[ma]?.[g] || 0)
  const tongCot = (g) => CAP_TD.reduce((s, [ma]) => s + o2(ma, g), 0)
  return (
    <div style={{ overflowX: 'auto' }}>
      <table className="tbl th-nl">
        <thead>
          <tr>
            <th rowSpan={2}>Chức danh</th>
            {CAP_TD.map(([, ten]) => <th key={ten} colSpan={2}>{ten}</th>)}
            <th rowSpan={2}>Cộng</th>
          </tr>
          <tr>{CAP_TD.map(([ma]) => [<th key={ma + 'n'}>Nam</th>, <th key={ma + 'u'}>Nữ</th>])}</tr>
        </thead>
        <tbody>
          <tr>
            <td>Điều dưỡng, Hộ sinh, KTV</td>
            {CAP_TD.map(([ma]) => [
              <td key={ma + 'n'} className="center">{oo(coCau?.theo?.[ma]?.nam)}</td>,
              <td key={ma + 'u'} className="center">{oo(coCau?.theo?.[ma]?.nu)}</td>,
            ])}
            <td className="center"><b>{oo(coCau?.tong)}</b></td>
          </tr>
          <tr>
            <td>{laCls ? 'Y sĩ/ĐD làm KTV' : 'Y sĩ làm ĐD'}</td>
            {CAP_TD.map(([ma]) => [
              <td key={ma + 'n'} className="center">{oo(coCau?.theo_phu?.[ma]?.nam)}</td>,
              <td key={ma + 'u'} className="center">{oo(coCau?.theo_phu?.[ma]?.nu)}</td>,
            ])}
            <td className="center"><b>{oo(coCau?.tong_phu)}</b></td>
          </tr>
          <tr>
            <td><b>Cộng</b></td>
            {CAP_TD.map(([ma]) => [
              <td key={ma + 'n'} className="center"><b>{oo(o2(ma, 'nam'))}</b></td>,
              <td key={ma + 'u'} className="center"><b>{oo(o2(ma, 'nu'))}</b></td>,
            ])}
            <td className="center"><b>{oo((tongCot('nam') + tongCot('nu')) || (coCau?.tong || 0) + (coCau?.tong_phu || 0))}</b></td>
          </tr>
        </tbody>
      </table>
    </div>
  )
}

/**
 * Bảng DVKT tổng hợp tháng (khối CLS). Mặc định hiện số hệ thống cộng dồn từ báo
 * cáo ngày; sửa ô / thêm / xoá dòng là chuyển bảng sang bản sửa tay (lưu trong
 * noi_dung) — nút "Lấy lại từ báo cáo ngày" bỏ bản sửa tay.
 */
function BangDvktThang({ ds = [], tuChoi, dis, daSua, onDoi, onKhoiPhuc }) {
  const sua = !dis && onDoi
  const n = (x) => Number(x) || 0
  const noi = ds.reduce((t, d) => t + n(d.noi_tru), 0)
  const ngoai = ds.reduce((t, d) => t + n(d.ngoai_tru), 0)
  const doiO = (i, k, v) => onDoi(ds.map((d, j) => (j === i ? { ...d, [k]: v } : d)))
  const xoa = (i) => onDoi(ds.filter((_, j) => j !== i))
  const them = () => onDoi([...ds, { ...DONG_DVKT }])
  const oChu = (d, i, k, goiY) => (sua
    ? <input className="input" list={goiY} value={d[k] ?? ''} onChange={(e) => doiO(i, k, e.target.value)} />
    : d[k])
  const oSo = (d, i, k) => (sua
    ? <input type="number" min="0" className="input num" value={d[k] ?? ''} onChange={(e) => doiO(i, k, e.target.value)} />
    : so(d[k]))
  const soCot = 5 + (tuChoi ? 2 : 0) + (sua ? 1 : 0)
  return (
    <div className={`table-wrap bc-dvkt-thang${daSua ? ' da-sua' : ''}`}>
      <table className="tbl">
        <thead>
          <tr>
            <th style={{ width: 36 }}>TT</th>
            <th>Dịch vụ kỹ thuật</th>
            <th className="num" style={{ width: 100 }}>Nội trú</th>
            <th className="num" style={{ width: 100 }}>Ngoại trú</th>
            <th className="num" style={{ width: 80 }}>Cộng</th>
            {tuChoi && <th>Khoa/Phòng chỉ định</th>}
            {tuChoi && <th>Lý do từ chối</th>}
            {sua && <th style={{ width: 40 }} />}
          </tr>
        </thead>
        <tbody>
          {ds.map((d, i) => (
            <tr key={i}>
              <td className="center">{i + 1}</td>
              <td>{oChu(d, i, 'ten_dvkt', 'dm-dvkt-thang')}</td>
              <td className="num">{oSo(d, i, 'noi_tru')}</td>
              <td className="num">{oSo(d, i, 'ngoai_tru')}</td>
              <td className="num"><b>{so(n(d.noi_tru) + n(d.ngoai_tru))}</b></td>
              {tuChoi && <td>{oChu(d, i, 'khoa_chi_dinh')}</td>}
              {tuChoi && <td>{oChu(d, i, 'ly_do')}</td>}
              {sua && (
                <td className="center">
                  <button type="button" className="btn ghost icon sm" title="Xoá dòng" onClick={() => xoa(i)}>
                    <Trash2 size={14} />
                  </button>
                </td>
              )}
            </tr>
          ))}
          {!ds.length && (
            <tr>
              <td colSpan={soCot} className="center small muted">Không có</td>
            </tr>
          )}
          <tr className="row-nhom">
            <td />
            <td>Tổng</td>
            <td className="num">{so(noi)}</td>
            <td className="num">{so(ngoai)}</td>
            <td className="num">{so(noi + ngoai)}</td>
            {tuChoi && <td colSpan={2} />}
            {sua && <td />}
          </tr>
        </tbody>
      </table>
      {(sua || daSua) && (
        <div className="btn-row mt">
          {sua && (
            <button type="button" className="btn sm" onClick={them}>
              <Plus size={14} /> Thêm dòng
            </button>
          )}
          {daSua && sua && (
            <button type="button" className="btn sm" onClick={onKhoiPhuc}>
              <RotateCcw size={14} /> Lấy lại từ báo cáo ngày
            </button>
          )}
          {daSua && <span className="small bc-dvkt-sua">Đã sửa tay — khác số tổng hợp từ báo cáo ngày</span>}
        </div>
      )}
    </div>
  )
}
