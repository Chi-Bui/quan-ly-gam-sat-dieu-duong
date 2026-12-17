// src/components/ui.jsx — mảnh UI nhỏ dùng chung toàn app.
import { useId } from 'react'
import { Inbox, AlertCircle } from 'lucide-react'
import ChonTimKiem from './ChonTimKiem'

/** Bảng màu biểu đồ — khớp biến trong tokens.css. */
export const MAU_BIEU_DO = ['var(--c1)', 'var(--c2)', 'var(--c3)', 'var(--c4)', 'var(--c5)']

export function Card({ title, icon: Icon, actions, children, tight, className = '' }) {
  return (
    <section className={`card ${className}`}>
      {(title || actions) && (
        <header className="card-head">
          {Icon && <Icon size={17} style={{ color: 'var(--brand)' }} />}
          {title && <h3>{title}</h3>}
          <span className="spacer" />
          {actions}
        </header>
      )}
      <div className={`card-body${tight ? ' tight' : ''}`}>{children}</div>
    </section>
  )
}

export function Stat({ label, value, sub, icon: Icon, tone = '' }) {
  return (
    <div className={`card stat ${tone}`}>
      {Icon && (
        <span className="stat-ico">
          <Icon size={21} />
        </span>
      )}
      <span className="stat-txt">
        <span className="label">{label}</span>
        <span className="value">{value}</span>
        {sub && <span className="sub">{sub}</span>}
      </span>
    </div>
  )
}

export function Badge({ tone = 'muted', children }) {
  return <span className={`badge ${tone}`}>{children}</span>
}

export function Field({ label, required, hint, children, full }) {
  return (
    <div className={`field${full ? ' full' : ''}`}>
      {label && (
        <label>
          {label} {required && <span className="req">*</span>}
        </label>
      )}
      {children}
      {hint && <span className="hint">{hint}</span>}
    </div>
  )
}

export function Empty({ text = 'Chưa có dữ liệu', children }) {
  return (
    <div className="empty">
      <Inbox size={34} />
      <div>{text}</div>
      {children}
    </div>
  )
}

export function Loading({ text = 'Đang tải…' }) {
  return (
    <div className="loading">
      <span className="spinner" /> {text}
    </div>
  )
}

export function ErrorBox({ error }) {
  if (!error) return null
  return (
    <div className="alert danger mb">
      <AlertCircle size={17} />
      <span>{error.message || String(error)}</span>
    </div>
  )
}

/** Thanh tỉ lệ %, tự đổi màu theo ngưỡng đạt. */
export function TiLeBar({ value, nguong = 90 }) {
  if (value === null || value === undefined) return <span className="muted">—</span>
  const v = Number(value)
  const tone = v >= nguong ? 'ok' : v >= nguong - 15 ? 'warn' : 'danger'
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <div className="bar" style={{ flex: 1 }}>
        <i className={tone} style={{ width: `${Math.min(100, Math.max(0, v))}%` }} />
      </div>
      <span className="small nowrap" style={{ fontVariantNumeric: 'tabular-nums' }}>
        {new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 }).format(v)}%
      </span>
    </div>
  )
}

/** Chọn tháng / năm — dùng ở Dashboard, Báo cáo, Giám sát. */
export function ChonKy({ thang, nam, onChange }) {
  const namNay = new Date().getFullYear()
  return (
    <div className="chon-ky">
      <Field label="Tháng">
        <ChonTimKiem
          value={thang}
          onChange={(v) => onChange({ thang: Number(v), nam })}
          style={{ minWidth: 120 }}
          options={Array.from({ length: 12 }, (_, i) => ({ value: i + 1, label: `Tháng ${i + 1}` }))}
        />
      </Field>
      <Field label="Năm">
        <ChonTimKiem
          value={nam}
          onChange={(v) => onChange({ thang, nam: Number(v) })}
          style={{ minWidth: 110 }}
          options={Array.from({ length: 6 }, (_, i) => namNay + 1 - i).map((y) => ({ value: y, label: String(y) }))}
        />
      </Field>
    </div>
  )
}

/**
 * Chọn KHOẢNG kỳ: từ tháng/năm → đến tháng/năm.
 * value = { tuThang, tuNam, denThang, denNam }. Nếu mốc "đến" lùi trước mốc "từ"
 * thì tự kéo mốc kia theo, để không bao giờ gửi lên server một khoảng rỗng.
 */
