// src/modules/bao-cao/XuatExcelBaoCaoNgay.jsx
// Popup "Xuất Excel" của báo cáo ngày: chọn đơn vị (tất cả / một khoa), kỳ
// (tuần / tháng / quý / năm / khoảng ngày) và tích chọn nội dung cần xuất. Tháng,
// quý, năm tính theo kỳ báo cáo: kỳ tháng M = 26/(M−1) → 25/M.
// Kỳ và khoa ở đây độc lập với bộ lọc đang xem trên trang (chỉ lấy làm mặc
// định), nên popup tự tải lại dữ liệu đúng kỳ đã chọn rồi mới ghi file.
import { useState } from 'react'
import { Download } from 'lucide-react'
import { rpc } from '../../lib/api'
import { Field } from '../../components/ui'
import ChonTimKiem from '../../components/ChonTimKiem'
import NhapNgay from '../../components/NhapNgay'
import Modal from '../../components/Modal'
import { useToast } from '../../components/ToastContext'
import { isoNgay, ngay, kyChuaHomNay, khoangKyBaoCao, DANH_SACH_THANG, DANH_SACH_NAM } from '../../lib/format'
import { tenDonVi } from '../../lib/constants'

const KIEU_KY = [
  ['tuan', 'Tuần'],
  ['thang', 'Tháng'],
  ['quy', 'Quý'],
  ['nam', 'Năm'],
  ['khoang', 'Từ ngày – đến ngày'],
]

/** Khoảng ngày { tu, den, hau } của kỳ đã chọn; hau dùng cho tên file. */
function khoangCuaKy(k) {
  if (k.kieu === 'tuan') {
    // Tuần Thứ 2 → Chủ nhật chứa ngày đã chọn
    const d = new Date(`${k.ngayTuan}T00:00:00`)
    const dau = new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7))
    const cuoi = new Date(dau.getFullYear(), dau.getMonth(), dau.getDate() + 6)
    const tu = isoNgay(dau), den = isoNgay(cuoi)
    return { tu, den, hau: `tuan-${tu}-den-${den}` }
  }
  if (k.kieu === 'thang') {
    return { ...khoangKyBaoCao(k), hau: `thang-${k.thang}-${k.nam}` }
  }
  if (k.kieu === 'quy') {
    const thangDau = (k.quy - 1) * 3 + 1
    return {
      tu: khoangKyBaoCao({ thang: thangDau, nam: k.nam }).tu,
      den: khoangKyBaoCao({ thang: thangDau + 2, nam: k.nam }).den,
      hau: `quy-${k.quy}-${k.nam}`,
    }
  }
  if (k.kieu === 'nam') {
    return {
      tu: khoangKyBaoCao({ thang: 1, nam: k.nam }).tu,
      den: khoangKyBaoCao({ thang: 12, nam: k.nam }).den,
      hau: `nam-${k.nam}`,
    }
  }
  return { tu: k.tu, den: k.den, hau: `${k.tu}-den-${k.den}` }
}

/**
 * khoi:        'lam_sang' | 'cls' — khối đang xem
 * dsKhoa:      danh mục khoa thuộc khối; khoaCoDinh: ĐD trưởng (khoá khoa mình)
 * macDinh:     { khoa, ky } — lấy từ bộ lọc trang
 * cot:         [{ nhan }] — cột có thể xuất; sheet: [{ key, nhan }] — sheet phụ
 * onXuat(rows, { cot, sheet }, hau) — ghi file với dữ liệu đã tải
 */
