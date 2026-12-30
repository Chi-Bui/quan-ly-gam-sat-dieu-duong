// src/modules/giam-sat/ThongKeGiamSat.jsx
// Thống kê giám sát GỘP — chuyển giữa 2 loại bằng nút phân đoạn "Loại giám sát":
//   · quy_trinh   → tỉ lệ tuân thủ quy trình kỹ thuật (theo cấp / quy trình / đơn vị)
//   · co_hoi_vst  → tỉ lệ tuân thủ 5 thời điểm vệ sinh tay (theo cấp / thời điểm / đơn vị / đối tượng)
// Luôn tách được "khoa tự chấm" vs "Phòng ĐD chấm" — chỉ số lãnh đạo quan tâm.
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, Download, AlertTriangle } from 'lucide-react'
import { rpc } from '../../lib/api'
import { useAuth } from '../../auth/AuthContext'
import { useDonVi, useCaiDat } from '../../lib/hooks'
import { Card, Stat, Field, Badge, Loading, ErrorBox, Empty, TiLeBar } from '../../components/ui'
import ChonTimKiem from '../../components/ChonTimKiem'
import NhapNgay from '../../components/NhapNgay'
import { so, phanTram, isoNgay } from '../../lib/format'
import { CAP_GIAM_SAT, MAU_CAP_GIAM_SAT, tenDonVi } from '../../lib/constants'
import { THOI_DIEM_VST, DOI_TUONG_VST } from '../../../chung/ve-sinh-tay.js'

const TEN_THOI_DIEM = Object.fromEntries(THOI_DIEM_VST.map((t) => [t.so, t.ten]))

const LOAI = [
  { v: 'quy_trinh', t: 'Quy trình kỹ thuật' },
  { v: 'co_hoi_vst', t: 'Cơ hội VST (5 thời điểm)' },
]

