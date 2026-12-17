// src/modules/bao-cao/BaoCaoNgayCls.jsx
// Biểu mẫu báo cáo ngày khối cận lâm sàng (theo mẫu "Báo cáo ngày khối CLS"):
//   1. Thông tin chung — khoa, người báo cáo, tổng số KTV (tự lấy)
//   2. Nhân lực trong ngày — nghỉ trực / nghỉ phép / công tác → tổng vắng, số làm việc
//   3. Thực hiện DVKT — bảng thêm dòng: DVKT, nội trú, ngoại trú, cộng, ghi chú
//   4. Từ chối DVKT — bảng thêm dòng: DVKT, nội trú, ngoại trú, cộng, khoa chỉ định, lý do
//   5. Kiến nghị, đề xuất (lưu ở cột y_kien)
// Tên DVKT gợi ý từ danh mục DVKT; gõ tên mới thì khi lưu server tự thêm vào danh mục.
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Check, PencilLine, X, Plus, Trash2, AlertTriangle } from 'lucide-react'
import { rpc } from '../../lib/api'
import { useAuth } from '../../auth/AuthContext'
import { Field } from '../../components/ui'
import ChonTimKiem from '../../components/ChonTimKiem'
import Modal from '../../components/Modal'
import KhungBieuMau from './KhungBieuMau'
import ONgayBaoCao, { loiNgayBaoCao } from './ONgayBaoCao'
import { ngay, so } from '../../lib/format'
import { useDonVi } from '../../lib/hooks'
import { tenDonVi } from '../../lib/constants'
import { Dong, tongVang, soCoMat } from './BaoCaoNgay'

const n0 = (v) => Number(v) || 0

/** Tổng nội trú / ngoại trú / cộng của một bảng DVKT. */
export const tongDvkt = (ds = []) => {
  const noi = ds.reduce((t, d) => t + n0(d.noi_tru), 0)
  const ngoai = ds.reduce((t, d) => t + n0(d.ngoai_tru), 0)
  return { noi, ngoai, cong: noi + ngoai }
}

const DONG_RONG = {
  thuc_hien: { ten_dvkt: '', noi_tru: 0, ngoai_tru: 0, ghi_chu: '' },
  tu_choi: { ten_dvkt: '', noi_tru: 0, ngoai_tru: 0, khoa_chi_dinh: '', ly_do: '' },
}

/** Cột danh sách phiếu khối CLS (chèn sau Ngày / Khoa / Người báo cáo). */
export const COT_CLS = [
  { key: 'tong_dd', nhan: 'Tổng KTV', num: true, width: '7%', render: (r) => so(r.tong_dd) },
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
  { key: 'truc_tiep_cham_soc', nhan: 'Làm việc', num: true, width: '7%', render: (r) => so(r.truc_tiep_cham_soc) },
  {
    key: '_thuc_hien',
    nhan: 'DVKT thực hiện',
    num: true,
    width: '9%',
    sortable: false,
    render: (r) => {
      const t = tongDvkt(r.dvkt_thuc_hien)
      return <span title={`Nội trú ${t.noi} · Ngoại trú ${t.ngoai}`}>{so(t.cong)}</span>
    },
  },
  {
    key: '_tu_choi',
    nhan: 'Từ chối',
    num: true,
    width: '7%',
    sortable: false,
    render: (r) => {
      const t = tongDvkt(r.dvkt_tu_choi)
      return t.cong ? <b style={{ color: 'var(--danger)' }}>{so(t.cong)}</b> : so(0)
    },
  },
  { key: 'y_kien', nhan: 'Kiến nghị, đề xuất', anDesktop: true },
]

/* ─────────────── Bảng DVKT (nhập / xem) ─────────────── */

