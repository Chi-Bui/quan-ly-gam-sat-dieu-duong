// src/modules/dashboard/DashboardPage.jsx
// Module 1 — Tổng quan. CHỈ đọc và hiển thị lại số liệu của các module khác.
// Phạm vi khác nhau theo vai trò: Phòng ĐD/Lãnh đạo thấy toàn viện,
// ĐD trưởng bị khoá vào đơn vị của mình (server tự lọc trong RPC `dashboard`).
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import {
  Users, FileText, ClipboardCheck, Send, IdCard, AlertTriangle, TrendingDown, Building2,
  LineChart, PieChart, UserCheck, GraduationCap, Briefcase, CalendarCheck, CalendarClock, Droplets,
} from 'lucide-react'
import { rpc } from '../../lib/api'
import { useAuth } from '../../auth/AuthContext'
import {
  Card, Stat, Loading, ErrorBox, Empty, Badge, ChonKy, TiLeBar, BieuDoDuong, BieuDoTron,
} from '../../components/ui'
import { so, phanTram, ngay, kyHienTai } from '../../lib/format'
import {
  CAP_GIAM_SAT, MAU_CAP_GIAM_SAT, TRINH_DO, TRANG_THAI_BAO_CAO, MAU_TRANG_THAI_BAO_CAO,
} from '../../lib/constants'
import { AN_BAO_CAO_NGAY_THANG } from '../../lib/tinhNang'

