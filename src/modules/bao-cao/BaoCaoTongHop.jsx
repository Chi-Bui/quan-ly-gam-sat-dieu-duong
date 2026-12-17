// src/modules/bao-cao/BaoCaoTongHop.jsx
// 5b — Báo cáo tổng hợp của Phòng Điều dưỡng.
// Gộp giá trị của các báo cáo ĐÃ DUYỆT cùng kỳ + số liệu giám sát → xuất Word/Excel.
// Luôn hiển thị rõ đơn vị nào CHƯA duyệt để không hiểu nhầm số tổng.
import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { FileText, Download, AlertTriangle } from 'lucide-react'
import { rpc } from '../../lib/api'
import { useAuth } from '../../auth/AuthContext'
import { Card, Stat, Badge, Loading, ErrorBox, Empty, ChonKy, TiLeBar } from '../../components/ui'
import { useToast } from '../../components/ToastContext'
import { so, phanTram, kyHienTai } from '../../lib/format'
import {
  CAP_GIAM_SAT, MAU_CAP_GIAM_SAT, TRANG_THAI_BAO_CAO, MAU_TRANG_THAI_BAO_CAO,
} from '../../lib/constants'
import { xuatBaoCaoTongHopWord } from '../../lib/xuatWord'

export default function BaoCaoTongHop() {
  const { user } = useAuth()
  const toast = useToast()
  const [sp] = useSearchParams()
  const mac = kyHienTai()
  const [ky, setKy] = useState({
    thang: Number(sp.get('thang') || mac.thang),
    nam: Number(sp.get('nam') || mac.nam),
  })
  const [dangXuat, setDangXuat] = useState(false)

  const { data, isPending: isLoading, error } = useQuery({
    queryKey: ['bc_tong_hop', user.id, ky.thang, ky.nam],
    queryFn: () => rpc('bao_cao_tong_hop', { p_actor_id: user.id, p_thang: ky.thang, p_nam: ky.nam }),
  })

  const xuatWord = async () => {
    setDangXuat(true)
    try {
      await xuatBaoCaoTongHopWord(data)
      toast.ok('Đã tạo file Word')
    } catch (e) {
      toast.loi(e)
    } finally {
      setDangXuat(false)
    }
  }

  const xuatExcel = async () => {
    const XLSX = await import('xlsx')
    const wb = XLSX.utils.book_new()

    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(
        (data.chi_so || []).map((c, i) => ({
          TT: i + 1,
          Nhóm: c.nhom || '',
          Mã: c.ma,
          'Chỉ số': c.ten,
          ĐVT: c.don_vi_tinh || '',
          Tổng: c.tong,
          'Trung bình': c.trung_binh,
          'Số ĐV có số liệu': c.so_don_vi_co_so_lieu,
        })),
      ),
      'Tong hop chi so',
    )

    // Pivot: mỗi đơn vị một dòng, mỗi chỉ số một cột
    const maCS = (data.chi_so || []).map((c) => c.ma)
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(
        (data.chi_tiet_don_vi || []).map((d) => ({
          'Đơn vị': d.ten_don_vi,
          ...Object.fromEntries(maCS.map((m) => [m, d.gia_tri?.[m] ?? ''])),
        })),
      ),
      'Chi tiet don vi',
    )

    if (data.giam_sat?.theo_cap?.length) {
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(
          data.giam_sat.theo_cap.map((c) => ({
            'Cấp giám sát': CAP_GIAM_SAT[c.cap_giam_sat],
            'Số phiếu': c.so_phieu,
            'Tỉ lệ đạt (%)': c.ti_le_dat,
          })),
        ),
        'Giam sat',
      )
    }

    if (data.don_vi_chua_duyet?.length) {
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(
          data.don_vi_chua_duyet.map((u) => ({
            'Đơn vị': u.ten,
            'Trạng thái': TRANG_THAI_BAO_CAO[u.trang_thai] || u.trang_thai,
          })),
        ),
        'DV chua duyet',
      )
    }

    XLSX.writeFile(wb, `bao-cao-tong-hop-thang-${ky.thang}-${ky.nam}.xlsx`)
  }

  const gs = data?.giam_sat || {}
  const thieu = data?.don_vi_chua_duyet?.length || 0

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Báo cáo tổng hợp</h1>
          <p>
            Kỳ tháng {ky.thang}/{ky.nam} · chỉ gộp báo cáo đã duyệt
          </p>
        </div>
        <span className="spacer" />
        <div className="toolbar" style={{ margin: 0 }}>
          <ChonKy thang={ky.thang} nam={ky.nam} onChange={setKy} />
        </div>
        <div className="btn-row">
          <button className="btn" onClick={xuatExcel} disabled={!data}>
            <Download size={16} /> Excel
          </button>
          <button className="btn primary" onClick={xuatWord} disabled={!data || dangXuat}>
            <FileText size={16} /> {dangXuat ? 'Đang tạo…' : 'Xuất Word'}
          </button>
        </div>
      </div>

      <ErrorBox error={error} />
      {isLoading ? (
        <Loading />
      ) : !data ? (
        <Card>
          <Empty />
        </Card>
      ) : (
        <>
          {thieu > 0 && (
            <div className="alert warn mb">
              <AlertTriangle size={17} />
              <span>
                <b>{thieu}</b> đơn vị chưa có báo cáo được duyệt — số tổng dưới đây CHƯA bao gồm các
                đơn vị này:{' '}
                {data.don_vi_chua_duyet.map((u, i) => (
                  <span key={i}>
                    {i > 0 && ', '}
                    {u.ten}{' '}
                    <Badge tone={MAU_TRANG_THAI_BAO_CAO[u.trang_thai]}>
                      {TRANG_THAI_BAO_CAO[u.trang_thai]}
                    </Badge>
                  </span>
                ))}
              </span>
            </div>
          )}

          <div className="grid c4 mb">
            <Stat
              label="Đơn vị đã duyệt"
              value={`${so(data.so_don_vi_da_duyet)}/${so(data.so_don_vi_active)}`}
              tone={thieu ? 'warn' : 'ok'}
            />
            <Stat label="Phiếu giám sát trong kỳ" value={so(gs.tong_so ?? 0)} tone="brand" />
            <Stat
              label="Tỉ lệ đạt giám sát"
              value={gs.ti_le_dat === null || gs.ti_le_dat === undefined ? '—' : phanTram(gs.ti_le_dat)}
            />
            <Stat label="Số chỉ số theo dõi" value={so(data.chi_so?.length ?? 0)} />
          </div>

          <Card title="Tổng hợp theo chỉ số" className="mb" tight>
            {!data.chi_so?.length ? (
              <Empty text="Danh mục chỉ số đang trống" />
            ) : (
              <div className="table-wrap">
                <table className="tbl">
                  <thead>
                    <tr>
                      <th style={{ width: 46 }}>TT</th>
                      <th>Chỉ số</th>
                      <th style={{ width: 100 }}>ĐVT</th>
                      <th className="num">Tổng</th>
                      <th className="num">Trung bình</th>
                      <th className="num">Số ĐV có SL</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.chi_so.map((c, i) => (
                      <tr key={c.ma}>
                        <td className="num muted">{i + 1}</td>
                        <td>
                          <b>{c.ten}</b>
                          <div className="small muted">
                            {c.ma}
                            {c.nhom ? ` · ${c.nhom}` : ''}
                          </div>
                        </td>
                        <td className="small muted">{c.don_vi_tinh || '—'}</td>
                        <td className="num">{c.tong === null ? '—' : so(c.tong)}</td>
                        <td className="num">{c.trung_binh === null ? '—' : so(c.trung_binh)}</td>
                        <td className="num">{so(c.so_don_vi_co_so_lieu)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          <div className="grid c2">
            <Card title="Số liệu giám sát trong kỳ">
              {!gs.theo_cap?.length ? (
                <Empty text="Chưa có phiếu giám sát trong kỳ" />
              ) : (
                <table className="tbl">
                  <thead>
                    <tr>
                      <th>Cấp giám sát</th>
                      <th className="num">Số phiếu</th>
                      <th style={{ width: '40%' }}>Tỉ lệ đạt</th>
                    </tr>
                  </thead>
                  <tbody>
                    {gs.theo_cap.map((c) => (
                      <tr key={c.cap_giam_sat}>
                        <td>
                          <Badge tone={MAU_CAP_GIAM_SAT[c.cap_giam_sat] || 'info'}>
                            {CAP_GIAM_SAT[c.cap_giam_sat]}
                          </Badge>
                        </td>
                        <td className="num">{so(c.so_phieu)}</td>
                        <td>
                          <TiLeBar value={c.ti_le_dat} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </Card>

            <Card title="Chi tiết theo đơn vị" tight>
              {!data.chi_tiet_don_vi?.length ? (
                <Empty text="Chưa có đơn vị nào được duyệt" />
              ) : (
                <div className="table-wrap" style={{ maxHeight: 380, overflowY: 'auto' }}>
                  <table className="tbl">
                    <thead>
                      <tr>
                        <th>Đơn vị</th>
                        {(data.chi_so || []).slice(0, 6).map((c) => (
                          <th key={c.ma} className="num" title={c.ten}>
                            {c.ma}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {data.chi_tiet_don_vi.map((d, i) => (
                        <tr key={i}>
                          <td className="small">{d.ten_don_vi}</td>
                          {(data.chi_so || []).slice(0, 6).map((c) => (
                            <td key={c.ma} className="num">
                              {d.gia_tri?.[c.ma] ?? '—'}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <p className="small muted" style={{ padding: '8px 14px', margin: 0 }}>
                Bảng rút gọn 6 chỉ số đầu — xuất Excel để xem đầy đủ.
              </p>
            </Card>
          </div>
        </>
      )}
    </>
  )
}