export function ChonKhoangKy({ value, onChange }) {
  const namNay = new Date().getFullYear()
  const dsThang = Array.from({ length: 12 }, (_, i) => ({ value: i + 1, label: `Tháng ${i + 1}` }))
  const dsNam = Array.from({ length: 6 }, (_, i) => namNay + 1 - i).map((y) => ({
    value: y,
    label: String(y),
  }))
  const moc = (t, n) => n * 12 + t

  const doi = (p) => {
    const v = { ...value, ...p }
    const dauTu = 'tuThang' in p || 'tuNam' in p
    if (moc(v.denThang, v.denNam) < moc(v.tuThang, v.tuNam)) {
      // Sửa mốc còn lại chứ không chặn thao tác của người dùng.
      if (dauTu) {
        v.denThang = v.tuThang
        v.denNam = v.tuNam
      } else {
        v.tuThang = v.denThang
        v.tuNam = v.denNam
      }
    }
    onChange(v)
  }

  return (
    <div className="chon-ky khoang">
      <Field label="Từ tháng">
        <ChonTimKiem
          value={value.tuThang}
          onChange={(v) => doi({ tuThang: Number(v) })}
          options={dsThang}
        />
      </Field>
      <Field label="Năm">
        <ChonTimKiem value={value.tuNam} onChange={(v) => doi({ tuNam: Number(v) })} options={dsNam} />
      </Field>
      <Field label="Đến tháng">
        <ChonTimKiem
          value={value.denThang}
          onChange={(v) => doi({ denThang: Number(v) })}
          options={dsThang}
        />
      </Field>
      <Field label="Năm">
        <ChonTimKiem value={value.denNam} onChange={(v) => doi({ denNam: Number(v) })} options={dsNam} />
      </Field>
    </div>
  )
}

/* ───────────────────────── Biểu đồ SVG thuần (không thêm thư viện) ───────────────────────── */

/**
 * Biểu đồ đường tỉ lệ %, kèm đường ngưỡng đạt. Vẽ được nhiều đường cùng trục.
 * @param data      [{ nhan: 'Tuần 1', ti_le: 87, vst_ti_le: 92 }] — giá trị null = mốc
 *                  không có số liệu: đường ngắt tại đó, không vẽ chấm.
 * @param nhanDuong chú giải của đường (khi chỉ có một đường `ti_le`)
 * @param duong     [{ khoa: 'ti_le', nhan: '…', mau: 'var(--c1)' }] — nhiều đường
 */
export function BieuDoDuong({
  data = [], nguong = 90, nhanTruc = 'Tỉ lệ %', nhanDuong = 'Tỉ lệ đạt theo tuần', duong,
}) {
  const uid = useId().replace(/:/g, '')
  const cacDuong = duong?.length ? duong : [{ khoa: 'ti_le', nhan: nhanDuong, mau: 'var(--c1)' }]
  const coSo = (v) => v !== null && v !== undefined && v !== '' && Number.isFinite(Number(v))
  if (!data.length || !data.some((d) => cacDuong.some((s) => coSo(d[s.khoa])))) {
    return <Empty text="Chưa có dữ liệu để vẽ biểu đồ" />
  }

  const W = 560, H = 220, L = 36, R = 14, T = 14, B = 30
  const iw = W - L - R, ih = H - T - B
  const LE = 22 // lề trong hai bên để chấm và nhãn mốc đầu / cuối không bị cắt
  const px = (i) => (data.length === 1 ? L + iw / 2 : L + LE + ((iw - 2 * LE) * i) / (data.length - 1))
  const py = (v) => T + ih - (ih * Math.min(100, Math.max(0, Number(v) || 0))) / 100

  // Xu hướng theo tháng có thể dài hàng chục mốc: thưa nhãn trục X cho khỏi đè nhau,
  // đếm lùi từ mốc cuối để mốc mới nhất luôn có nhãn.
  const buoc = Math.max(1, Math.ceil(data.length / 8))
  const hienNhan = (i) => (data.length - 1 - i) % buoc === 0

  /** Các đoạn liền của một đường — mốc null cắt đường thành nhiều đoạn. */
  const doan = (khoa) => {
    const ds = [[]]
    data.forEach((d, i) => {
      if (coSo(d[khoa])) ds[ds.length - 1].push([px(i), py(d[khoa])])
      else if (ds[ds.length - 1].length) ds.push([])
    })
    return ds.filter((x) => x.length)
  }
  const veDuong = (pts) => pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ')
  const motDuong = cacDuong.length === 1

  return (
    <>
      <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={nhanTruc}>
        <defs>
          <linearGradient id={`g${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={cacDuong[0].mau} stopOpacity=".28" />
            <stop offset="100%" stopColor={cacDuong[0].mau} stopOpacity="0" />
          </linearGradient>
        </defs>

        {[0, 25, 50, 75, 100].map((v) => (
          <g key={v}>
            <line className="axis" x1={L} y1={py(v)} x2={W - R} y2={py(v)} />
            <text className="glabel" x={L - 7} y={py(v) + 4} textAnchor="end">{v}</text>
          </g>
        ))}

        <line
          x1={L} y1={py(nguong)} x2={W - R} y2={py(nguong)}
          stroke="var(--text-3)" strokeWidth="1.5" strokeDasharray="5 4" opacity=".8"
        />

        {cacDuong.map((s, k) =>
          doan(s.khoa).map((pts, n) => (
            <g key={`${s.khoa}-${n}`}>
              {k === 0 && pts.length > 1 && (
                <path
                  d={`${veDuong(pts)} L${pts[pts.length - 1][0].toFixed(1)},${T + ih} L${pts[0][0].toFixed(1)},${T + ih} Z`}
                  fill={`url(#g${uid})`}
                />
              )}
              <path d={veDuong(pts)} fill="none" stroke={s.mau} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
            </g>
          )),
        )}

        {data.map((d, i) => (
          <g key={i}>
            <title>
              {[d.nhan, ...cacDuong.map((s) => `${s.nhan}: ${coSo(d[s.khoa]) ? `${d[s.khoa]}%` : 'chưa có phiếu'}`)].join('\n')}
            </title>
            <rect
              x={px(i) - (iw - 2 * LE) / Math.max(1, data.length - 1) / 2} y={T}
              width={(iw - 2 * LE) / Math.max(1, data.length - 1)} height={ih} fill="transparent"
            />
            {cacDuong.map((s) =>
              coSo(d[s.khoa]) ? (
                <circle
                  key={s.khoa}
                  className="dot" cx={px(i)} cy={py(d[s.khoa])} r="4.5"
                  // Một đường: chấm dưới ngưỡng tô màu cảnh báo. Nhiều đường: giữ màu
                  // của đường để còn phân biệt.
                  fill={motDuong && Number(d[s.khoa]) < nguong ? 'var(--warn)' : s.mau}
                />
              ) : null,
            )}
            {hienNhan(i) && (
              <text className="glabel" x={px(i)} y={H - 9} textAnchor="middle">{d.nhan}</text>
            )}
          </g>
        ))}
      </svg>

      <div className="chart-legend-row mt">
        {cacDuong.map((s) => (
          <span key={s.khoa} className="item"><i className="ln" style={{ background: s.mau }} /> {s.nhan}</span>
        ))}
        <span className="item"><i className="ln" style={{ background: 'var(--text-3)' }} /> Ngưỡng đạt {nguong}%</span>
      </div>
    </>
  )
}

