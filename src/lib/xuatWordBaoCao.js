// src/lib/xuatWordBaoCao.js
// Xuất báo cáo tháng ra Word (.docx) đúng mẫu báo cáo công tác điều dưỡng của
// khoa gửi Phòng Điều dưỡng. Hai mẫu: khối lâm sàng (Bảng A, C6, TT 31) và khối
// cận lâm sàng (`laCls` — bảng DVKT thực hiện / từ chối tổng hợp từ báo cáo ngày). Dùng thư viện `docx` (nạp động để
// không phình bundle). Phần số liệu tính được thì điền sẵn, phần tường thuật để
// trống theo mẫu cho khoa điền tay.
import { diem, so } from './format'
import { DOI_TUONG_THU_DUNG, congTang, congGiam } from '../../chung/thu-dung.js'
import { tenBenhVien } from './thongTin'

const FONT = 'Times New Roman'
const SZ = 26 // 13pt (nửa điểm)

/** Bảng A: chỉ số chuyên môn khối lâm sàng (mã cột số để trống cho khoa điền). */
export const BANG_A = [
  ['Người bệnh được lựa chọn, triển khai mô hình chăm sóc theo đội/nhóm', 'Bệnh án', '≥ 90%'],
  ['Thực hiện đầy đủ quy trình điều dưỡng (nhận định – chẩn đoán ĐD – can thiệp – đánh giá)', 'Ca', '≥ 95%'],
  ['Thực hiện kỹ thuật xâm lấn (đặt kim luồn, sonde dạ dày, sonde tiểu…) đúng quy trình', 'Ca', '100%'],
  ['Ghi chép đầy đủ ngày/giờ đặt và rút dụng cụ xâm lấn trên HSBA', 'Bệnh án', '100%'],
  ['Ký nhận phiếu công khai thuốc hằng ngày tại giường', 'Phiếu', '100%'],
  ['Tuân thủ quy trình nhận diện người bệnh bằng vòng định danh (2 thông tin)', 'Người bệnh', '100%'],
  ['Đánh giá và can thiệp phòng ngừa té ngã, loét tỳ đè đúng thời hạn', 'Người bệnh', '≥ 95%'],
  ['Báo cáo sự cố y khoa tự nguyện (phân loại NC0–NC3 theo TT 43/2018/TT-BYT)', 'Vụ việc', '100% được báo cáo'],
  ['Tuân thủ 5 đúng trong sử dụng thuốc cho người bệnh', 'Lần dùng', '100%'],
  ['Thực hiện 5S tại xe tiêm, tủ thuốc và kho VTYT/thuốc', 'Khoa/Phòng', 'Đạt 100%'],
]

export const C6 = [
  ['C6.1', 'Hệ thống quản lý điều dưỡng được thiết lập đầy đủ và hoạt động hiệu quả'],
  ['C6.2', 'Người bệnh được tư vấn, giáo dục sức khỏe khi điều trị và trước khi ra viện'],
  ['C6.3', 'Người bệnh được theo dõi, chăm sóc phù hợp với tình trạng bệnh và phân cấp chăm sóc'],
]

/** Cấp trình độ cho bảng cơ cấu nhân lực (khớp mẫu). */
const CAP_TD = [
  ['SDH', 'Sau ĐH'],
  ['DH', 'Đại học'],
  ['CD', 'Cao đẳng'],
  ['TC', 'Trung cấp'],
  ['SC', 'Sơ cấp'],
]

/**
 * Dựng đối tượng Document (tách riêng để test được ở Node). `D` là module `docx`
 * đã nạp. Không đụng tới DOM nên chạy được cả ngoài trình duyệt.
 */
