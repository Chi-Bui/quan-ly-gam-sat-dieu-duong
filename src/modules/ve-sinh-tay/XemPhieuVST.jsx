// src/modules/ve-sinh-tay/XemPhieuVST.jsx
// Xem chi tiết một phiếu quan sát vệ sinh tay theo bố cục biểu mẫu Phòng Điều dưỡng.
import { useParams, useNavigate, Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, Printer, Pencil } from 'lucide-react'
import { rpc } from '../../lib/api'
import { useAuth } from '../../auth/AuthContext'
import { useCaiDat } from '../../lib/hooks'
import { Badge, Loading, ErrorBox } from '../../components/ui'
import { phanTram, ngay } from '../../lib/format'
import { CAP_GIAM_SAT, MAU_CAP_GIAM_SAT } from '../../lib/constants'
import { DOI_TUONG_VST, KET_QUA_THOI_DIEM } from '../../../chung/ve-sinh-tay.js'
import { tenBenhVien, tenPhong } from '../../lib/thongTin'

const MAU_KQ = { dat: 'ok', khong_dat: 'danger', khong_ap_dung: 'muted' }

export default function XemPhieuVST() {
  const { id } = useParams()
  const nav = useNavigate()
  const { chiXem } = useAuth()
  const { data: caiDat = {} } = useCaiDat()
  const nguong = Number(caiDat.nguong_dat_giam_sat ?? 90)

  const { data, isPending, error } = useQuery({
    queryKey: ['vst_ct', Number(id)],
    queryFn: () => rpc('chi_tiet_vst', { p_id: Number(id) }),
  })

  if (isPending) return <Loading />
  if (error) return <ErrorBox error={error} />

  const p = data?.phieu || {}
  const muc = data?.chi_tiet || []

  return (
    <>
      <div className="page-head no-print">
        <button className="btn ghost icon" onClick={() => nav('/giam-sat?loai=co_hoi_vst')} aria-label="Quay lại">
          <ArrowLeft size={19} />
        </button>
        <div>
          <h1>Chi tiết phiếu vệ sinh tay</h1>
          <p>
            {ngay(p.thoi_gian_gs)} ·{' '}
            <Badge tone={MAU_CAP_GIAM_SAT[p.cap_giam_sat] || 'info'}>{CAP_GIAM_SAT[p.cap_giam_sat]}</Badge>
          </p>
        </div>
        <span className="spacer" />
        <div className="btn-row">
          <button className="btn" onClick={() => window.print()}>
            <Printer size={16} /> In phiếu
          </button>
          {!chiXem && (
            <Link className="btn primary" to={`/ve-sinh-tay/phieu/${id}`}>
              <Pencil size={16} /> Sửa phiếu
            </Link>
          )}
        </div>
      </div>

      <div className="bk">
        <header className="bk-dau">
          <div className="bk-donvi">
            <div>{tenBenhVien().toUpperCase()}</div>
            <div className="gach">{tenPhong().toUpperCase()}</div>
          </div>
          <div className="bk-ten">
            <div>BẢNG KIỂM GIÁM SÁT</div>
            <div>TUÂN THỦ VỆ SINH TAY (5 THỜI ĐIỂM)</div>
          </div>
        </header>

        <div className="bk-tt">
          <div>
            <span>Người được giám sát:</span> <b>{p.nguoi_duoc_gs || '………………………'}</b>
          </div>
          <div>
            <span>Đối tượng:</span> <b>{DOI_TUONG_VST[p.doi_tuong] || p.doi_tuong || '………'}</b>
          </div>
          <div>
            <span>Khoa:</span> <b>{p.ten_don_vi || '………'}</b>
          </div>
          <div>
            <span>Ngày giám sát:</span> <b>{ngay(p.thoi_gian_gs)}</b>
          </div>
          <div>
            <span>Người giám sát:</span> <b>{p.nguoi_giam_sat || '………'}</b>
          </div>
        </div>

        <table className="bk-bang">
          <thead>
            <tr>
              <th className="c-tt">TT</th>
              <th>Thời điểm vệ sinh tay</th>
              <th style={{ width: 140 }}>Kết quả</th>
              <th>Ghi chú</th>
            </tr>
          </thead>
          <tbody>
            {muc.map((m) => (
              <tr key={m.thoi_diem}>
                <td className="tt">{m.thoi_diem}</td>
                <td>{m.ten}</td>
                <td>
                  <Badge tone={MAU_KQ[m.ket_qua] || 'muted'}>{KET_QUA_THOI_DIEM[m.ket_qua]}</Badge>
                </td>
                <td>{m.ghi_chu || ''}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="bk-ketqua">
          <span>
            Cơ hội: <b>{p.so_co_hoi ?? 0}</b> · Đạt: <b>{p.so_dat ?? 0}</b> · Tỉ lệ tuân thủ:{' '}
            <b>{phanTram(p.ti_le)}</b> (ngưỡng đạt {nguong}%)
          </span>
          {p.ket_qua && (
            <Badge tone={p.ket_qua === 'dat' ? 'ok' : 'danger'}>
              {p.ket_qua === 'dat' ? 'ĐẠT' : 'KHÔNG ĐẠT'}
            </Badge>
          )}
        </div>

        {p.ghi_chu && (
          <div className="bk-nhanxet">
            <p>
              <b>Ghi chú:</b> {p.ghi_chu}
            </p>
          </div>
        )}

        <footer className="bk-ky">
          <div>
            <div className="chuc">NGƯỜI GIÁM SÁT</div>
            <div className="huong">(Ký, ghi rõ họ tên)</div>
            {p.chu_ky ? (
              <img className="ky-anh" src={p.chu_ky} alt={`Chữ ký ${p.nguoi_giam_sat || ''}`} />
            ) : (
              <div className="bk-chuaky">Chưa ký</div>
            )}
            <div className="ten">{p.nguoi_giam_sat || ''}</div>
          </div>
        </footer>
      </div>
    </>
  )
}