function BangDvkt({ loai, ds, onDoi, goiY, dsKhoa = [] }) {
  const sua = Boolean(onDoi)
  const tuChoi = loai === 'tu_choi'
  const t = tongDvkt(ds)
  const dat = (i, k) => (e) => onDoi(ds.map((d, j) => (j === i ? { ...d, [k]: e.target.value } : d)))
  const oSo = (d, i, k) =>
    sua ? (
      <input type="number" min="0" className="input" value={d[k] ?? 0} onChange={dat(i, k)} />
    ) : (
      so(d[k])
    )
  // Khoa/Phòng chỉ định: chọn trong danh mục đơn vị, hiện "Mã - Tên" (B11 - Hồi sức
  // ngoại), gõ từ khoá để lọc. Giá trị cũ không còn trong danh mục vẫn giữ nguyên.
  const oKhoa = (d, i) => {
    if (!sua) return d.khoa_chi_dinh || ''
    const opts = dsKhoa.map((t) => ({ value: t, label: t }))
    if (d.khoa_chi_dinh && !dsKhoa.includes(d.khoa_chi_dinh)) {
      opts.unshift({ value: d.khoa_chi_dinh, label: d.khoa_chi_dinh })
    }
    return (
      <ChonTimKiem
        value={d.khoa_chi_dinh || ''}
        onChange={(v) => dat(i, 'khoa_chi_dinh')({ target: { value: v || '' } })}
        options={opts}
        placeholder="Gõ mã / tên khoa…"
      />
    )
  }
  const oChu = (d, i, k, list) =>
    sua ? <input className="input" list={list} value={d[k] || ''} onChange={dat(i, k)} /> : d[k] || ''

  return (
    <div className="table-wrap bcn-dvkt">
      <table className="tbl">
        <thead>
          <tr>
            <th style={{ width: 36 }}>TT</th>
            <th>Dịch vụ kỹ thuật</th>
            <th className="num" style={{ width: 90 }}>Nội trú</th>
            <th className="num" style={{ width: 90 }}>Ngoại trú</th>
            <th className="num" style={{ width: 70 }}>Cộng</th>
            {tuChoi ? (
              <>
                <th>Khoa/Phòng chỉ định</th>
                <th>Lý do từ chối</th>
              </>
            ) : (
              <th>Ghi chú</th>
            )}
            {sua && <th style={{ width: 40 }} />}
          </tr>
        </thead>
        <tbody>
          {ds.map((d, i) => (
            <tr key={i}>
              <td className="center">{i + 1}</td>
              <td>{oChu(d, i, 'ten_dvkt', goiY)}</td>
              <td className="num">{oSo(d, i, 'noi_tru')}</td>
              <td className="num">{oSo(d, i, 'ngoai_tru')}</td>
              <td className="num"><b>{so(n0(d.noi_tru) + n0(d.ngoai_tru))}</b></td>
              {tuChoi ? (
                <>
                  <td style={{ minWidth: 190 }}>{oKhoa(d, i)}</td>
                  <td>{oChu(d, i, 'ly_do')}</td>
                </>
              ) : (
                <td>{oChu(d, i, 'ghi_chu')}</td>
              )}
              {sua && (
                <td>
                  <button
                    type="button"
                    className="btn sm"
                    title="Xoá dòng"
                    onClick={() => onDoi(ds.filter((_, j) => j !== i))}
                  >
                    <Trash2 size={14} style={{ color: 'var(--danger)' }} />
                  </button>
                </td>
              )}
            </tr>
          ))}
          {!ds.length && (
            <tr>
              <td colSpan={tuChoi ? 8 : 7} className="muted small center">
                {sua ? 'Chưa có dòng nào — bấm "Thêm dòng"' : 'Không có'}
              </td>
            </tr>
          )}
          <tr className="row-nhom">
            <td />
            <td>Tổng</td>
            <td className="num">{so(t.noi)}</td>
            <td className="num">{so(t.ngoai)}</td>
            <td className="num">{so(t.cong)}</td>
            <td colSpan={(tuChoi ? 2 : 1) + (sua ? 1 : 0)} />
          </tr>
        </tbody>
      </table>
      {sua && (
        <button
          type="button"
          className="btn sm mt"
          onClick={() => onDoi([...ds, { ...DONG_RONG[loai] }])}
        >
          <Plus size={15} /> Thêm dòng
        </button>
      )}
    </div>
  )
}

/* ─────────────── Biểu mẫu nhập ─────────────── */