export default function ThongKeGiamSat() {
  const { user, laDDTruong } = useAuth()
  const { data: donVi = [] } = useDonVi()
  const { data: caiDat = {} } = useCaiDat()
  const nguong = Number(caiDat.nguong_dat_giam_sat ?? 90)

  const [loai, setLoai] = useState('quy_trinh')
  const laVST = loai === 'co_hoi_vst'
  const dauNam = `${new Date().getFullYear()}-01-01`
  const [loc, setLoc] = useState({
  tu: dauNam,
  den: isoNgay(),
  don_vi: '',
  cap: '',
  quy_trinh_id: '',
})
  const { data, isPending: isLoading, error } = useQuery({
    queryKey: [laVST ? 'thong_ke_vst' : 'thong_ke_gs', user.id, loc],
    queryFn: () =>
      laVST
        ? rpc('thong_ke_vst', {
            p_tu: loc.tu || null,
            p_den: loc.den || null,
            p_don_vi_id: loc.don_vi ? Number(loc.don_vi) : null,
            p_cap: loc.cap || null,
          })
        : rpc('thong_ke_giam_sat', {
            p_actor_id: user.id,
            p_tu: loc.tu || null,
            p_den: loc.den || null,
            p_don_vi_id: loc.don_vi ? Number(loc.don_vi) : null,
            p_cap: loc.cap || null,
          p_quy_trinh_id: loc.quy_trinh_id ? Number(loc.quy_trinh_id) : null,
          }),
  })

  const xuatExcel = async () => {
    const XLSX = await import('xlsx')
    const wb = XLSX.utils.book_new()
    const sheet = (ten, rows) =>
      rows?.length && XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), ten)

    if (laVST) {
      sheet(
        'Theo cap',
        data.theo_cap?.map((r) => ({
          'Cấp giám sát': CAP_GIAM_SAT[r.cap_giam_sat],
          'Tổng số phiếu': r.so_phieu,
          'Cơ hội': r.co_hoi,
          'Đạt': r.dat,
          'Tỉ lệ tuân thủ (%)': r.ti_le_tuan_thu,
        })),
      )
      sheet(
        'Theo thoi diem',
        data.theo_thoi_diem?.map((r) => ({
          'Thời điểm': `${r.thoi_diem}. ${TEN_THOI_DIEM[r.thoi_diem] || ''}`,
          'Cơ hội': r.co_hoi,
          'Đạt': r.dat,
          'Tỉ lệ tuân thủ (%)': r.ti_le_tuan_thu,
        })),
      )
      sheet(
        'Theo don vi',
        data.theo_don_vi?.map((r) => ({
          'Đơn vị': r.ten,
          'Tổng số phiếu': r.so_phieu,
          'Cơ hội': r.co_hoi,
          'Đạt': r.dat,
          'Tỉ lệ tuân thủ (%)': r.ti_le_tuan_thu,
        })),
      )
      XLSX.writeFile(wb, `thong-ke-ve-sinh-tay-${loc.tu}-den-${loc.den}.xlsx`)
      return
    }

        sheet(
      'Theo cap',
      data.theo_cap?.map((r) => ({
        'Cấp giám sát': CAP_GIAM_SAT[r.cap_giam_sat],
        'Tổng số phiếu': r.so_phieu,
        'Số đạt': r.so_dat,
        'Tỉ lệ đạt (%)': r.ti_le_dat,
        'Điểm TB (%)': r.diem_tb,
      })),
    )

    sheet(
      'Theo quy trinh',
      data.theo_quy_trinh?.map((r) => ({
        Mã: r.ma,
        'Quy trình': r.ten,
        'Tổng số phiếu': r.so_phieu,
        'Số phiếu đạt': r.so_dat,
        'Tỉ lệ đạt (%)': r.ti_le_dat,
        'Điểm TB (%)': r.diem_tb,
      })),
    )

    sheet(
      'Theo don vi',
      data.theo_don_vi?.map((r) => ({
        'Đơn vị': r.ten,
        'Tổng số phiếu': r.so_phieu,
        'Số phiếu đạt': r.so_dat,
        'Tỉ lệ đạt (%)': r.ti_le_dat,
        'Điểm TB (%)': r.diem_tb,
      })),
    )
    sheet(
      'Muc hay sai',
      data.muc_hay_sai?.map((r) => ({
        'Quy trình': r.quy_trinh,
        Mục: r.ma_muc,
        'Nội dung': r.noi_dung,
        'Số lần không đạt': r.so_lan_khong_dat,
      })),
    )
    XLSX.writeFile(wb, `thong-ke-giam-sat-${loc.tu}-den-${loc.den}.xlsx`)
  }

  return (
    <>
      <div className="page-head">
        <Link className="btn ghost icon" to="/giam-sat" aria-label="Quay lại">
          <ArrowLeft size={19} />
        </Link>
        <div>
          <h1>Thống kê giám sát</h1>
          <p>
            {laVST
              ? `Tỉ lệ tuân thủ = số cơ hội đạt / tổng số cơ hội · ngưỡng đạt ${nguong}%`
              : `Tỉ lệ tuân thủ quy trình kỹ thuật · ngưỡng đạt ${nguong}%`}
          </p>
        </div>
        <span className="spacer" />
        <button className="btn" onClick={xuatExcel} disabled={!data?.tong_so}>
          <Download size={16} /> Xuất Excel
        </button>
      </div>

      <div className="toolbar" style={{ marginBottom: 10 }}>
        <Field label="Loại giám sát">
          <div className="btn-row" style={{ flexWrap: 'wrap' }}>
            {LOAI.map((l) => (
              <button
                key={l.v}
                type="button"
                className={`btn sm${loai === l.v ? ' primary' : ''}`}
                onClick={() => setLoai(l.v)}
              >
                {l.t}
              </button>
            ))}
          </div>
        </Field>
      </div>

      <div className="toolbar">
        <Field label="Từ ngày">
          <NhapNgay value={loc.tu} onChange={(v) => setLoc({ ...loc, tu: v })} />
        </Field>
        <Field label="Đến ngày">
          <NhapNgay value={loc.den} onChange={(v) => setLoc({ ...loc, den: v })} />
        </Field>
        {!laDDTruong && (
          <Field label="Đơn vị">
            <ChonTimKiem
              value={loc.don_vi}
              onChange={(v) => setLoc({ ...loc, don_vi: v })}
              placeholder="Toàn viện"
              style={{ minWidth: 200 }}
              options={[{ value: '', label: 'Toàn viện' }, ...donVi.map((d) => ({ value: d.id, label: tenDonVi(d) }))]}
            />
          </Field>
        )}
        <Field label="Cấp giám sát">
          <ChonTimKiem
            value={loc.cap}
            onChange={(v) => setLoc({ ...loc, cap: v })}
            options={[
              { value: '', label: 'Tất cả các cấp' },
              ...Object.entries(CAP_GIAM_SAT).map(([k, v]) => ({ value: k, label: v })),
            ]}
          />
        </Field>
                {!laVST && (
          <Field label="Quy trình kỹ thuật">
            <ChonTimKiem
              value={loc.quy_trinh_id}
              onChange={(v) => setLoc({ ...loc, quy_trinh_id: v })}
              placeholder="Tất cả quy trình"
              style={{ minWidth: 250 }}
              options={[
                { value: '', label: 'Tất cả quy trình' },
                ...(data?.danh_sach_quy_trinh || []).map((q) => ({
                  value: String(q.id),
                  label: `${q.ma ? q.ma + ' - ' : ''}${q.ten}`,
                })),
              ]}
            />
          </Field>
        )}
      </div>

      <ErrorBox error={error} />
      {isLoading ? (
        <Loading />
      ) : !data?.tong_so ? (
        <Card>
          <Empty
            text={
              laVST
                ? 'Chưa có phiếu giám sát vệ sinh tay nào trong khoảng thời gian đã chọn'
                : 'Chưa có phiếu giám sát nào trong khoảng thời gian đã chọn'
            }
          />
        </Card>
      ) : laVST ? (
        <>
          <div className="grid c4 mb">
            <Stat label="Tổng số phiếu" value={so(data.tong_so)} tone="brand" />
            <Stat label="Tổng cơ hội" value={so(data.co_hoi)} />
            <Stat label="Số cơ hội đạt" value={so(data.dat)} tone="ok" />
            <Stat
              label="Tỉ lệ tuân thủ"
              value={phanTram(data.ti_le_tuan_thu)}
              tone={data.ti_le_tuan_thu >= nguong ? 'ok' : 'warn'}
            />
          </div>

          <div className="grid c2 mb">
            <Card title="So sánh theo cấp giám sát">
              <table className="tbl">
                <thead>
                  <tr>
                    <th>Cấp</th>
                    <th className="num">Cơ hội</th>
                    <th className="num">Đạt</th>
                    <th style={{ width: '40%' }}>Tỉ lệ tuân thủ</th>
                  </tr>
                </thead>
                <tbody>
                  {data.theo_cap.map((c) => (
                    <tr key={c.cap_giam_sat}>
                      <td>
                        <Badge tone={MAU_CAP_GIAM_SAT[c.cap_giam_sat] || 'info'}>
                          {CAP_GIAM_SAT[c.cap_giam_sat]}
                        </Badge>
                      </td>
                      <td className="num">{so(c.co_hoi)}</td>
                      <td className="num">{so(c.dat)}</td>
                      <td>
                        <TiLeBar value={c.ti_le_tuan_thu} nguong={nguong} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>

            <Card title="Tuân thủ theo từng thời điểm">
              <table className="tbl">
                <thead>
                  <tr>
                    <th>Thời điểm</th>
                    <th className="num">Cơ hội</th>
                    <th style={{ width: 150 }}>Tỉ lệ</th>
                  </tr>
                </thead>
                <tbody>
                  {data.theo_thoi_diem.map((r) => (
                    <tr key={r.thoi_diem}>
                      <td className="small">
                        <b>{r.thoi_diem}.</b> {TEN_THOI_DIEM[r.thoi_diem]}
                      </td>
                      <td className="num">{so(r.co_hoi)}</td>
                      <td>
                        <TiLeBar value={r.ti_le_tuan_thu} nguong={nguong} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          </div>

                    <div className="grid c2">
            <Card title="Theo đơn vị" tight>
              <table className="tbl">
                <thead>
                  <tr>
                    <th>Đơn vị</th>
                    <th className="num">Tổng số phiếu</th>
                    <th style={{ width: 150 }}>Tỉ lệ tuân thủ</th>
                  </tr>
                </thead>
                <tbody>
                  {data.theo_don_vi.map((d, i) => (
                    <tr key={i}>
                      <td className="small">{d.ten}</td>
                      <td className="num">{so(d.so_phieu)}</td>
                      <td>
                        <TiLeBar value={d.ti_le_tuan_thu} nguong={nguong} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
            <Card title="Theo đối tượng" tight>
              <table className="tbl">
                <thead>
                  <tr>
                    <th>Đối tượng</th>
                    <th className="num">Cơ hội</th>
                    <th style={{ width: 150 }}>Tỉ lệ tuân thủ</th>
                  </tr>
                </thead>
                <tbody>
                  {data.theo_doi_tuong.map((d, i) => (
                    <tr key={i}>
                      <td className="small">{DOI_TUONG_VST[d.doi_tuong] || d.doi_tuong || '—'}</td>
                      <td className="num">{so(d.co_hoi)}</td>
                      <td>
                        <TiLeBar value={d.ti_le_tuan_thu} nguong={nguong} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          </div>
        </>
      ) : (
        <>
          <div className="grid c4 mb">
            <Stat label="Tổng số phiếu" value={so(data.tong_so)} tone="brand" />
            <Stat label="Số phiếu đạt" value={so(data.so_dat)} tone="ok" />
            <Stat
              label="Tỉ lệ đạt"
              value={phanTram(data.ti_le_dat)}
              tone={data.ti_le_dat >= nguong ? 'ok' : 'warn'}
            />
            <Stat label="Điểm trung bình" value={phanTram(data.diem_tb)} />
          </div>

          <div className="grid c2 mb">
            <Card title="So sánh theo cấp giám sát">
              <table className="tbl">
                <thead>
                  <tr>
                    <th>Cấp</th>
                    <th className="num">Tổng số phiếu</th>
                    <th className="num">Đạt</th>
                    <th style={{ width: '40%' }}>Tỉ lệ đạt</th>
                  </tr>
                </thead>
                <tbody>
                  {data.theo_cap.map((c) => (
                    <tr key={c.cap_giam_sat}>
                      <td>
                        <Badge tone={MAU_CAP_GIAM_SAT[c.cap_giam_sat] || 'info'}>
                          {CAP_GIAM_SAT[c.cap_giam_sat]}
                        </Badge>
                      </td>
                      <td className="num">{so(c.so_phieu)}</td>
                      <td className="num">{so(c.so_dat)}</td>
                      <td>
                        <TiLeBar value={c.ti_le_dat} nguong={nguong} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="small muted mt" style={{ marginBottom: 0 }}>
                Chênh lệch lớn giữa hai cấp thường cho thấy khoa tự chấm còn dễ dãi.
              </p>
            </Card>

            <Card title="Mục bảng kiểm hay không đạt nhất" icon={AlertTriangle}>
              {!data.muc_hay_sai?.length ? (
                <Empty text="Không có mục nào bị đánh không đạt" />
              ) : (
                <div className="table-wrap" style={{ maxHeight: 300, overflowY: 'auto' }}>
                  <table className="tbl">
                    <tbody>
                      {data.muc_hay_sai.map((m, i) => (
                        <tr key={i}>
                          <td style={{ width: 46 }}>
                            <b>{m.ma_muc}</b>
                          </td>
                          <td>
                            <span className="small">{m.noi_dung}</span>
                            <div className="small muted">{m.quy_trinh}</div>
                          </td>
                          <td className="num nowrap">
                            <Badge tone="danger">{m.so_lan_khong_dat} lần</Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          </div>

          <div className="grid c2">
            <Card title="Theo quy trình kỹ thuật" tight>
              <table className="tbl">
                <thead>
                  <tr>
                    <th>Quy trình</th>
                    <th className="num">Tổng số phiếu</th>
                    <th style={{ width: 150 }}>Tỉ lệ đạt</th>
                  </tr>
                </thead>
                <tbody>
                  {data.theo_quy_trinh.map((q, i) => (
                    <tr key={i}>
                      <td>
                        <b className="small">{q.ten}</b>
                        {q.ma && <div className="small muted">{q.ma}</div>}
                      </td>
                      <td className="num">{so(q.so_phieu)}</td>
                      <td>
                        <TiLeBar value={q.ti_le_dat} nguong={nguong} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>

                       <Card
              title={loc.quy_trinh_id ? 'Kết quả quy trình theo đơn vị' : 'Theo đơn vị'}
              tight
            >
              <div className="table-wrap">
                <table className="tbl">
                  <thead>
                    <tr>
                      <th>Đơn vị</th>
                      <th className="num">Tổng số phiếu</th>
                      <th className="num">Số phiếu đạt</th>
                      <th style={{ width: 150 }}>Tỉ lệ đạt</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.theo_don_vi.map((d, i) => (
                      <tr key={i}>
                        <td className="small">{d.ten}</td>
                        <td className="num">{so(d.so_phieu)}</td>
                        <td className="num">{so(d.so_dat)}</td>
                        <td>
                          <TiLeBar value={d.ti_le_dat} nguong={nguong} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
                        </div>
        </>
      )}
    </>
  )
}