export default function XuatExcelBaoCaoNgay({
  userId, khoi, dsKhoa, khoaCoDinh, macDinh, cot, sheet = [], onXuat, onClose,
}) {
  const toast = useToast()
  const [khoa, setKhoa] = useState(khoaCoDinh ? '' : macDinh.khoa || '')
  const [ky, setKy] = useState(() => {
    const k = kyChuaHomNay()
    return {
      kieu: 'thang',
      ...k,
      quy: Math.floor((k.thang - 1) / 3) + 1,
      ngayTuan: isoNgay(),
      tu: isoNgay(),
      den: isoNgay(),
      ...macDinh.ky,
    }
  })
  const [cotChon, setCotChon] = useState(() => cot.map((c) => c.nhan))
  const [sheetChon, setSheetChon] = useState(() => sheet.map((s) => s.key))
  const [dangXuat, setDangXuat] = useState(false)

  const kh = khoangCuaKy(ky)
  const kyHopLe = Boolean(kh.tu && kh.den && kh.tu <= kh.den)
  const coNoiDung = cotChon.length > 0 || sheetChon.length > 0
  const datKy = (v) => setKy({ ...ky, ...v })
  const doi = (ds, set, v) => set(ds.includes(v) ? ds.filter((x) => x !== v) : [...ds, v])
  const chonHet = cotChon.length === cot.length && sheetChon.length === sheet.length

  const xuat = async () => {
    setDangXuat(true)
    try {
      const rows = await rpc('ds_bao_cao_ngay_ky', {
        p_actor_id: userId, p_khoi: khoi, p_tu: kh.tu, p_den: kh.den,
      })
      const loc = khoa ? rows.filter((r) => String(r.don_vi_id) === String(khoa)) : rows
      if (!loc.length) {
        toast.loi('Không có phiếu báo cáo nào trong phạm vi đã chọn')
        return
      }
      const kd = dsKhoa.find((d) => String(d.id) === String(khoa))
      // Giữ đúng thứ tự cột như danh mục, không theo thứ tự tích chọn
      const chon = { cot: cot.map((c) => c.nhan).filter((n) => cotChon.includes(n)), sheet: sheetChon }
      await onXuat(loc, chon, kh.hau + (kd ? `-${kd.ma || kd.id}` : ''))
      toast.ok(`Đã xuất ${loc.length} phiếu báo cáo`)
      onClose()
    } catch (e) {
      toast.loi(e)
    } finally {
      setDangXuat(false)
    }
  }

  return (
    <Modal
      open
      wide
      title="Xuất Excel báo cáo ngày"
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose}>
            Huỷ
          </button>
          <button className="btn primary" disabled={!kyHopLe || !coNoiDung || dangXuat} onClick={xuat}>
            <Download size={16} /> {dangXuat ? 'Đang xuất…' : 'Xuất Excel'}
          </button>
        </>
      }
    >
      <div className="form-grid">
        <span className="form-sep">Đơn vị</span>
        <Field label="Đơn vị" full hint={khoaCoDinh ? 'Chỉ xuất được khoa của bạn' : undefined}>
          {khoaCoDinh ? (
            <input className="input" value={khoaCoDinh} disabled />
          ) : (
            <ChonTimKiem
              value={khoa}
              onChange={setKhoa}
              placeholder="Tất cả khoa"
              options={[
                { value: '', label: 'Tất cả khoa' },
                ...dsKhoa.map((d) => ({ value: d.id, label: tenDonVi(d) })),
              ]}
            />
          )}
        </Field>

        <span className="form-sep mt">Thời gian</span>
        <Field label="Theo" full>
          <div className="btn-row">
            {KIEU_KY.map(([id, nhan]) => (
              <button
                key={id}
                type="button"
                className={`btn sm${ky.kieu === id ? ' primary' : ''}`}
                onClick={() => datKy({ kieu: id })}
              >
                {nhan}
              </button>
            ))}
          </div>
        </Field>
        {ky.kieu === 'tuan' && (
          <Field label="Chọn một ngày trong tuần" full hint={`Tuần từ ${ngay(kh.tu)} đến ${ngay(kh.den)} (Thứ 2 – Chủ nhật)`}>
            <NhapNgay value={ky.ngayTuan} onChange={(v) => v && datKy({ ngayTuan: v })} />
          </Field>
        )}
        {ky.kieu === 'thang' && (
          <Field label="Tháng">
            <ChonTimKiem
              value={ky.thang}
              onChange={(v) => datKy({ thang: Number(v) })}
              options={DANH_SACH_THANG.map((t) => ({ value: t.v, label: t.t }))}
            />
          </Field>
        )}
        {ky.kieu === 'quy' && (
          <Field label="Quý">
            <ChonTimKiem
              value={ky.quy}
              onChange={(v) => datKy({ quy: Number(v) })}
              options={[1, 2, 3, 4].map((q) => ({ value: q, label: `Quý ${q}` }))}
            />
          </Field>
        )}
        {['thang', 'quy', 'nam'].includes(ky.kieu) && (
          <Field label="Năm">
            <ChonTimKiem
              value={ky.nam}
              onChange={(v) => datKy({ nam: Number(v) })}
              options={DANH_SACH_NAM.map((y) => ({ value: y, label: String(y) }))}
            />
          </Field>
        )}
        {ky.kieu === 'khoang' && (
          <>
            <Field label="Từ ngày">
              <NhapNgay value={ky.tu} onChange={(v) => datKy({ tu: v })} />
            </Field>
            <Field label="Đến ngày" hint={kyHopLe ? undefined : 'Đến ngày phải sau Từ ngày'}>
              <NhapNgay value={ky.den} onChange={(v) => datKy({ den: v })} />
            </Field>
          </>
        )}

        {['thang', 'quy', 'nam'].includes(ky.kieu) && (
          <p className="small muted" style={{ gridColumn: '1 / -1', margin: 0 }}>
            Kỳ báo cáo từ {ngay(kh.tu)} đến {ngay(kh.den)}
          </p>
        )}

        <span className="form-sep mt">
          Nội dung xuất ({cotChon.length + sheetChon.length}/{cot.length + sheet.length})
        </span>
        <div className="xuat-chon-het">
          <button
            type="button"
            className="btn sm"
            onClick={() => {
              setCotChon(chonHet ? [] : cot.map((c) => c.nhan))
              setSheetChon(chonHet ? [] : sheet.map((s) => s.key))
            }}
          >
            {chonHet ? 'Bỏ chọn tất cả' : 'Chọn tất cả'}
          </button>
        </div>
        <div className="xuat-cot">
          {cot.map((c) => (
            <label key={c.nhan}>
              <input
                type="checkbox"
                checked={cotChon.includes(c.nhan)}
                onChange={() => doi(cotChon, setCotChon, c.nhan)}
              />
              {c.nhan}
            </label>
          ))}
          {sheet.map((s) => (
            <label key={s.key}>
              <input
                type="checkbox"
                checked={sheetChon.includes(s.key)}
                onChange={() => doi(sheetChon, setSheetChon, s.key)}
              />
              {s.nhan}
            </label>
          ))}
        </div>
      </div>
    </Modal>
  )
}
