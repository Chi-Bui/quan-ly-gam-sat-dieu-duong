// src/modules/bao-cao/XuatExcelBaoCaoThang.jsx
// Popup "Xuất Excel" của báo cáo tháng: chọn đơn vị (tất cả / một khoa), kỳ
// (tháng / quý / năm / từ tháng – đến tháng), trạng thái phiếu, rồi tích chọn
// nội dung: thông tin phiếu + từng chỉ số báo cáo (gom theo nhóm). Mỗi dòng
// Excel là một phiếu của một đơn vị trong một tháng. Kỳ và khoa độc lập với
// bộ lọc trên trang (chỉ lấy làm mặc định) nên popup tự tải lại dữ liệu.
import { useState, useMemo } from 'react'
import { Download } from 'lucide-react'
import { rpc } from '../../lib/api'
import { Field } from '../../components/ui'
import ChonTimKiem from '../../components/ChonTimKiem'
import Modal from '../../components/Modal'
import { useToast } from '../../components/ToastContext'
import { ngayGio, kyHienTai, DANH_SACH_THANG, DANH_SACH_NAM } from '../../lib/format'
import { useChiSo } from '../../lib/hooks'
import { TRANG_THAI_BAO_CAO, tenDonVi } from '../../lib/constants'

const KIEU_KY = [
  ['thang', 'Tháng'],
  ['quy', 'Quý'],
  ['nam', 'Năm'],
  ['khoang', 'Từ tháng – đến tháng'],
]

const LOC_TRANG_THAI = [
  { value: '', label: 'Tất cả trạng thái', hop: () => true },
  { value: 'da_bc', label: 'Đã nộp + đã duyệt', hop: (t) => ['da_nop', 'da_duyet'].includes(t) },
  { value: 'da_duyet', label: 'Chỉ đã duyệt', hop: (t) => t === 'da_duyet' },
]

/** Cột thông tin phiếu. */
const COT_PHIEU = [
  { nhan: 'Kỳ', gt: (r) => `${r.thang}/${r.nam}` },
  { nhan: 'Mã', gt: (r) => r.ma || '' },
  { nhan: 'Đơn vị', gt: (r) => r.ten },
  { nhan: 'Trạng thái', gt: (r) => TRANG_THAI_BAO_CAO[r.trang_thai] || r.trang_thai },
  { nhan: 'Ngày nộp', gt: (r) => (r.ngay_nop ? ngayGio(r.ngay_nop) : '') },
  { nhan: 'Người nộp', gt: (r) => r.nguoi_nop || '' },
  { nhan: 'Ghi chú', gt: (r) => r.ghi_chu || '' },
]

/** Kỳ → khoảng chỉ số tháng (nam*12 + thang) để so sánh, kèm hậu tố tên file. */
function khoangCuaKy(k) {
  const so = (nam, thang) => nam * 12 + thang
  if (k.kieu === 'thang') return { tu: so(k.nam, k.thang), den: so(k.nam, k.thang), hau: `thang-${k.thang}-${k.nam}` }
  if (k.kieu === 'quy') {
    const dau = (k.quy - 1) * 3 + 1
    return { tu: so(k.nam, dau), den: so(k.nam, dau + 2), hau: `quy-${k.quy}-${k.nam}` }
  }
  if (k.kieu === 'nam') return { tu: so(k.nam, 1), den: so(k.nam, 12), hau: `nam-${k.nam}` }
  return {
    tu: so(k.tuNam, k.tuThang),
    den: so(k.denNam, k.denThang),
    hau: `${k.tuThang}-${k.tuNam}-den-${k.denThang}-${k.denNam}`,
  }
}

/**
 * dsKhoa:     danh mục đơn vị; khoaCoDinh: ĐD trưởng (khoá đơn vị mình)
 * macDinh:    { khoa, ky } — lấy từ bộ lọc trang
 */
