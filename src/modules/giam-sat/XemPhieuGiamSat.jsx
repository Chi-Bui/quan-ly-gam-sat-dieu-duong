// src/modules/giam-sat/XemPhieuGiamSat.jsx
// Xem chi tiết phiếu giám sát đúng bố cục bảng kiểm giấy của Phòng Điều dưỡng:
// tiêu đề đơn vị · BẢNG KIỂM + tên quy trình · người được giám sát / khoa / ngày ·
// bảng TT - Nội dung thực hiện - Tối đa - Điểm · tổng điểm · ô ký của giám khảo.
//
// Ảnh minh chứng gom thành MỘT KHỐI RIÊNG đặt sau phần chi tiết giám sát, nhóm
// theo từng mục bảng kiểm, mỗi ảnh có nút tải về. Để ảnh trong ô nội dung thì
// hàng bảng cao thấp lộn xộn, ảnh lại bé không nhìn ra gì; tách khối vừa giữ
// nguyên 4 cột của biểu mẫu giấy, vừa xem được ảnh ở cỡ đọc được.
// Chỉ đọc; muốn chấm lại thì sang /giam-sat/phieu/:id. In ra giữ nguyên bố cục này.
import { useParams, useNavigate, Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, Printer, Pencil, Download, Images } from 'lucide-react'
import { rpc } from '../../lib/api'
import { useAuth } from '../../auth/AuthContext'
import { useCaiDat } from '../../lib/hooks'
import { Badge, Loading, ErrorBox } from '../../components/ui'
import { diem, phanTram, ngay, ngayGio } from '../../lib/format'
import { CAP_GIAM_SAT, MAU_CAP_GIAM_SAT } from '../../lib/constants'
import { tenBenhVien, tenPhong } from '../../lib/thongTin'

/**
 * Tên tệp lúc bấm "Tải về". Khoá trên R2 là chuỗi ngẫu nhiên, tải cả chục ảnh
 * về một thư mục thì không biết ảnh nào của phiếu nào — nên đặt lại theo số
 * phiếu và mã mục. Bỏ ký tự lạ để Windows/macOS đều nhận.
 */
