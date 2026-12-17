// src/modules/bao-cao/BangThuDung.jsx
// Bảng "Biến động người bệnh" của báo cáo ngày khối lâm sàng. Cộng tăng, cộng
// giảm và còn lại luôn tự tính. Có onDoi là biểu mẫu nhập; không có là bảng chỉ
// xem (chi tiết phiếu, tổng hợp báo cáo tháng).
import { so } from '../../lib/format'
import {
  DOI_TUONG_THU_DUNG, COT_TANG, COT_GIAM, congTang, congGiam, conLai,
} from '../../../chung/thu-dung.js'

const COT_NHAP = [...COT_TANG, ...COT_GIAM]

/** Dựng đủ dòng theo danh mục từ dòng đã lưu; soCu(ma, dong) quyết định số cũ. */
export const dungDongThuDung = (daLuu = [], soCu = (ma, d) => d?.so_cu ?? 0) =>
  DOI_TUONG_THU_DUNG.map(({ ma }) => {
    const d = daLuu.find((x) => x.doi_tuong === ma)
    return {
      ...Object.fromEntries(COT_NHAP.map((c) => [c.ma, 0])),
      ...d,
      doi_tuong: ma,
      so_cu: soCu(ma, d),
    }
  })

const cuoi = (r) => r.con_lai ?? conLai(r) // bảng tháng: số cuối kỳ do server trả

function DongSo({ r, ten, onDoi, soCuNhap }) {
  const oNhap = (k) => (
    <input
      type="number"
      min="0"
      className="input"
      aria-label={ten}
      value={r[k] || ''}
      onChange={(e) => onDoi(r.doi_tuong, k, e.target.value)}
    />
  )
  const oSo = (k) => (onDoi ? oNhap(k) : (r[k] ? so(r[k]) : ''))
  const am = cuoi(r) < 0
  return (
    <tr>
      <td className="td-ten">{ten}</td>
      <td className="num td-cu">{soCuNhap ? oNhap('so_cu') : so(r.so_cu)}</td>
      {COT_TANG.map((c) => <td key={c.ma} className="num">{oSo(c.ma)}</td>)}
      <td className="num td-cong"><b>{so(congTang(r))}</b></td>
      {COT_GIAM.map((c) => <td key={c.ma} className="num">{oSo(c.ma)}</td>)}
      <td className="num td-cong"><b>{so(congGiam(r))}</b></td>
      <td className={`num td-cong${am ? ' td-am' : ''}`}><b>{so(cuoi(r))}</b></td>
    </tr>
  )
}

/**
 * rows:     dòng đủ theo danh mục (dungDongThuDung)
 * onDoi(doi_tuong, cot, giá trị) — bỏ trống để hiện bảng chỉ xem
 * soCuNhap: cho nhập tay cột số cũ (phiếu đầu tiên, chưa có "còn lại" để lấy)
 * nhanSoCu / nhanConLai: đổi tên cột (bảng tháng là "Đầu kỳ" / "Cuối kỳ")
 */
export default function BangThuDung({ rows, onDoi, soCuNhap, nhanSoCu = 'Số cũ', nhanConLai = 'Còn lại' }) {
  const theo = (ma) => rows.find((r) => r.doi_tuong === ma)
  const dong = (ds) =>
    ds.map((d) => <DongSo key={d.ma} r={theo(d.ma)} ten={d.ten} onDoi={onDoi} soCuNhap={soCuNhap} />)

  const noiTru = DOI_TUONG_THU_DUNG.filter((d) => d.noiTru)
  const dsNoiTru = noiTru.map((d) => theo(d.ma))
  const tong = (f) => dsNoiTru.reduce((t, r) => t + f(r), 0)

  return (
    <div className="table-wrap bcn-thu-dung">
      <table className="tbl">
        <thead>
          <tr>
            <th rowSpan={2} className="td-ten">Đối tượng</th>
            <th rowSpan={2} className="num">{nhanSoCu}</th>
            <th colSpan={COT_TANG.length + 1} className="th-tang">Người bệnh tăng</th>
            <th colSpan={COT_GIAM.length + 1} className="th-giam">Người bệnh giảm</th>
            <th rowSpan={2} className="num">{nhanConLai}</th>
          </tr>
          <tr>
            {COT_TANG.map((c) => <th key={c.ma} className="num">{c.ten}</th>)}
            <th className="num">Cộng</th>
            {COT_GIAM.map((c) => <th key={c.ma} className="num">{c.ten}</th>)}
            <th className="num">Cộng</th>
          </tr>
        </thead>
        <tbody>
          {dong(noiTru)}
          <tr className="tr-cong">
            <td className="td-ten">Cộng nội trú</td>
            <td className="num">{so(tong((r) => Number(r.so_cu) || 0))}</td>
            {COT_TANG.map((c) => <td key={c.ma} className="num">{so(tong((r) => Number(r[c.ma]) || 0))}</td>)}
            <td className="num">{so(tong(congTang))}</td>
            {COT_GIAM.map((c) => <td key={c.ma} className="num">{so(tong((r) => Number(r[c.ma]) || 0))}</td>)}
            <td className="num">{so(tong(congGiam))}</td>
            <td className="num">{so(tong(cuoi))}</td>
          </tr>
          {dong(DOI_TUONG_THU_DUNG.filter((d) => !d.noiTru))}
        </tbody>
      </table>
    </div>
  )
}