export default function XuatExcelBaoCaoThang({ userId, dsKhoa, khoaCoDinh, macDinh, onClose }) {
  const toast = useToast()
  const { data: chiSo = [] } = useChiSo(true)

  const [khoa, setKhoa] = useState(khoaCoDinh ? '' : macDinh.khoa || '')
  const [trangThai, setTrangThai] = useState('')
  const [ky, setKy] = useState(() => {
    const k = kyHienTai()
    return {
      kieu: 'thang', ...k,
      quy: Math.floor((k.thang - 1) / 3) + 1,
      tuThang: 1, tuNam: k.nam, denThang: k.thang, denNam: k.nam,
      ...macDinh.ky,
    }
  })
  const [cotChon, setCotChon] = useState(() => COT_PHIEU.map((c) => c.nhan))
  // null = chưa đụng tới → mặc định chọn hết chỉ số khi danh mục tải xong
  const [maChon, setMaChon] = useState(null)
  const [dangXuat, setDangXuat] = useState(false)

  const dsMa = chiSo.map((c) => c.ma)
  const maDangChon = maChon ?? dsMa
  const nhom = useMemo(() => {
    const m = new Map()
    for (const c of chiSo) {
      const k = c.nhom || 'Khác'
      if (!m.has(k)) m.set(k, [])
      m.get(k).push(c)
    }
    return [...m.entries()]
  }, [chiSo])

  const kh = khoangCuaKy(ky)
  const kyHopLe = kh.tu <= kh.den
  const tongChon = cotChon.length + maDangChon.length
  const tongCo = COT_PHIEU.length + dsMa.length
  const datKy = (v) => setKy({ ...ky, ...v })
  const doi = (ds, set, v) => set(ds.includes(v) ? ds.filter((x) => x !== v) : [...ds, v])
  const doiNhom = (ma, bat) =>
    setMaChon(bat ? [...new Set([...maDangChon, ...ma])] : maDangChon.filter((x) => !ma.includes(x)))

  const xuat = async () => {
    setDangXuat(true)
    try {
      // Tải mọi phiếu (theo quyền) rồi lọc kỳ / khoa / trạng thái ở client
      const tatCa = await rpc('ds_bao_cao_ky', { p_actor_id: userId, p_nam: null, p_thang: null })
      const hop = LOC_TRANG_THAI.find((t) => t.value === trangThai).hop
      const rows = tatCa
        .filter((r) => {
          const s = r.nam * 12 + r.thang
          return s >= kh.tu && s <= kh.den
        })
        .filter((r) => !khoa || String(r.don_vi_id) === String(khoa))
        .filter((r) => hop(r.trang_thai))
        .sort((a, b) => a.nam - b.nam || a.thang - b.thang || String(a.ten).localeCompare(String(b.ten), 'vi'))
      if (!rows.length) {
        toast.loi('Không có báo cáo tháng nào trong phạm vi đã chọn')
        return
      }

      const csChon = chiSo.filter((c) => maDangChon.includes(c.ma))
      const giaTri = csChon.length
        ? await rpc('gia_tri_bao_cao_thang', { p_actor_id: userId, p_ids: rows.map((r) => r.bao_cao_id) })
        : {}
      const cot = COT_PHIEU.filter((c) => cotChon.includes(c.nhan))
      const nhanCs = (c) => `${c.ma}. ${c.ten}${c.don_vi_tinh ? ` (${c.don_vi_tinh})` : ''}`

      const XLSX = await import('xlsx')
      const ws = XLSX.utils.json_to_sheet(
        rows.map((r) => ({
          ...Object.fromEntries(cot.map((c) => [c.nhan, c.gt(r)])),
          ...Object.fromEntries(csChon.map((c) => [nhanCs(c), giaTri[r.bao_cao_id]?.[c.ma] ?? ''])),
        })),
      )
      const wb = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(wb, ws, 'Bao cao thang')
      const kd = dsKhoa.find((d) => String(d.id) === String(khoa))
      XLSX.writeFile(wb, `bao-cao-thang-${kh.hau}${kd ? `-${kd.ma || kd.id}` : ''}.xlsx`)
      toast.ok(`Đã xuất ${rows.length} báo cáo tháng`)
      onClose()
    } catch (e) {
      toast.loi(e)
    } finally {
      setDangXuat(false)
    }
  }

  const chonThang = (value, onChange) => (
    <ChonTimKiem
      value={value}
      onChange={(v) => onChange(Number(v))}
      options={DANH_SACH_THANG.map((t) => ({ value: t.v, label: t.t }))}
    />
  )
  const chonNam = (value, onChange) => (
    <ChonTimKiem
      value={value}
      onChange={(v) => onChange(Number(v))}
      options={DANH_SACH_NAM.map((y) => ({ value: y, label: String(y) }))}
    />
  )

  return (
    <Modal
      open
      wide
      title="Xuất Excel báo cáo tháng"
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose}>
            Huỷ
          </button>
          <button className="btn primary" disabled={!kyHopLe || !tongChon || dangXuat} onClick={xuat}>
            <Download size={16} /> {dangXuat ? 'Đang xuất…' : 'Xuất Excel'}
          </button>
        </>
      }
    >
      <div className="form-grid">
        <span className="form-sep">Đơn vị</span>
        <Field label="Đơn vị" hint={khoaCoDinh ? 'Chỉ xuất được đơn vị của bạn' : undefined}>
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
        <Field label="Trạng thái phiếu">
          <ChonTimKiem
            value={trangThai}
            onChange={setTrangThai}
            options={LOC_TRANG_THAI.map(({ value, label }) => ({ value, label }))}
          />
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
        {ky.kieu === 'thang' && <Field label="Tháng">{chonThang(ky.thang, (v) => datKy({ thang: v }))}</Field>}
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
          <Field label="Năm">{chonNam(ky.nam, (v) => datKy({ nam: v }))}</Field>
        )}
        {ky.kieu === 'khoang' && (
          <>
            <Field label="Từ tháng">{chonThang(ky.tuThang, (v) => datKy({ tuThang: v }))}</Field>
            <Field label="Năm">{chonNam(ky.tuNam, (v) => datKy({ tuNam: v }))}</Field>
            <Field label="Đến tháng" hint={kyHopLe ? undefined : 'Đến tháng phải sau Từ tháng'}>
              {chonThang(ky.denThang, (v) => datKy({ denThang: v }))}
            </Field>
            <Field label="Năm">{chonNam(ky.denNam, (v) => datKy({ denNam: v }))}</Field>
          </>
        )}

        <span className="form-sep mt">Nội dung xuất ({tongChon}/{tongCo})</span>
        <div className="xuat-chon-het">
          <button
            type="button"
            className="btn sm"
            onClick={() => {
              const het = tongChon === tongCo
              setCotChon(het ? [] : COT_PHIEU.map((c) => c.nhan))
              setMaChon(het ? [] : dsMa)
            }}
          >
            {tongChon === tongCo ? 'Bỏ chọn tất cả' : 'Chọn tất cả'}
          </button>
        </div>

        <NhomChon
          ten="Thông tin phiếu"
          muc={COT_PHIEU.map((c) => ({ key: c.nhan, nhan: c.nhan }))}
          chon={cotChon}
          onDoi={(k) => doi(cotChon, setCotChon, k)}
          onCaNhom={(bat) => setCotChon(bat ? COT_PHIEU.map((c) => c.nhan) : [])}
        />
        {nhom.map(([ten, ds]) => (
          <NhomChon
            key={ten}
            ten={ten}
            muc={ds.map((c) => ({ key: c.ma, nhan: `${c.ma}. ${c.ten}` }))}
            chon={maDangChon}
            onDoi={(k) => doi(maDangChon, setMaChon, k)}
            onCaNhom={(bat) => doiNhom(ds.map((c) => c.ma), bat)}
          />
        ))}
      </div>
    </Modal>
  )
}

/** Một nhóm checkbox có ô "cả nhóm" ở tiêu đề. */
function NhomChon({ ten, muc, chon, onDoi, onCaNhom }) {
  const soChon = muc.filter((m) => chon.includes(m.key)).length
  return (
    <div className="xuat-nhom">
      <label className="xuat-nhom-ten">
        <input
          type="checkbox"
          checked={soChon === muc.length}
          ref={(el) => el && (el.indeterminate = soChon > 0 && soChon < muc.length)}
          onChange={(e) => onCaNhom(e.target.checked)}
        />
        {ten} ({soChon}/{muc.length})
      </label>
      <div className="xuat-cot">
        {muc.map((m) => (
          <label key={m.key}>
            <input type="checkbox" checked={chon.includes(m.key)} onChange={() => onDoi(m.key)} />
            {m.nhan}
          </label>
        ))}
      </div>
    </div>
  )
}