export function taoTaiLieuBaoCao(data, D) {
  const {
    Document, Paragraph, TextRun, Table, TableRow, TableCell,
    WidthType, AlignmentType, BorderStyle, VerticalAlign,
  } = D

  const {
    tenDonVi = '', thang, nam, coCau = null, chiSo = [], thNgay = null, ghiChu = '', noiDung = {},
    laCls = false, thCls = null,
  } = data
  const ND = noiDung || {}
  const DOTS = '.............................................................................'
  // Giá trị đã nhập thì in, chưa có thì để chấm cho khoa điền tay.
  const v = (x, blank = DOTS) => (x === undefined || x === null || String(x).trim() === '' ? blank : String(x))
  const pct = (x) => (x === undefined || x === null || String(x).trim() === '' ? '……' : `${x} %`)

  // ── tiện ích dựng đoạn / ô ──────────────────────────────────────────────
  const run = (text, o = {}) => new TextRun({ text, font: FONT, size: SZ, ...o })
  const P = (children, o = {}) =>
    new Paragraph({
      children: Array.isArray(children) ? children : [run(String(children ?? ''))],
      spacing: { after: 60, line: 288 },
      ...o,
    })
  const heading = (t) => P([run(t, { bold: true })], { spacing: { before: 120, after: 60 } })
  const NoBorder = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' }
  const noBorders = { top: NoBorder, bottom: NoBorder, left: NoBorder, right: NoBorder }

  const cell = (children, o = {}) =>
    new TableCell({
      children: (Array.isArray(children) ? children : [children]).map((c) =>
        typeof c === 'string' ? P([run(c, o.run || {})], { alignment: o.align, spacing: { after: 0, line: 264 } }) : c,
      ),
      verticalAlign: VerticalAlign.CENTER,
      margins: { top: 40, bottom: 40, left: 60, right: 60 },
      ...(o.width ? { width: { size: o.width, type: WidthType.PERCENTAGE } } : {}),
      ...(o.borders ? { borders: o.borders } : {}),
      ...(o.shading ? { shading: o.shading } : {}),
      ...(o.span ? { columnSpan: o.span } : {}),
      ...(o.rowSpan ? { rowSpan: o.rowSpan } : {}),
    })
  const th = (t, o = {}) => cell(t, { align: AlignmentType.CENTER, run: { bold: true }, ...o })

  const tbl = (rows) =>
    new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows })

  const chiSoTheoMa = Object.fromEntries(chiSo.map((c) => [c.ma, c]))
  const gt = (ma) => {
    const c = chiSoTheoMa[ma]
    if (!c) return ''
    const v = c.gia_tri
    return v === null || v === undefined || v === '' ? '' : String(v)
  }

  // ── 1) Khối tiêu đề (quốc hiệu) ──────────────────────────────────────────
  const ngayXuat = new Date()
  const dòngHead = tbl([
    new TableRow({
      children: [
        cell([
          P([run(tenBenhVien().toUpperCase(), { bold: true })], { alignment: AlignmentType.CENTER, spacing: { after: 0 } }),
          P([run(`KHOA ${tenDonVi.toUpperCase()}`, { bold: true })], { alignment: AlignmentType.CENTER, spacing: { after: 0 } }),
          P([run('Số:      /BC-ĐD')], { alignment: AlignmentType.CENTER, spacing: { after: 0 } }),
        ], { width: 45, borders: noBorders }),
        cell([
          P([run('CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM', { bold: true })], { alignment: AlignmentType.CENTER, spacing: { after: 0 } }),
          P([run('Độc lập - Tự do - Hạnh phúc', { bold: true })], { alignment: AlignmentType.CENTER, spacing: { after: 0 } }),
          P([run('———————', {})], { alignment: AlignmentType.CENTER, spacing: { after: 0 } }),
          P([run(`Hà Nội, ngày ${ngayXuat.getDate()} tháng ${ngayXuat.getMonth() + 1} năm ${ngayXuat.getFullYear()}`, { italics: true })], { alignment: AlignmentType.CENTER, spacing: { after: 0 } }),
        ], { width: 55, borders: noBorders }),
      ],
    }),
  ])

  const tieuDe = laCls
    ? [
        P([run('BÁO CÁO CÔNG TÁC THÁNG', { bold: true, size: 30 })], { alignment: AlignmentType.CENTER, spacing: { before: 160, after: 0 } }),
        P([run(`(${thang}/${nam})`, { bold: true })], { alignment: AlignmentType.CENTER, spacing: { after: 160 } }),
      ]
    : [
        P([run('BÁO CÁO CÔNG TÁC ĐIỀU DƯỠNG', { bold: true, size: 30 })], { alignment: AlignmentType.CENTER, spacing: { before: 160, after: 0 } }),
        P([run(`THÁNG ${thang}/${nam}`, { bold: true, size: 30 })], { alignment: AlignmentType.CENTER, spacing: { after: 160 } }),
      ]

  // ── I. ĐẶC ĐIỂM TÌNH HÌNH ────────────────────────────────────────────────
  const ddt = ND.ddt || {}
  const bd = ND.bien_dong || {}
  const mucI = [
    heading('I. ĐẶC ĐIỂM TÌNH HÌNH'),
    P(`- Thuận lợi: ${v(ND.thuan_loi)}`),
    P(`- Khó khăn: ${v(ghiChu)}`),
    P([run('1. Tình hình điều dưỡng trưởng / hành chính trưởng / KTV trưởng đơn vị:', { bold: true })]),
    P(`- Họ và tên: ${v(ddt.ho_ten, '……………')}      - Năm sinh: ${v(ddt.nam_sinh, '……………')}      - Giới tính: ${v(ddt.gioi_tinh, '……')}`),
    P(`- Cấp bậc/Chức vụ: ${v(ddt.cap_bac_chuc_vu, '……………')}      - Số điện thoại: ${v(ddt.so_dien_thoai, '……………')}`),
    P(`- Trình độ chuyên môn: ${v(ddt.trinh_do, '……………')}`),
    P(`- Chứng chỉ quản lý điều dưỡng: ${v(ddt.chung_chi_qldd, '……………')}`),
    P([run('2. Cơ cấu nhân lực, trình độ Điều dưỡng, Hộ sinh, Kỹ thuật viên đơn vị:', { bold: true })]),
    bangNhanLuc(),
    ...(laCls
      ? [P([run(`- Tổng số bác sĩ tại đơn vị: ${v(ND.tong_bac_si, '……')}      → Tỷ lệ KTV/Bác sĩ: `, {}),
          run(tiLeKtvBs(), { bold: true })])]
      : [
          P([run('- Tổng số giường bệnh kế hoạch: ', {}), run(coCau ? so(coCau.giuong_ke_hoach) : '……', { bold: true }),
            run('    → Tỷ lệ Điều dưỡng/giường bệnh: ', {}), run(tiLeDdGiuong(), { bold: true })]),
          P(`- Tổng số bác sĩ tại đơn vị: ${v(ND.tong_bac_si, '……')}      → Tỷ lệ Điều dưỡng/Bác sĩ: ……`),
        ]),
    P(`- Biến động nhân lực trong ${laCls ? 'tháng' : 'kỳ'}: Tuyển mới ${v(bd.tuyen_moi, '……')} người; Nghỉ/chuyển ${v(bd.nghi_chuyen, '……')} người; Nghỉ thai sản/dài hạn ${v(bd.thai_san, '……')} người.`),
  ]

  function tiLeKtvBs() {
    const bs = Number(ND.tong_bac_si)
    const tong = (coCau?.tong || 0) + (coCau?.tong_phu || 0)
    if (!bs || !tong) return '……'
    return diem(Math.round((tong / bs) * 100) / 100)
  }

  function tiLeDdGiuong() {
    if (!coCau || !coCau.giuong_ke_hoach) return '……'
    return `${diem(Math.round((coCau.tong / coCau.giuong_ke_hoach) * 100) / 100)} ĐD/giường`
  }

  // Bảng cơ cấu nhân lực (khớp mẫu: trình độ × giới tính).
  function bangNhanLuc() {
    const head1 = new TableRow({
      tableHeader: true,
      children: [
        th('Chức danh', { rowSpan: 2, width: 20 }),
        ...CAP_TD.map(([, ten]) => th(ten, { span: 2 })),
        th('Cộng', { rowSpan: 2 }),
      ],
    })
    const head2 = new TableRow({
      tableHeader: true,
      children: CAP_TD.flatMap(() => [th('Nam'), th('Nữ')]),
    })
    const o = (v) => cell(v ? so(v) : '', { align: AlignmentType.CENTER })
    const rowDD = () => {
      let tong = 0
      const cells = [cell('Điều dưỡng, Hộ sinh, KTV')]
      for (const [ma] of CAP_TD) {
        const t = coCau?.theo?.[ma] || { nam: 0, nu: 0 }
        tong += (t.nam || 0) + (t.nu || 0)
        cells.push(o(t.nam), o(t.nu))
      }
      cells.push(cell(tong ? so(tong) : '', { align: AlignmentType.CENTER, run: { bold: true } }))
      return new TableRow({ children: cells })
    }
    const rowYS = () => {
      let tong = 0
      const cells = [cell(laCls ? 'Y sĩ/ĐD làm KTV' : 'Y sĩ làm ĐD')]
      for (const [ma] of CAP_TD) {
        const t = coCau?.theo_phu?.[ma] || { nam: 0, nu: 0 }
        tong += (t.nam || 0) + (t.nu || 0)
        cells.push(o(t.nam), o(t.nu))
      }
      cells.push(cell(tong ? so(tong) : '', { align: AlignmentType.CENTER, run: { bold: true } }))
      return new TableRow({ children: cells })
    }
    const rowCong = () => {
      const cells = [cell('Cộng', { run: { bold: true } })]
      let tong = 0
      for (const [ma] of CAP_TD) {
        const a = coCau?.theo?.[ma] || { nam: 0, nu: 0 }
        const b = coCau?.theo_phu?.[ma] || { nam: 0, nu: 0 }
        const t = { nam: (a.nam || 0) + (b.nam || 0), nu: (a.nu || 0) + (b.nu || 0) }
        tong += t.nam + t.nu
        cells.push(cell(t.nam ? so(t.nam) : '', { align: AlignmentType.CENTER, run: { bold: true } }),
          cell(t.nu ? so(t.nu) : '', { align: AlignmentType.CENTER, run: { bold: true } }))
      }
      cells.push(cell(tong ? so(tong) : '', { align: AlignmentType.CENTER, run: { bold: true } }))
      return new TableRow({ children: cells })
    }
    return tbl([head1, head2, rowDD(), rowYS(), rowCong()])
  }

  // ── II. KẾT QUẢ THỰC HIỆN NHIỆM VỤ ──────────────────────────────────────
  const dt = ND.dao_tao || {}
  const m4 = ND.muc2_4 || {}
  const mucII = laCls ? mucIICls() : [
    heading('II. KẾT QUẢ THỰC HIỆN NHIỆM VỤ TRONG KỲ'),
    P([run('1. Công tác sẵn sàng chiến đấu, phòng chống dịch và nhiệm vụ đột xuất:', { bold: true })]),
    P(v(ND.muc2_1)),
    P([run('2. Công tác tham mưu, quản lý, đào tạo, huấn luyện chuyên môn:', { bold: true })]),
    P(`- Số lớp tham gia/tổ chức: ${v(dt.so_lop, '……')} lớp;  Số học viên đạt chuẩn: ${v(dt.hoc_vien_dat, '……')} người.`),
    P(v(ND.muc2_2)),
    P([run('3. Công tác nghiên cứu khoa học, cải tiến kỹ thuật chăm sóc:', { bold: true })]),
    P(v(ND.muc2_3)),
    P([run('4. Hoạt động chuyên môn chăm sóc người bệnh (theo TT 31/2021/TT-BYT):', { bold: true })]),
    P([run('- Phân cấp chăm sóc trong kỳ:  Cấp I: ', {}), run(gt('CS03') || '……', { bold: true }),
      run('   Cấp II: ', {}), run(gt('CS04') || '……', { bold: true }),
      run('   Cấp III: ', {}), run(gt('CS05') || '……', { bold: true }), run(' (người-ngày).', {})]),
    P(`- Tỷ lệ người bệnh được nhận định lâm sàng và phân cấp chăm sóc trong 24 giờ đầu: ${pct(m4.ti_le_24h)}.`),
    P(`- Ghi chép hồ sơ bệnh án điện tử, ký số phiếu chăm sóc đầy đủ, đúng thời gian: ${pct(m4.ti_le_hsba)}.`),
    P(`- Tuân thủ bàn giao theo SBAR: ${pct(m4.ti_le_sbar)}.`),
    P(`- Đánh giá té ngã, loét tỳ đè, VTE khi nhập viện: ${pct(m4.ti_le_danhgia)}.`),
    P([run('5. Bảng A - Chỉ số chuyên môn khối lâm sàng:', { bold: true })]),
    bangA(),
    P([run('6. Đánh giá chất lượng công tác điều dưỡng theo Bộ tiêu chí CLBV (Mục C6):', { bold: true })]),
    bangC6(),
  ]

  // Mục II khối CLS: 1–3 như lâm sàng, 4–5 là bảng DVKT tổng hợp từ báo cáo ngày.
  function mucIICls() {
    const c = thCls || {}
    const th = c.thuc_hien || []
    const tc = c.tu_choi || []
    return [
      heading('II. KẾT QUẢ THỰC HIỆN NHIỆM VỤ THÁNG TRƯỚC'),
      P([run('1. Công tác sẵn sàng chiến đấu, phòng chống dịch và nhiệm vụ đột xuất:', { bold: true })]),
      P(v(ND.muc2_1)),
      P([run('2. Công tác tham mưu, quản lý, đào tạo, huấn luyện chuyên môn:', { bold: true })]),
      P(`- Số lớp tham gia/tổ chức: ${v(dt.so_lop, '……')} lớp;  Số học viên đạt chuẩn: ${v(dt.hoc_vien_dat, '……')} người.`),
      ...(String(ND.muc2_2 ?? '').trim() ? [P(ND.muc2_2)] : []),
      P([run('3. Công tác nghiên cứu khoa học, cải tiến kỹ thuật chăm sóc:', { bold: true })]),
      ...String(ND.muc2_3 ?? '').split('\n').filter((x) => x.trim()).map((x) => P(x)),
      ...(String(ND.muc2_3 ?? '').trim() ? [] : [P(DOTS)]),
      P([run('4. Công tác chuyên môn:', { bold: true })]),
      P(c.so_ngay
        ? `- Tổng hợp từ ${c.so_ngay} báo cáo ngày; KTV làm việc trung bình ${diem(c.tb_lam_viec ?? 0)} người/ngày.`
        : c.tb_lam_viec != null && !Number.isNaN(c.tb_lam_viec)
          ? `- KTV làm việc trung bình ${diem(c.tb_lam_viec)} người/ngày.`
          : '- Chưa có báo cáo ngày trong tháng.'),
      bangDvkt(th, false),
      ...(String(ND.cls_chuyen_mon ?? '').trim() ? [P(ND.cls_chuyen_mon)] : []),
      P([run('5. Từ chối mẫu bệnh phẩm/Chỉ định DVKT:', { bold: true })]),
      bangDvkt(tc, true),
      ...(String(ND.cls_tu_choi ?? '').trim() ? [P(ND.cls_tu_choi)] : []),
    ]
  }

  function bangDvkt(ds, tuChoi) {
    const head = new TableRow({
      tableHeader: true,
      children: [
        th('TT', { width: 6 }), th('Dịch vụ kỹ thuật', { width: tuChoi ? 30 : 50 }),
        th('Nội trú', { width: 11 }), th('Ngoại trú', { width: 11 }), th('Cộng', { width: 10 }),
        ...(tuChoi ? [th('Khoa/Phòng chỉ định', { width: 16 }), th('Lý do từ chối', { width: 16 })] : []),
      ],
    })
    const c = (x) => cell(x ? so(x) : '0', { align: AlignmentType.CENTER })
    const rows = ds.map((d, i) => new TableRow({
      children: [
        cell(String(i + 1), { align: AlignmentType.CENTER }), cell(d.ten_dvkt || ''),
        c(d.noi_tru), c(d.ngoai_tru), c((d.noi_tru || 0) + (d.ngoai_tru || 0)),
        ...(tuChoi ? [cell(d.khoa_chi_dinh || ''), cell(d.ly_do || '')] : []),
      ],
    }))
    if (!ds.length) {
      rows.push(new TableRow({
        children: [cell('Không có', { span: tuChoi ? 7 : 5, align: AlignmentType.CENTER, run: { italics: true } })],
      }))
    }
    const noi = ds.reduce((t, d) => t + (d.noi_tru || 0), 0)
    const ngoai = ds.reduce((t, d) => t + (d.ngoai_tru || 0), 0)
    const b = (x) => cell(so(x), { align: AlignmentType.CENTER, run: { bold: true } })
    rows.push(new TableRow({
      children: [
        cell('Tổng', { span: 2, align: AlignmentType.CENTER, run: { bold: true } }),
        b(noi), b(ngoai), b(noi + ngoai),
        ...(tuChoi ? [cell(''), cell('')] : []),
      ],
    }))
    return tbl([head, ...rows])
  }

  function bangA() {
    const head = new TableRow({
      tableHeader: true,
      children: [
        th('TT', { width: 5 }), th('Chỉ số / Nội dung hoạt động', { width: 45 }),
        th('ĐVT', { width: 10 }), th('SL thực hiện', { width: 12 }),
        th('Số đạt', { width: 10 }), th('Tỷ lệ %', { width: 8 }), th('Ngưỡng', { width: 10 }),
      ],
    })
    const ba = ND.bang_a || []
    const cellNum = (x) => cell(x === undefined || x === null || String(x).trim() === '' ? '' : String(x), { align: AlignmentType.CENTER })
    const rows = BANG_A.map(([ten, dvt, nguong], i) => new TableRow({
      children: [
        cell(String(i + 1), { align: AlignmentType.CENTER }),
        cell(ten), cell(dvt, { align: AlignmentType.CENTER }),
        cellNum(ba[i]?.sl), cellNum(ba[i]?.dat),
        cellNum(ba[i]?.ty_le === undefined || ba[i]?.ty_le === '' ? '' : diem(ba[i].ty_le)),
        cell(nguong, { align: AlignmentType.CENTER }),
      ],
    }))
    return tbl([head, ...rows])
  }

  function bangC6() {
    const head = new TableRow({
      tableHeader: true,
      children: [th('TT', { width: 6 }), th('Tiêu chí', { width: 12 }), th('Nội dung', { width: 66 }), th('Tự chấm (1–5)', { width: 16 })],
    })
    const diemC6 = ND.c6 || []
    const rows = C6.map(([ma, noi], i) => new TableRow({
      children: [
        cell(String(i + 1), { align: AlignmentType.CENTER }), cell(ma, { align: AlignmentType.CENTER }), cell(noi),
        cell(diemC6[i] ? String(diemC6[i]) : '', { align: AlignmentType.CENTER }),
      ],
    }))
    return tbl([head, ...rows])
  }

  // ── Phụ lục: số liệu đã ghi nhận trên hệ thống ──────────────────────────
  const phuLuc = []
  const chiSoCoValue = chiSo.filter((c) => {
    const v = c.gia_tri
    return v !== null && v !== undefined && v !== ''
  })
  const coThNgay = thNgay && (thNgay.so_ngay || thNgay.da_sua)
  if (chiSoCoValue.length || coThNgay) {
    phuLuc.push(heading('PHỤ LỤC: SỐ LIỆU ĐÃ GHI NHẬN TRÊN HỆ THỐNG'))
    if (coThNgay) {
      const moDau = thNgay.so_ngay ? `Tổng hợp từ ${thNgay.so_ngay} báo cáo ngày trong kỳ` : 'Tổng hợp số liệu trong kỳ'
      phuLuc.push(P([run(`${moDau}${thNgay.da_sua ? ' (có hiệu chỉnh)' : ''}: `, { italics: true }),
        run(`số ngày điều trị ${so(thNgay.tong_bn_dieu_tri)}; CSC cấp I ${so(thNgay.tong_csc1)}, cấp II–III ${so(thNgay.tong_csc2_3)}; TB ${diem(thNgay.tb_bn_ngay)} NB/ngày; tỷ lệ sử dụng giường ${thNgay.ti_le_giuong === null ? '—' : diem(thNgay.ti_le_giuong) + '%'}.`)]))
    }
    if (thNgay?.thu_dung) {
      const hang = (ten, o) => new TableRow({
        children: [
          cell(ten), ...[o.dau, o.tang, o.giam, o.cuoi].map((v) => cell(so(v), { align: AlignmentType.CENTER })),
        ],
      })
      const dong = (d) => {
        const r = thNgay.thu_dung.find((x) => x.doi_tuong === d.ma)
        return { ten: d.ten, dau: r.so_cu, tang: congTang(r), giam: congGiam(r), cuoi: r.con_lai }
      }
      const noiTru = DOI_TUONG_THU_DUNG.filter((d) => d.noiTru).map(dong)
      const tong = (k) => noiTru.reduce((t, r) => t + r[k], 0)
      phuLuc.push(P([run('Thu dung người bệnh trong kỳ:', { italics: true })]))
      phuLuc.push(tbl([
        new TableRow({
          tableHeader: true,
          children: [
            th('Đối tượng', { width: 36 }), th('Đầu kỳ', { width: 16 }), th('Tăng', { width: 16 }),
            th('Giảm', { width: 16 }), th('Cuối kỳ', { width: 16 }),
          ],
        }),
        ...noiTru.map((r) => hang(r.ten, r)),
        hang('Cộng nội trú', { dau: tong('dau'), tang: tong('tang'), giam: tong('giam'), cuoi: tong('cuoi') }),
        ...DOI_TUONG_THU_DUNG.filter((d) => !d.noiTru).map(dong).map((r) => hang(r.ten, r)),
      ]))
    }
    if (chiSoCoValue.length) {
      const head = new TableRow({
        tableHeader: true,
        children: [th('Mã', { width: 12 }), th('Chỉ số', { width: 58 }), th('ĐVT', { width: 15 }), th('Giá trị', { width: 15 })],
      })
      const rows = chiSoCoValue.map((c) => new TableRow({
        children: [cell(c.ma || '', { align: AlignmentType.CENTER }), cell(c.ten || ''), cell(c.don_vi_tinh || '', { align: AlignmentType.CENTER }), cell(String(c.gia_tri), { align: AlignmentType.CENTER })],
      }))
      phuLuc.push(tbl([head, ...rows]))
    }
  }

  // ── III / IV / V + ký ────────────────────────────────────────────────────
  const dg = ND.danh_gia || {}
  const cuoi = [
    heading('III. ĐÁNH GIÁ CHUNG'),
    P(`1. Ưu điểm nổi bật: ${v(dg.uu_diem)}`),
    P(`2. Tồn tại, hạn chế: ${v(dg.ton_tai)}`),
    P(`3. Nguyên nhân của tồn tại, hạn chế:`),
    P(`- Chủ quan: ${v(dg.nguyen_nhan_cq)}`),
    P(`- Khách quan: ${v(dg.nguyen_nhan_kq)}`),
    P(`4. Bài học kinh nghiệm: ${v(dg.bai_hoc)}`),
    heading(`IV. PHƯƠNG HƯỚNG NHIỆM VỤ TRỌNG TÂM ${laCls ? 'THÁNG' : 'KỲ'} TIẾP THEO`),
    P(v(ND.phuong_huong)),
    heading('V. KIẾN NGHỊ, ĐỀ XUẤT'),
    P(`- Đối với Ban Giám đốc Bệnh viện: ${v(ND.kien_nghi_bgd)}`),
    P(`- Đối với Phòng Điều dưỡng / các phòng chức năng: ${v(ND.kien_nghi_pdd)}`),
  ]

  const kyTable = tbl([
    new TableRow({
      children: [
        cell([P([run('ĐIỀU DƯỠNG TRƯỞNG', { bold: true })], { alignment: AlignmentType.CENTER, spacing: { after: 0 } }),
          P([run('(Ký, ghi rõ họ tên)', { italics: true })], { alignment: AlignmentType.CENTER, spacing: { after: 0 } })], { width: 34, borders: noBorders }),
        cell([P([run(laCls ? 'CHỈ HUY ĐƠN VỊ' : 'CHỈ HUY KHOA/ĐƠN VỊ', { bold: true })], { alignment: AlignmentType.CENTER, spacing: { after: 0 } }),
          P([run('(Ký tên, đóng dấu)', { italics: true })], { alignment: AlignmentType.CENTER, spacing: { after: 0 } })], { width: 33, borders: noBorders }),
        cell([P([run('PHÒNG ĐIỀU DƯỠNG', { bold: true })], { alignment: AlignmentType.CENTER, spacing: { after: 0 } }),
          P([run('(Ký, ghi rõ họ tên)', { italics: true })], { alignment: AlignmentType.CENTER, spacing: { after: 0 } })], { width: 33, borders: noBorders }),
      ],
    }),
  ])
  const ky = [P([run('')], { spacing: { before: 200 } }), kyTable]

  return new Document({
    styles: { default: { document: { run: { font: FONT, size: SZ } } } },
    sections: [{
      properties: { page: { margin: { top: 1134, bottom: 1134, left: 1588, right: 1134 } } },
      children: [dòngHead, ...tieuDe, ...mucI, ...mucII, ...phuLuc, ...cuoi, ...ky],
    }],
  })
}

/** Xuất và tải file .docx trong trình duyệt. */
export async function xuatWordBaoCao(data) {
  const D = await import('docx')
  const doc = taoTaiLieuBaoCao(data, D)
  const blob = await D.Packer.toBlob(doc)
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `bao-cao-thang-${data.thang}-${data.nam}-${(data.tenDonVi || 'khoa').replace(/[^\w]+/g, '-')}.docx`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}
