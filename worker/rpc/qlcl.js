// worker/rpc/qlcl.js — lấy dữ liệu giám sát từ QLCL-v3 (Supabase) về D1.
//
// Nút "Lấy dữ liệu" bên Cấu hình gọi các hàm ở đây. Nguyên tắc:
//   • Chỉ admin / Phòng ĐD được chạy (ghi đè dữ liệu toàn viện).
//   • Idempotent: mỗi phiếu QLCL giữ lại id gốc ở (nguon, nguon_id); bấm lại
//     chỉ thêm phiếu mới, không nhân bản.
//   • Suy CẤP giám sát từ người giám sát: nếu người giám sát cùng khoa với khoa
//     được giám sát -> khoa tự giám sát ('don_vi'); còn lại (Ban QLCL / Phòng đi
//     giám sát khoa khác) -> 'phong'.
import { tatCa, dongDau, loat, caiDatSo } from '../lib/db.js'
import { doiVaiTro } from '../lib/auth.js'
import { docBangQlcl } from '../lib/qlcl.js'
import { chuoi, lamTron } from '../lib/tien-ich.js'

// ── Bản đồ đối tượng (chữ bên QLCL -> mã bên điều dưỡng) ──
const DOI_TUONG = new Map([
  ['điều dưỡng', 'DD'],
  ['bác sỹ', 'BS'],
  ['bác sĩ', 'BS'],
  ['kỹ thuật viên', 'KTV'],
  ['nhân viên vệ sinh', 'NVVS'],
  ['học viên', 'HV'],
])

/** Chuẩn hoá chuỗi để so khớp: thường hoá, gộp khoảng trắng. */
const chuan = (v) => chuoi(v)?.toLowerCase().replace(/\s+/g, ' ').trim() ?? null

/** "B11 - Hồi sức ngoại" -> { ma:"B11", ten:"hồi sức ngoại" }. */
function tachKhoa(khoa) {
  const s = chuoi(khoa)
  if (!s) return { ma: null, ten: null }
  const m = s.match(/^\s*([^\s-]+)\s*-\s*(.+)$/)
  if (m) return { ma: m[1].trim().toUpperCase(), ten: chuan(m[2]) }
  return { ma: s.trim().toUpperCase(), ten: chuan(s) }
}

/** 5 thời điểm QLCL -> chi tiết: không cơ hội = không áp dụng. */
function chiTietTuMoments(moments) {
  const ds = Array.isArray(moments) ? moments : []
  return ds
    .map((m) => {
      const td = Number(m?.id)
      if (!Number.isInteger(td) || td < 1 || td > 5) return null
      const ketQua = !m.co_hoi ? 'khong_ap_dung' : m.compliance ? 'dat' : 'khong_dat'
      return { thoi_diem: td, ket_qua: ketQua, ghi_chu: chuoi(m.note) }
    })
    .filter(Boolean)
}

/**
 * Nhập giám sát tuân thủ vệ sinh tay (gs_vst) từ QLCL-v3.
 * Trả về tóm tắt: đã thêm / bỏ qua (đã nhập) / lỗi (không map được khoa).
 */
