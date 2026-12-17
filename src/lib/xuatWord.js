// src/lib/xuatWord.js — xuất báo cáo tổng hợp ra file .docx (khổ A4, Times New Roman 13).
// Thư viện `docx` nạp động (dynamic import) để không phình chunk chính.
import { CAP_GIAM_SAT } from './constants'
import { tenBenhVien } from './thongTin'

const FONT = 'Times New Roman'
const SZ = 26 // half-points => 13pt

const soVN = (n) =>
  n === null || n === undefined || n === ''
    ? ''
    : new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 }).format(Number(n))

/**
 * @param {object} d          kết quả RPC `bao_cao_tong_hop`
 * @param {string} tenCoQuan  tên đơn vị chủ quản in ở đầu văn bản
 */
export async function xuatBaoCaoTongHopWord(d, tenCoQuan = tenBenhVien().toUpperCase()) {
  const {
    Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell,
    AlignmentType, WidthType, HeadingLevel, BorderStyle,
  } = await import('docx')

  const p = (text, opts = {}) =>
    new Paragraph({
      alignment: opts.align ?? AlignmentType.LEFT,
      spacing: { after: opts.after ?? 100 },
      children: [
        new TextRun({
          text: String(text ?? ''),
          bold: opts.bold,
          italics: opts.italic,
          font: FONT,
          size: opts.size ?? SZ,
        }),
      ],
    })

  const o = (text, opts = {}) =>
    new TableCell({
      width: opts.width ? { size: opts.width, type: WidthType.PERCENTAGE } : undefined,
      shading: opts.head ? { fill: 'E7EEF3' } : undefined,
      children: [
        new Paragraph({
          alignment: opts.align ?? (opts.num ? AlignmentType.RIGHT : AlignmentType.LEFT),
          children: [new TextRun({ text: String(text ?? ''), bold: opts.head, font: FONT, size: SZ })],
        }),
      ],
    })

  const vien = { style: BorderStyle.SINGLE, size: 1 }
  const bang = (header, rows, widths) =>
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: {
        top: vien, bottom: vien, left: vien, right: vien,
        insideHorizontal: vien, insideVertical: vien,
      },
      rows: [
        new TableRow({
          tableHeader: true,
          children: header.map((h, i) =>
            o(h, { head: true, width: widths?.[i], align: AlignmentType.CENTER }),
          ),
        }),
        ...rows.map(
          (r) =>
            new TableRow({
              children: r.map((c, i) => o(c?.v ?? c, { num: c?.num, width: widths?.[i] })),
            }),
        ),
      ],
    })

  const gs = d.giam_sat || {}

  const con = [
    p(tenCoQuan, { bold: true, align: AlignmentType.CENTER, after: 0 }),
    p('PHÒNG ĐIỀU DƯỠNG', { bold: true, align: AlignmentType.CENTER, after: 240 }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      heading: HeadingLevel.HEADING_1,
      spacing: { after: 80 },
      children: [
        new TextRun({
          text: 'BÁO CÁO TỔNG HỢP CÔNG TÁC ĐIỀU DƯỠNG',
          bold: true,
          font: FONT,
          size: 30,
        }),
      ],
    }),
    p(`Tháng ${d.thang} năm ${d.nam}`, { align: AlignmentType.CENTER, italic: true, after: 240 }),

    p('I. TỔNG QUAN', { bold: true }),
    p(
      `Số đơn vị đã duyệt báo cáo: ${d.so_don_vi_da_duyet}/${d.so_don_vi_active}. ` +
        'Số liệu dưới đây chỉ tổng hợp từ các báo cáo ĐÃ DUYỆT.',
    ),
  ]

  if (d.don_vi_chua_duyet?.length) {
    con.push(
      p(`Đơn vị chưa có báo cáo được duyệt (${d.don_vi_chua_duyet.length}):`, {
        italic: true,
        after: 60,
      }),
      p(d.don_vi_chua_duyet.map((u) => u.ten).join('; '), { italic: true, after: 200 }),
    )
  }

  con.push(p('II. SỐ LIỆU THEO CHỈ SỐ', { bold: true }))
  con.push(
    bang(
      ['TT', 'Nhóm', 'Chỉ số', 'ĐVT', 'Tổng', 'Trung bình', 'Số ĐV có SL'],
      (d.chi_so || []).map((c, i) => [
        { v: i + 1, num: true },
        c.nhom || '',
        c.ten,
        c.don_vi_tinh || '',
        { v: soVN(c.tong), num: true },
        { v: soVN(c.trung_binh), num: true },
        { v: c.so_don_vi_co_so_lieu, num: true },
      ]),
      [5, 15, 40, 8, 11, 11, 10],
    ),
  )

  con.push(p('', { after: 200 }))
  con.push(p('III. GIÁM SÁT QUY TRÌNH KỸ THUẬT', { bold: true }))
  con.push(
    p(
      `Tổng số phiếu giám sát trong kỳ: ${gs.tong_so ?? 0}; số phiếu đạt: ${gs.so_dat ?? 0}; ` +
        `tỉ lệ đạt chung: ${
          gs.ti_le_dat === null || gs.ti_le_dat === undefined ? '—' : soVN(gs.ti_le_dat) + '%'
        }.`,
    ),
  )
  if (gs.theo_cap?.length) {
    con.push(
      bang(
        ['Cấp giám sát', 'Số phiếu', 'Tỉ lệ đạt (%)'],
        gs.theo_cap.map((c) => [
          CAP_GIAM_SAT[c.cap_giam_sat] || c.cap_giam_sat,
          { v: c.so_phieu, num: true },
          { v: soVN(c.ti_le_dat), num: true },
        ]),
        [50, 25, 25],
      ),
    )
  }

  con.push(p('', { after: 400 }))
  con.push(
    new Paragraph({
      alignment: AlignmentType.RIGHT,
      children: [
        new TextRun({ text: 'TRƯỞNG PHÒNG ĐIỀU DƯỠNG', bold: true, font: FONT, size: SZ }),
      ],
    }),
    p('(Ký, ghi rõ họ tên)', { align: AlignmentType.RIGHT, italic: true }),
  )

  const doc = new Document({
    sections: [
      {
        // lề 2cm trên/dưới/phải, 3cm trái (đơn vị twip)
        properties: { page: { margin: { top: 1134, right: 1134, bottom: 1134, left: 1701 } } },
        children: con,
      },
    ],
  })

  const blob = await Packer.toBlob(doc)
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `bao-cao-tong-hop-dieu-duong-thang-${d.thang}-${d.nam}.docx`
  a.click()
  URL.revokeObjectURL(url)
}