export default function DashboardPage() {
  const { user, laDDTruong } = useAuth()
  const [ky, setKy] = useState(kyHienTai)
  // 'tat_ca' = cộng dồn mọi kỳ · 'thang' = đúng một tháng
  const [pham, setPham] = useState('thang')
  const tatCa = pham === 'tat_ca'

  const { data, isPending: isLoading, error } = useQuery({
    queryKey: ['dashboard', user.id, ky.thang, ky.nam, pham],
    queryFn: () =>
      rpc('dashboard', {
        p_actor_id: user.id,
        // Vẫn gửi tháng/năm kể cả khi xem tất cả: báo cáo tháng gắn với đúng
        // một kỳ nên server cần biết lấy kỳ nào cho hai thẻ đó.
        p_thang: ky.thang,
        p_nam: ky.nam,
        p_tat_ca: tatCa,
      }),
    // Số liệu do người dùng khác nhập (khoa khác nộp báo cáo, phiếu giám sát
    // mới…) cũng phải tự lên: tải lại định kỳ khi tab đang mở và ngay khi
    // người dùng quay lại tab. Tải nền giữ nguyên số đang hiện, không nháy.
    staleTime: 0,
    refetchInterval: 30_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
  })

  if (isLoading) return <Loading />
  if (error) return <ErrorBox error={error} />

  const d = data || {}
  const gs = d.giam_sat || {}
  const vst = d.ve_sinh_tay || {}
  const bc = d.bao_cao || {}
  // Báo cáo ngày chưa có module nhập liệu; thẻ đứng sẵn, RPC trả 'bao_cao_ngay'
  // là số liệu tự lên, không phải sửa lại giao diện.
  const bcNgay = d.bao_cao_ngay || null
  const bcNgayTong = Number(bcNgay?.tong_don_vi ?? bc.tong_don_vi ?? 0)
  const bcNgayNop = Number(bcNgay?.da_nop ?? 0)
  // Ngày nghỉ / lễ thì thiếu báo cáo là chuyện bình thường, đừng báo động đỏ
  const phaiBaoCaoHomNay = bcNgay?.la_ngay_bao_cao !== false
  const ns = d.nhan_su || {}
  const nguong = Number(d.nguong_dat ?? 90)

  // ── Số liệu nhân lực (RPC `dashboard` trả về, chỉ tính người đang làm việc) ──
  const tongNS = Number(ns.tong ?? 0)
  const gt = ns.gioi_tinh || {}
  const loai = ns.loai || {}
  const doiTuong = ns.doi_tuong || {}
  const cchn = ns.cchn || {}
  const cchnDaCo = Number(cchn.da_co ?? 0)
  const cchnCanhBao = Number(cchn.sap_het ?? 0) + Number(cchn.het_han ?? 0)
  const ngayCanhBaoCCHN = Number(cchn.so_ngay_canh_bao ?? 90)

  // Bỏ nhóm "Chưa ghi" khi không có ai, để biểu đồ khỏi thừa cột trống.
  const boRong = (ds) => ds.filter((r, i) => i < ds.length - 1 || Number(r.gia_tri) > 0)

  const dsGioiTinh = boRong([
    { nhan: 'Nam', gia_tri: Number(gt.nam ?? 0) },
    { nhan: 'Nữ', gia_tri: Number(gt.nu ?? 0) },
    { nhan: 'Chưa ghi', gia_tri: Number(gt.khac ?? 0) },
  ])
  const dsTrinhDo = boRong([
    ...Object.entries(TRINH_DO).map(([k, v]) => ({ nhan: v, gia_tri: Number(ns.theo_trinh_do?.[k] ?? 0) })),
    { nhan: 'Chưa ghi', gia_tri: Number(ns.theo_trinh_do?.khac ?? 0) },
  ])
  const dsCCHN = [
    { nhan: 'Đã có CCHN', gia_tri: cchnDaCo },
    { nhan: 'Chưa có', gia_tri: Number(cchn.chua_co ?? 0) },
  ]
  const dsLoai = boRong([
    { nhan: 'Chính thức', gia_tri: Number(loai.chinh_thuc ?? 0) },
    { nhan: 'Học việc', gia_tri: Number(loai.hoc_viec ?? 0) },
    { nhan: 'Thử việc', gia_tri: Number(loai.thu_viec ?? 0) },
    { nhan: 'Chưa ghi', gia_tri: Number(loai.khac ?? 0) },
  ])
  const dsDoiTuong = boRong([
    { nhan: 'Quân', gia_tri: Number(doiTuong.quan ?? 0) },
    { nhan: 'LĐHĐ', gia_tri: Number(doiTuong.ldhd ?? 0) },
    { nhan: 'Chưa ghi', gia_tri: Number(doiTuong.khac ?? 0) },
  ])

  // Dữ liệu biểu đồ do RPC `dashboard` trả về (worker/rpc/dashboard.js); chưa có thì để rỗng.
  // Mốc thời gian do server quyết: xem 1 tháng -> theo tuần, xem nhiều kỳ -> theo tháng.
  // Đọc `tat_ca_ky` của chính phản hồi (không phải state) để nhãn luôn khớp dữ liệu đang vẽ.
  const xhTheoThang = Boolean(d.tat_ca_ky)
  const mocXuHuong = xhTheoThang ? 'tháng' : 'tuần'
  const xuHuong = (d.xu_huong_tuan || []).map((t) => ({
    nhan: t.nhan || `Tuần ${t.tuan}`,
    ti_le: t.ti_le,
    vst_ti_le: t.vst_ti_le ?? null,
  }))
  const phanLoai = (d.phan_loai_giam_sat || []).map((r) => ({
    nhan: r.nhan === 'Khac' ? 'Khác' : r.nhan,
    gia_tri: r.gia_tri,
  }))

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Tổng quan</h1>
          <p>
            {laDDTruong
              ? `Phạm vi: ${user.ten_don_vi || 'đơn vị của bạn'}`
              : 'Phạm vi: toàn viện'}{' '}
            · {tatCa ? 'Tất cả các kỳ' : `Kỳ tháng ${ky.thang}/${ky.nam}`}
          </p>
        </div>
        <span className="spacer" />
        <div className="toolbar" style={{ margin: 0 }}>
          <div className="btn-row">
            <button
              className={`btn sm${tatCa ? ' primary' : ''}`}
              onClick={() => setPham('tat_ca')}
            >
              Tất cả
            </button>
            <button
              className={`btn sm${tatCa ? '' : ' primary'}`}
              onClick={() => setPham('thang')}
            >
              Theo tháng - năm
            </button>
          </div>
          {!tatCa && <ChonKy thang={ky.thang} nam={ky.nam} onChange={setKy} />}
        </div>
      </div>

      {/* ── Thẻ số liệu trong kỳ (nhân lực nằm ở mục riêng bên dưới) ── */}
      <div className={`grid ${AN_BAO_CAO_NGAY_THANG ? 'c2' : 'c4'} mb`}>
        <Stat
          icon={ClipboardCheck}
          label={tatCa ? 'Tỉ lệ đạt giám sát (tất cả)' : 'Tỉ lệ đạt giám sát trong kỳ'}
          value={gs.ti_le_dat === null || gs.ti_le_dat === undefined ? '—' : phanTram(gs.ti_le_dat)}
          sub={`${so(gs.tong_so ?? 0)} phiếu · ngưỡng đạt ${nguong}%`}
          tone={gs.ti_le_dat >= nguong ? 'ok' : gs.ti_le_dat === null ? '' : 'warn'}
        />
        {!AN_BAO_CAO_NGAY_THANG && (<>
        <Stat
          icon={CalendarCheck}
          label="Đơn vị đã nộp báo cáo ngày"
          value={`${so(bcNgayNop)}/${so(bcNgayTong)}`}
          sub={
            !bcNgay
              ? 'Chưa có số liệu báo cáo ngày'
              : !phaiBaoCaoHomNay
                ? `Ngày ${ngay(new Date())} · Không phải ngày báo cáo`
                : `Ngày ${ngay(new Date())} · Chưa nộp: ${so(bcNgayTong - bcNgayNop)}`
          }
          tone={!bcNgay || !phaiBaoCaoHomNay ? '' : bcNgayNop < bcNgayTong ? 'warn' : 'ok'}
        />
        <Stat
          icon={Send}
          label={`Đơn vị đã nộp báo cáo tháng ${ky.thang}/${ky.nam}`}
          value={`${so(bc.da_nop ?? 0)}/${so(bc.tong_don_vi ?? 0)}`}
          sub={`Đã duyệt: ${so(bc.da_duyet ?? 0)} · Chưa nộp: ${so(bc.chua_nop ?? 0)}`}
          tone={bc.chua_nop > 0 ? 'warn' : 'ok'}
        />
        </>)}
        <Stat
          icon={FileText}
          label={tatCa ? 'Văn bản trong kho' : 'Văn bản cập nhật trong tháng'}
          value={so(d.van_ban_trong_thang ?? 0)}
          sub="Kho văn bản toàn viện"
          tone="info"
        />
      </div>

      {/* ── Thống kê nhân lực ── */}
      <div className="page-head" style={{ marginBottom: 11 }}>
        <div>
          <h2 style={{ fontSize: 17 }}>Thống kê nhân lực</h2>
          <p>
            Tính trên {so(tongNS)} nhân viên đang làm việc
            {laDDTruong ? ` của ${user.ten_don_vi || 'đơn vị'}` : ' toàn viện'} — không phụ thuộc kỳ
            báo cáo
          </p>
        </div>
      </div>

      <div className="grid c4 mb">
        <Stat icon={Users} label="Tổng số nhân viên" value={so(tongNS)} tone="brand"
          sub={`Nam ${so(gt.nam ?? 0)} · Nữ ${so(gt.nu ?? 0)}`} />
        <Stat
          icon={IdCard}
          label="Đã có chứng chỉ hành nghề"
          value={tongNS ? phanTram((cchnDaCo / tongNS) * 100) : '—'}
          sub={`Đã có ${so(cchnDaCo)} · Chưa có ${so(cchn.chua_co ?? 0)}`}
          tone={cchn.chua_co > 0 ? 'warn' : 'ok'}
        />
        <Stat
          icon={AlertTriangle}
          label="CCHN sắp / đã hết hạn"
          value={so(cchnCanhBao)}
          sub={`Sắp hết hạn trong ${ngayCanhBaoCCHN} ngày: ${so(cchn.sap_het ?? 0)} · Đã hết hạn: ${so(cchn.het_han ?? 0)}`}
          tone={cchn.het_han > 0 ? 'danger' : cchnCanhBao > 0 ? 'warn' : 'ok'}
        />
        <Stat
          icon={UserCheck}
          label="Nhân viên chính thức"
          value={so(loai.chinh_thuc ?? 0)}
          sub={`Học việc ${so(loai.hoc_viec ?? 0)} · Thử việc ${so(loai.thu_viec ?? 0)}`}
          tone="info"
        />
      </div>

      <div className="grid c3 mb">
        <Card title="Cơ cấu giới tính" icon={Users}>
          <BieuDoTron data={dsGioiTinh} nhanTam="Nhân viên" />
        </Card>
        <Card title="Chứng chỉ hành nghề" icon={IdCard}>
          <BieuDoTron data={dsCCHN} nhanTam="Nhân viên" />
        </Card>
        <Card title="Đối tượng" icon={Briefcase}>
          <BieuDoTron data={dsDoiTuong} nhanTam="Nhân viên" />
        </Card>
      </div>

      <div className="grid c2 mb">
        <Card title="Trình độ chuyên môn" icon={GraduationCap}>
          <BieuDoTron data={dsTrinhDo} nhanTam="Nhân viên" />
        </Card>
        <Card title="Loại nhân sự" icon={UserCheck}>
          <BieuDoTron data={dsLoai} nhanTam="Nhân viên" />
        </Card>
      </div>

      {/* ── Biểu đồ giám sát ── */}
      <div className="grid chart2 mb">
        <Card title={`Biểu đồ giám sát (tỉ lệ theo ${mocXuHuong})`} icon={LineChart}>
          <BieuDoDuong
            data={xuHuong}
            nguong={nguong}
            duong={[
              { khoa: 'ti_le', nhan: 'Giám sát quy trình (tỉ lệ đạt)', mau: 'var(--c1)' },
              { khoa: 'vst_ti_le', nhan: 'Vệ sinh tay (tỉ lệ tuân thủ)', mau: 'var(--c2)' },
            ]}
          />
        </Card>

        <Card title="Phân loại giám sát" icon={PieChart}>
          <BieuDoTron data={phanLoai} nhanTam="Tổng phiếu" />
        </Card>
      </div>

      {/* ── Giám sát 2 cấp ── */}
      <div className={`grid ${AN_BAO_CAO_NGAY_THANG ? '' : 'c2'} mb`}>
        <Card title="Giám sát theo cấp" icon={ClipboardCheck}>
          {!gs.theo_cap?.length ? (
            <Empty text={tatCa ? 'Chưa có phiếu giám sát nào' : 'Chưa có phiếu giám sát nào trong kỳ'} />
          ) : (
            <table className="tbl">
              <thead>
                <tr>
                  <th>Cấp giám sát</th>
                  <th className="num">Số phiếu</th>
                  <th style={{ width: '45%' }}>Tỉ lệ đạt</th>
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
                      <TiLeBar value={c.ti_le_dat} nguong={nguong} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <p className="small muted mt" style={{ margin: '10px 0 0' }}>
            So sánh “khoa tự chấm” với “Phòng ĐD chấm” trên cùng thư viện quy trình.
          </p>
        </Card>

        {!AN_BAO_CAO_NGAY_THANG && (
        <Card
          title={`Tình hình báo cáo tháng ${ky.thang}/${ky.nam}`}
          icon={Send}
          actions={
            <Link className="btn sm" to="/bao-cao">
              Mở module
            </Link>
          }
        >
          <div className="grid c3" style={{ gap: 10 }}>
            <Stat label="Đã duyệt" value={so(bc.da_duyet ?? 0)} tone="ok" />
            <Stat label="Đã nộp, chờ duyệt" value={so((bc.da_nop ?? 0) - (bc.da_duyet ?? 0))} tone="warn" />
            <Stat label="Chưa nộp" value={so(bc.chua_nop ?? 0)} tone={bc.chua_nop ? 'danger' : ''} />
          </div>
        </Card>
        )}
      </div>

      {/* ── Giám sát tuân thủ vệ sinh tay ── */}
      <div className="page-head" style={{ marginBottom: 11 }}>
        <div>
          <h2 style={{ fontSize: 17 }}>Giám sát tuân thủ vệ sinh tay</h2>
          <p>
            {tatCa ? 'Tất cả các kỳ' : `Kỳ tháng ${ky.thang}/${ky.nam}`} · Tỉ lệ tuân thủ = số cơ hội
            đạt / tổng số cơ hội
          </p>
        </div>
        <span className="spacer" />
        <Link className="btn sm" to="/giam-sat?loai=co_hoi_vst">
          Mở module
        </Link>
      </div>

      <div className="grid c4 mb">
        <Stat
          icon={Droplets}
          label="Tỉ lệ tuân thủ vệ sinh tay"
          value={vst.ti_le_tuan_thu === null || vst.ti_le_tuan_thu === undefined ? '—' : phanTram(vst.ti_le_tuan_thu)}
          sub={`${so(vst.tong_so ?? 0)} phiếu · ngưỡng đạt ${nguong}%`}
          tone={vst.ti_le_tuan_thu === null || vst.ti_le_tuan_thu === undefined ? '' : vst.ti_le_tuan_thu >= nguong ? 'ok' : 'warn'}
        />
        <Stat label="Tổng số cơ hội" value={so(vst.co_hoi ?? 0)} tone="info" />
        <Stat label="Số cơ hội đạt" value={so(vst.dat ?? 0)} tone="ok" />
        <Stat label="Tổng số phiếu" value={so(vst.tong_so ?? 0)} tone="brand" />
      </div>

      <Card title="Tuân thủ vệ sinh tay theo cấp" icon={Droplets} className="mb">
        {!vst.theo_cap?.length ? (
          <Empty text={tatCa ? 'Chưa có phiếu vệ sinh tay nào' : 'Chưa có phiếu vệ sinh tay nào trong kỳ'} />
        ) : (
          <div className="table-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Cấp giám sát</th>
                  <th className="num">Số phiếu</th>
                  <th className="num">Cơ hội</th>
                  <th style={{ width: '40%' }}>Tỉ lệ tuân thủ</th>
                </tr>
              </thead>
              <tbody>
                {vst.theo_cap.map((c) => (
                  <tr key={c.cap_giam_sat}>
                    <td>
                      <Badge tone={MAU_CAP_GIAM_SAT[c.cap_giam_sat] || 'info'}>
                        {CAP_GIAM_SAT[c.cap_giam_sat]}
                      </Badge>
                    </td>
                    <td className="num">{so(c.so_phieu)}</td>
                    <td className="num">{so(c.co_hoi)}</td>
                    <td>
                      <TiLeBar value={c.ti_le_tuan_thu} nguong={nguong} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* ── Cảnh báo ── */}
      <div className={`grid ${AN_BAO_CAO_NGAY_THANG ? 'c3' : 'c4'}`}>
        <Card title="CCHN sắp/đã hết hạn" icon={IdCard}>
          {!d.cb_cchn?.length ? (
            <Empty text="Không có cảnh báo" />
          ) : (
            <div className="table-wrap" style={{ maxHeight: 300, overflowY: 'auto' }}>
              <table className="tbl">
                <tbody>
                  {d.cb_cchn.map((n, i) => (
                    <tr key={i}>
                      <td>
                        <b>{n.ho_ten}</b>
                        <div className="small muted">{n.ten_don_vi}</div>
                      </td>
                      <td className="nowrap" style={{ textAlign: 'right' }}>
                        <div className="small">{ngay(n.han_cchn)}</div>
                        <Badge tone={n.con_lai < 0 ? 'danger' : n.con_lai <= 30 ? 'warn' : 'info'}>
                          {n.con_lai < 0 ? `Quá ${-n.con_lai} ngày` : `Còn ${n.con_lai} ngày`}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        {!AN_BAO_CAO_NGAY_THANG && (
        <Card title="Đơn vị chưa nộp báo cáo" icon={AlertTriangle}>
          {!d.cb_chua_nop?.length ? (
            <Empty text="Tất cả đơn vị đã nộp" />
          ) : (
            <div className="table-wrap" style={{ maxHeight: 300, overflowY: 'auto' }}>
              <table className="tbl">
                <tbody>
                  {d.cb_chua_nop.map((u, i) => (
                    <tr key={i}>
                      <td>
                        <Building2 size={13} style={{ verticalAlign: -2, marginRight: 5, opacity: .6 }} />
                        {u.ten}
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <Badge tone={MAU_TRANG_THAI_BAO_CAO[u.trang_thai]}>
                          {TRANG_THAI_BAO_CAO[u.trang_thai]}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
        )}

        <Card title="Hợp đồng · học việc · thử việc" icon={CalendarClock}>
          {!d.cb_hop_dong?.length ? (
            <Empty text="Không có mốc nào sắp hết" />
          ) : (
            <div className="table-wrap" style={{ maxHeight: 300, overflowY: 'auto' }}>
              <table className="tbl">
                <tbody>
                  {d.cb_hop_dong.map((n, i) => (
                    <tr key={i}>
                      <td>
                        <b>{n.ho_ten}</b>
                        <div className="small muted">
                          {n.nhan} · {n.ten_don_vi}
                        </div>
                      </td>
                      <td className="nowrap" style={{ textAlign: 'right' }}>
                        <div className="small">{ngay(n.ngay_het)}</div>
                        <Badge tone={n.con_lai < 0 ? 'danger' : n.con_lai <= 15 ? 'warn' : 'info'}>
                          {n.con_lai < 0 ? `Quá ${-n.con_lai} ngày` : `Còn ${n.con_lai} ngày`}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card title={`Tỉ lệ đạt dưới ${nguong}%`} icon={TrendingDown}>
          {!d.cb_ti_le_thap?.length ? (
            <Empty text="Không có quy trình nào dưới ngưỡng" />
          ) : (
            <div className="table-wrap" style={{ maxHeight: 300, overflowY: 'auto' }}>
              <table className="tbl">
                <tbody>
                  {d.cb_ti_le_thap.map((r, i) => (
                    <tr key={i}>
                      <td>
                        <b className="small">{r.ten_quy_trinh}</b>
                        <div className="small muted">
                          {r.ten_don_vi} · {r.so_phieu} phiếu
                        </div>
                      </td>
                      <td style={{ width: 110 }}>
                        <TiLeBar value={r.ti_le_dat} nguong={nguong} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    </>
  )
}