function tenTaiVe(phieu, m, i, url) {
  const duoi = String(url).split(/[?#]/)[0].split('.').pop()?.toLowerCase() || 'jpg'
  const ma = String(m.ma_muc || '').replace(/[^\w.-]/g, '') || 'muc'
  return `minh-chung-phieu${phieu.id}-muc${ma}-${i + 1}.${duoi}`
}

export default function XemPhieuGiamSat() {
  const { id } = useParams()
  const nav = useNavigate()
  const { user, chiXem } = useAuth()
  const { data: caiDat = {} } = useCaiDat()
  const nguong = Number(caiDat.nguong_dat_giam_sat ?? 90)

  const { data, isPending, error } = useQuery({
    queryKey: ['gs_chi_tiet', user.id, id],
    queryFn: () => rpc('chi_tiet_giam_sat', { p_actor_id: user.id, p_id: Number(id) }),
  })

  if (isPending) return <Loading />
  if (error) return <ErrorBox error={error} />

  const p = data?.phieu || {}
  const theoTiLeDat = p.kieu_danh_gia === 'ti_le_dat'
  const muc = data?.chi_tiet || []
  let tt = 0 // số thứ tự chỉ đếm mục chấm điểm, dòng nhóm không tính

  // Ảnh gom theo mục, giữ đúng thứ tự bảng kiểm
  const nhomAnh = muc.filter((m) => !m.la_nhom && m.anh_minh_chung?.length > 0)
  const soAnh = nhomAnh.reduce((n, m) => n + m.anh_minh_chung.length, 0)

  return (
    <>
      <div className="page-head no-print">
        <button className="btn ghost icon" onClick={() => nav('/giam-sat')} aria-label="Quay lại">
          <ArrowLeft size={19} />
        </button>
        <div>
          <h1>Chi tiết phiếu giám sát</h1>
          <p>
            {ngayGio(p.thoi_gian_gs)} ·{' '}
            <Badge tone={MAU_CAP_GIAM_SAT[p.cap_giam_sat] || 'info'}>
              {CAP_GIAM_SAT[p.cap_giam_sat]}
            </Badge>
          </p>
        </div>
        <span className="spacer" />
        <div className="btn-row">
          <button className="btn" onClick={() => window.print()}>
            <Printer size={16} /> In phiếu
          </button>
          {!chiXem && (
            <Link className="btn primary" to={`/giam-sat/phieu/${id}`}>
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
  <div>BẢNG KIỂM</div>
  <div>
    {(p.ten_quy_trinh || '').toUpperCase()}
  </div>
  <div className="small">
    {p.bo_phan_giam_sat === 'ksnk'
      ? 'KIỂM SOÁT NHIỄM KHUẨN'
      : 'PHÒNG ĐIỀU DƯỠNG'}
  </div>
</div>
        </header>

        <div className="bk-tt">
          <div>
            <span>Họ và tên người được giám sát:</span> <b>{p.nguoi_duoc_gs || '………………………'}</b>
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
              <th>Nội dung thực hiện</th>
              {theoTiLeDat ? (
                <>
                  <th className="c-diem">Đạt</th>
                  <th className="c-diem">Không đạt</th>
                </>
              ) : (
                <>
                  <th className="c-diem">Tối đa</th>
                  <th className="c-diem">Điểm</th>
                </>
              )}
            </tr>
          </thead>
          <tbody>
            {muc.map((m) =>
              m.la_nhom ? (
                <tr key={m.bang_kiem_muc_id} className="nhom">
                  <td colSpan={4}>{m.noi_dung}</td>
                </tr>
              ) : (
                <tr key={m.bang_kiem_muc_id}>
                  <td className="tt">{++tt}</td>
                  <td>
                    {m.noi_dung}
                    {m.la_muc_quan_trong && <span className="qt"> ● Mục quan trọng</span>}
                    {m.ghi_chu && <div className="ghi">Ghi chú: {m.ghi_chu}</div>}
                    {m.anh_minh_chung?.length > 0 && (
                      <div className="ghi">
                        {m.anh_minh_chung.length} ảnh minh chứng — xem ở cuối phiếu
                      </div>
                    )}
                  </td>
                  {theoTiLeDat ? (
                    <>
                      <td className="so">{m.dat === true ? '✓' : ''}</td>
                      <td className={`so${m.dat === false ? ' truot' : ''}`}>{m.dat === false ? '✗' : ''}</td>
                    </>
                  ) : (
                    <>
                      <td className="so">{diem(m.diem_toi_da)}</td>
                      <td className={`so${m.dat === false ? ' truot' : ''}`}>
                        {m.diem_dat === null || m.diem_dat === undefined ? '' : diem(m.diem_dat)}
                      </td>
                    </>
                  )}
                </tr>
              ),
            )}
            <tr className="tong">
              {theoTiLeDat ? (
                <>
                  <td colSpan={2}>Tổng số mục: {diem(p.diem_toi_da)}</td>
                  <td className="so">{diem(p.tong_diem)}</td>
                  <td className="so">{diem(Number(p.diem_toi_da) - Number(p.tong_diem))}</td>
                </>
              ) : (
                <>
                  <td colSpan={2}>Tổng điểm</td>
                  <td className="so">{diem(p.diem_toi_da)}</td>
                  <td className="so">{diem(p.tong_diem)}</td>
                </>
              )}
            </tr>
          </tbody>
        </table>

        {theoTiLeDat ? (
        <div className="bk-ketqua">
          <span>
            Kết quả: <b>Đạt {phanTram(p.ti_le)}</b> ({diem(p.tong_diem)}/{diem(p.diem_toi_da)} mục đạt)
          </span>
        </div>
        ) : (
        <div className="bk-ketqua">
          <span>
            Tỉ lệ: <b>{phanTram(p.ti_le)}</b> (ngưỡng đạt {nguong}%)
          </span>
          <Badge tone={p.ket_qua === 'dat' ? 'ok' : 'danger'}>
            {p.ket_qua === 'dat' ? 'ĐẠT' : 'KHÔNG ĐẠT'}
          </Badge>
        </div>
        )}

        {(p.ket_luan || p.kien_nghi) && (
          <div className="bk-nhanxet">
            {p.ket_luan && (
              <p>
                <b>Kết luận:</b> {p.ket_luan}
              </p>
            )}
            {p.kien_nghi && (
              <p>
                <b>Kiến nghị:</b> {p.kien_nghi}
              </p>
            )}
          </div>
        )}

        {soAnh > 0 && (
          <section className="bk-mc">
            <h2>
              <Images size={17} /> Hình ảnh minh chứng
              <span className="dem">
                {soAnh} ảnh · {nhomAnh.length} mục
              </span>
            </h2>

            {nhomAnh.map((m) => (
              <div key={m.bang_kiem_muc_id} className="bk-mc-nhom">
                <div className="bk-mc-muc">
                  <b>Mục {m.ma_muc}</b> — {m.noi_dung}
                  {m.dat === false && <span className="qt"> ● Không đạt</span>}
                </div>
                <div className="bk-mc-luoi">
                  {m.anh_minh_chung.map((url, i) => (
                    <figure key={url} className="bk-mc-o">
                      <a href={url} target="_blank" rel="noreferrer" title="Mở ảnh cỡ lớn">
                        <img src={url} alt={`Minh chứng mục ${m.ma_muc} — ảnh ${i + 1}`} loading="lazy" />
                      </a>
                      <figcaption>
                        <span className="stt">Ảnh {i + 1}</span>
                        <a className="btn sm ghost" href={url} download={tenTaiVe(p, m, i, url)}>
                          <Download size={14} /> Tải về
                        </a>
                      </figcaption>
                    </figure>
                  ))}
                </div>
              </div>
            ))}
          </section>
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