export function FormBaoCaoCls({ form, nguoiBaoCao, ngayDaCo, ngayGoc, dangLuu, onLuu, onClose }) {
  const { user } = useAuth()
  const [f, setF] = useState(() => ({
    ...form,
    // Phiếu mới: sẵn một dòng trống ở bảng thực hiện cho đỡ một cú bấm.
    dvkt_thuc_hien: form.dvkt_thuc_hien?.length ? form.dvkt_thuc_hien : [{ ...DONG_RONG.thuc_hien }],
    dvkt_tu_choi: form.dvkt_tu_choi ?? [],
  }))
  const dat = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const oSo = (k, nhan) => (
    <Field label={nhan}>
      <input type="number" min="0" className="input" value={f[k] ?? 0} onChange={dat(k)} />
    </Field>
  )

  const { data: dmDvkt = [] } = useQuery({
    queryKey: ['dvkt'],
    queryFn: () => rpc('ds_dvkt', { p_actor_id: user.id }),
    staleTime: 5 * 60_000,
  })
  const { data: donVi = [] } = useDonVi()
  const dsKhoa = donVi.map(tenDonVi)

  const vang = tongVang(f)
  const lamViec = soCoMat(f)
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
          <button className="btn primary" disabled={dangLuu || Boolean(loiNgay)} onClick={() => onLuu(f)}>
            <Check size={16} /> {dangLuu ? 'Đang lưu…' : 'Lưu báo cáo'}
          </button>
        </>
      }
    >
      <datalist id="dm-dvkt">
        {dmDvkt.map((d) => (
          <option key={d.id} value={d.ten} />
        ))}
      </datalist>

      <div className="form-grid">
        <span className="form-sep">1. Thông tin chung</span>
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
        <Field label="Tổng số KTV" hint="Tự đếm hồ sơ nhân sự đang làm việc của khoa">
          <input className="input" value={so(f.tong_dd)} disabled />
        </Field>

        <span className="form-sep">2. Nhân lực trong ngày</span>
        {oSo('nghi_truc', 'Số nghỉ trực')}
        {oSo('nghi_phep', 'Số nghỉ phép / tranh thủ / thai sản')}
        {oSo('cong_tac', 'Số đi công tác')}
        <Field label="Tổng số vắng" hint="Nghỉ trực + nghỉ phép + công tác">
          <input className="input" value={so(vang)} disabled />
        </Field>
        <Field label="Số làm việc" hint="Tổng số KTV − tổng số vắng">
          <input className={`input${lamViec < 0 ? ' loi' : ''}`} value={so(lamViec)} disabled />
        </Field>
      </div>

      <span className="form-sep mt">3. Thực hiện DVKT</span>
      <p className="small muted">
        Tên dịch vụ gợi ý từ danh mục DVKT; gõ tên mới nếu chưa có — khi lưu sẽ tự thêm vào danh mục.
      </p>
      <BangDvkt
        loai="thuc_hien"
        ds={f.dvkt_thuc_hien}
        onDoi={(ds) => setF({ ...f, dvkt_thuc_hien: ds })}
        goiY="dm-dvkt"
      />

      <span className="form-sep mt">4. Từ chối DVKT</span>
      <BangDvkt
        loai="tu_choi"
        ds={f.dvkt_tu_choi}
        onDoi={(ds) => setF({ ...f, dvkt_tu_choi: ds })}
        goiY="dm-dvkt"
        dsKhoa={dsKhoa}
      />

      <span className="form-sep mt">5. Kiến nghị, đề xuất</span>
      <textarea className="textarea" value={f.y_kien || ''} onChange={dat('y_kien')} />

      {lamViec < 0 && (
        <div className="alert warn mt">
          <AlertTriangle size={17} />
          <span>
            Số vắng ({so(vang)}) đang lớn hơn tổng số KTV của khoa ({so(f.tong_dd)}) — kiểm tra lại
            hoặc cập nhật danh sách nhân sự.
          </span>
        </div>
      )}
    </KhungBieuMau>
  )
}

/* ─────────────── Xem chi tiết ─────────────── */

export function ChiTietBaoCaoCls({ bc, onSua, onClose }) {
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
        <span className="bcn-muc">1. Thông tin chung</span>
        <Dong nhan="Ngày">{ngay(bc.ngay)}</Dong>
        <Dong nhan="Khoa">
          {bc.ten} {bc.ma ? `(${bc.ma})` : ''}
        </Dong>
        <Dong nhan="Người báo cáo">{bc.nguoi_bao_cao || '—'}</Dong>
        <Dong nhan="Tổng số KTV">{so(bc.tong_dd)}</Dong>

        <span className="bcn-muc">2. Nhân lực trong ngày</span>
        <Dong nhan="Số nghỉ trực">{so(bc.nghi_truc)}</Dong>
        <Dong nhan="Số nghỉ phép / tranh thủ / thai sản">{so(bc.nghi_phep)}</Dong>
        <Dong nhan="Số đi công tác">{so(bc.cong_tac)}</Dong>
        <Dong nhan="Tổng số vắng"><b>{so(tongVang(bc))}</b></Dong>
        <Dong nhan="Số làm việc"><b>{so(bc.truc_tiep_cham_soc)}</b></Dong>

        <span className="bcn-muc">3. Thực hiện DVKT</span>
      </div>
      <BangDvkt loai="thuc_hien" ds={bc.dvkt_thuc_hien ?? []} />

      <div className="bcn-ct mt">
        <span className="bcn-muc">4. Từ chối DVKT</span>
      </div>
      <BangDvkt loai="tu_choi" ds={bc.dvkt_tu_choi ?? []} />

      <div className="bcn-ct mt">
        <span className="bcn-muc">5. Kiến nghị, đề xuất</span>
        <span className="bcn-yk">{bc.y_kien || <span className="muted">Không có</span>}</span>
      </div>
    </Modal>
  )
}