/**
 * Biểu đồ tròn (donut) + chú giải.
 * @param data [{ nhan: 'Vệ sinh tay', gia_tri: 25 }]
 */
export function BieuDoTron({ data = [], nhanTam = 'Tổng' }) {
  const sach = data.filter((d) => Number(d.gia_tri) > 0)
  const tong = sach.reduce((s, d) => s + Number(d.gia_tri), 0)
  if (!tong) return <Empty text="Chưa có dữ liệu để vẽ biểu đồ" />

  const r = 54, C = 2 * Math.PI * r
  let cong = 0

  return (
    <div className="donut-wrap">
      <svg width="150" height="150" viewBox="0 0 150 150" role="img" aria-label={nhanTam}>
        <g transform="rotate(-90 75 75)">
          <circle cx="75" cy="75" r={r} fill="none" stroke="var(--muted-soft)" strokeWidth="20" />
          {sach.map((d, i) => {
            const dai = (Number(d.gia_tri) / tong) * C
            const off = -cong
            cong += dai
            return (
              <circle
                key={i} cx="75" cy="75" r={r} fill="none"
                stroke={MAU_BIEU_DO[i % MAU_BIEU_DO.length]} strokeWidth="20"
                strokeDasharray={`${dai.toFixed(2)} ${(C - dai).toFixed(2)}`}
                strokeDashoffset={off.toFixed(2)}
              />
            )
          })}
        </g>
        <g className="donut-center" textAnchor="middle">
          <text className="t" x="75" y="70">{nhanTam}</text>
          <text className="v" x="75" y="92">{new Intl.NumberFormat('vi-VN').format(tong)}</text>
        </g>
      </svg>

      <div className="legend">
        {sach.map((d, i) => (
          <span className="item" key={i}>
            <i className="dotc" style={{ background: MAU_BIEU_DO[i % MAU_BIEU_DO.length] }} />
            <span className="nm" title={d.nhan}>{d.nhan}</span>
            <b>{new Intl.NumberFormat('vi-VN').format(d.gia_tri)}</b>
            <span className="pc">({Math.round((Number(d.gia_tri) / tong) * 100)}%)</span>
          </span>
        ))}
      </div>
    </div>
  )
}