export async function import_vst_qlcl(_p, { env, actor }) {
  doiVaiTro(actor, ['admin', 'phong_dd'])
  const NGUON = 'qlcl_vst'
  const nguong = await caiDatSo(env, 'nguong_dat_giam_sat', 90)

  // ── Bản đồ tra cứu từ D1 ──
  // Khớp khoa QLCL sang đơn vị điều dưỡng: ưu tiên theo MÃ, fallback theo TÊN.
  const donVi = await tatCa(env, 'select id, ma, ten from don_vi')
  const maToDv = new Map(donVi.map((d) => [chuoi(d.ma)?.toUpperCase(), d]))
  const tenToDv = new Map(donVi.map((d) => [chuan(d.ten), d]))
  const timDonVi = (khoa) => {
    const { ma, ten } = tachKhoa(khoa)
    return (ma && maToDv.get(ma)) || (ten && tenToDv.get(ten)) || null
  }

  const daNhap = new Set(
    (await tatCa(env, 'select nguon_id from vst_phieu where nguon = ?', NGUON)).map((r) => r.nguon_id),
  )

  // ── Dữ liệu QLCL ──
  const [rows, nhanSu] = await Promise.all([
    docBangQlcl(env, 'gs_vst', 'select=*&order=ngay_giam_sat.asc'),
    docBangQlcl(env, 'nhan_su_qlcl', 'select=ho_ten,don_vi'),
  ])
  // Tên người (chuẩn hoá) -> mã khoa của họ, để suy cấp giám sát.
  const nguoiToMa = new Map()
  for (const n of nhanSu) {
    const ten = chuan(n.ho_ten)
    if (ten && !nguoiToMa.has(ten)) nguoiToMa.set(ten, chuoi(n.don_vi)?.toUpperCase() ?? null)
  }

  let soThem = 0
  let soBoQua = 0
  const loi = []

  // Gom theo lô 50 phiếu, gán id tường minh để chèn cả phiếu + chi tiết nguyên tử.
  let base = Number(await dongDau(env, 'select coalesce(max(id), 0) as m from vst_phieu').then((r) => r.m))
  const CHUNK = 50
  const canXu = []

  for (const r of rows) {
    const nguonId = chuoi(r.id)
    if (!nguonId) continue
    if (daNhap.has(nguonId)) { soBoQua += 1; continue }

    const dv = timDonVi(r.khoa_duoc_giam_sat)
    if (!dv) {
      loi.push({ nguon_id: nguonId, khoa: chuoi(r.khoa_duoc_giam_sat), ly_do: 'Không khớp khoa' })
      continue
    }
    const maKhoa = chuoi(dv.ma)?.toUpperCase()

    const maGs = nguoiToMa.get(chuan(r.nguoi_giam_sat)) || null
    const cap = maGs && maGs === maKhoa ? 'don_vi' : 'phong'
    const doiTuong = DOI_TUONG.get(chuan(r.doi_tuong)) || 'KHAC'

    const cham = chiTietTuMoments(r.checklist_data?.moments)
    const soCoHoi = cham.filter((c) => c.ket_qua === 'dat' || c.ket_qua === 'khong_dat').length
    const soDat = cham.filter((c) => c.ket_qua === 'dat').length
    const tiLe = soCoHoi ? lamTron((soDat / soCoHoi) * 100, 2) : null
    const ketQua = tiLe === null ? null : tiLe >= nguong ? 'dat' : 'khong_dat'

    const ghiChu = chuoi(r.ghi_chu_chung)

    canXu.push({
      id: (base += 1),
      don_vi_id: dv.id,
      cap,
      doi_tuong: doiTuong,
      nguoi_gs_ten: chuoi(r.nguoi_giam_sat),
      nguoi_duoc_gs: chuoi(r.nguoi_duoc_giam_sat),
      thoi_gian_gs: chuoi(r.ngay_giam_sat),
      so_co_hoi: soCoHoi,
      so_dat: soDat,
      ti_le: tiLe,
      ket_qua: ketQua,
      ghi_chu: ghiChu,
      nguon_id: nguonId,
      cham,
    })
  }

  for (let i = 0; i < canXu.length; i += CHUNK) {
    const lo = canXu.slice(i, i + CHUNK)
    const cauLenh = []
    for (const p of lo) {
      cauLenh.push([
        `insert into vst_phieu
           (id, don_vi_id, cap_giam_sat, nguoi_giam_sat_id, nguoi_giam_sat_ten, doi_tuong,
            nguoi_duoc_gs, thoi_gian_gs, so_co_hoi, so_dat, ti_le, ket_qua, ghi_chu, nguon, nguon_id)
         values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        p.id, p.don_vi_id, p.cap, actor.id, p.nguoi_gs_ten, p.doi_tuong,
        p.nguoi_duoc_gs, p.thoi_gian_gs, p.so_co_hoi, p.so_dat, p.ti_le, p.ket_qua, p.ghi_chu, NGUON, p.nguon_id,
      ])
      for (const c of p.cham) {
        cauLenh.push([
          'insert into vst_chi_tiet (phieu_id, thoi_diem, ket_qua, ghi_chu) values (?, ?, ?, ?)',
          p.id, c.thoi_diem, c.ket_qua, c.ghi_chu,
        ])
      }
    }
    await loat(env, cauLenh)
    soThem += lo.length
  }

  return {
    tong_qlcl: rows.length,
    da_them: soThem,
    bo_qua: soBoQua,
    so_loi: loi.length,
    loi: loi.slice(0, 50),
  }
}