/* ─────────────── Xuất Excel ─────────────── */

/** Cột sheet "Tổng hợp" — popup xuất Excel cho tích chọn từng cột. */
export const COT_EXCEL_CLS = [
  { nhan: 'Ngày', gt: (r) => ngay(r.ngay) },
  { nhan: 'Khoa', gt: (r) => r.ten },
  { nhan: 'Người báo cáo', gt: (r) => r.nguoi_bao_cao || '' },
  { nhan: 'Tổng số KTV', gt: (r) => n0(r.tong_dd) },
  { nhan: 'Nghỉ trực', gt: (r) => n0(r.nghi_truc) },
  { nhan: 'Nghỉ phép/tranh thủ/thai sản', gt: (r) => n0(r.nghi_phep) },
  { nhan: 'Công tác', gt: (r) => n0(r.cong_tac) },
  { nhan: 'Tổng số vắng', gt: (r) => tongVang(r) },
  { nhan: 'Số làm việc', gt: (r) => n0(r.truc_tiep_cham_soc) },
  { nhan: 'DVKT thực hiện - Nội trú', gt: (r) => tongDvkt(r.dvkt_thuc_hien).noi },
  { nhan: 'DVKT thực hiện - Ngoại trú', gt: (r) => tongDvkt(r.dvkt_thuc_hien).ngoai },
  { nhan: 'DVKT thực hiện - Cộng', gt: (r) => tongDvkt(r.dvkt_thuc_hien).cong },
  { nhan: 'Từ chối - Nội trú', gt: (r) => tongDvkt(r.dvkt_tu_choi).noi },
  { nhan: 'Từ chối - Ngoại trú', gt: (r) => tongDvkt(r.dvkt_tu_choi).ngoai },
  { nhan: 'Từ chối - Cộng', gt: (r) => tongDvkt(r.dvkt_tu_choi).cong },
  { nhan: 'Kiến nghị, đề xuất', gt: (r) => r.y_kien || '' },
]

/** Hai sheet chi tiết DVKT, xuất kèm khi được tích chọn. */
export const SHEET_CLS = [
  { key: 'thuc_hien', nhan: 'Sheet chi tiết DVKT thực hiện' },
  { key: 'tu_choi', nhan: 'Sheet chi tiết DVKT từ chối' },
]

/**
 * chon = { cot: [nhãn cột tổng hợp], sheet: [key sheet chi tiết] };
 * bỏ trống → xuất đủ mọi cột và cả hai sheet chi tiết.
 */
export async function xuatExcelCls(rows, tenTep, chon = null) {
  const XLSX = await import('xlsx')
  const wb = XLSX.utils.book_new()
  const cot = chon ? COT_EXCEL_CLS.filter((c) => chon.cot.includes(c.nhan)) : COT_EXCEL_CLS
  const coSheet = (k) => !chon || chon.sheet.includes(k)

  if (cot.length) {
    const tongHop = rows.map((r) => Object.fromEntries(cot.map((c) => [c.nhan, c.gt(r)])))
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(tongHop), 'Tong hop')
  }

  if (coSheet('thuc_hien')) {
    const thucHien = rows.flatMap((r) =>
      (r.dvkt_thuc_hien ?? []).map((d) => ({
        Ngày: ngay(r.ngay),
        Khoa: r.ten,
        'Dịch vụ kỹ thuật': d.ten_dvkt,
        'Nội trú': n0(d.noi_tru),
        'Ngoại trú': n0(d.ngoai_tru),
        Cộng: n0(d.noi_tru) + n0(d.ngoai_tru),
        'Ghi chú': d.ghi_chu || '',
      })),
    )
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(thucHien), 'Thuc hien DVKT')
  }

  if (coSheet('tu_choi')) {
    const tuChoi = rows.flatMap((r) =>
      (r.dvkt_tu_choi ?? []).map((d) => ({
        Ngày: ngay(r.ngay),
        Khoa: r.ten,
        'Dịch vụ kỹ thuật': d.ten_dvkt,
        'Nội trú': n0(d.noi_tru),
        'Ngoại trú': n0(d.ngoai_tru),
        Cộng: n0(d.noi_tru) + n0(d.ngoai_tru),
        'Khoa/Phòng chỉ định': d.khoa_chi_dinh || '',
        'Lý do từ chối': d.ly_do || '',
      })),
    )
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(tuChoi), 'Tu choi DVKT')
  }

  XLSX.writeFile(wb, tenTep)
}
