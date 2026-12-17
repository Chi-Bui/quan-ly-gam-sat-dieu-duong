// chung/ngay-le-vn.js — ngày nghỉ lễ chính thức của Việt Nam.
//
// Tệp này dùng CHUNG cho cả giao diện (src/) và máy chủ (worker/): hai bên
// phải kết luận giống hệt nhau về "hôm nay có phải ngày nghỉ không", nếu chép
// làm hai bản thì sớm muộn cũng lệch.
//
// Căn cứ Điều 112 Bộ luật Lao động 2019 — 11 ngày:
//   Tết Dương lịch      01/01                       1 ngày
//   Tết Âm lịch         30 Chạp → mùng 4            5 ngày
//   Giỗ Tổ Hùng Vương   10/3 âm lịch                1 ngày
//   Ngày Chiến thắng    30/4                        1 ngày
//   Quốc tế Lao động    01/5                        1 ngày
//   Quốc khánh          02/9 + 1 ngày liền kề       2 ngày
//
// Hai mốc âm lịch đổi bằng thuật toán lịch Việt Nam của Hồ Ngọc Đức, múi giờ
// UTC+7 — đúng múi giờ dùng để định lịch âm chính thức ở Việt Nam.
//
// KHÔNG tự tính nghỉ bù (lễ rơi vào cuối tuần) hay lịch nghỉ dài do Chính phủ
// công bố hằng năm: mấy ngày đó không suy ra được từ luật, phải nhập tay vào
// ô "Ngày nghỉ bổ sung" trong Cấu hình → Tham số hệ thống.

const MUI_GIO = 7

/* ─────────────── đổi lịch âm ⇄ dương (Hồ Ngọc Đức) ─────────────── */

const PI = Math.PI

/** Ngày dương → số ngày Julius. */
function soJulius(ngay, thang, nam) {
  const a = Math.floor((14 - thang) / 12)
  const y = nam + 4800 - a
  const m = thang + 12 * a - 3
  let jd =
    ngay + Math.floor((153 * m + 2) / 5) + 365 * y +
    Math.floor(y / 4) - Math.floor(y / 100) + Math.floor(y / 400) - 32045
  if (jd < 2299161) {
    jd = ngay + Math.floor((153 * m + 2) / 5) + 365 * y + Math.floor(y / 4) - 32083
  }
  return jd
}

/** Số ngày Julius → [ngày, tháng, năm] dương lịch. */
function tuJulius(jd) {
  let a
  let b
  let c
  if (jd > 2299160) {
    a = jd + 32044
    b = Math.floor((4 * a + 3) / 146097)
    c = a - Math.floor((b * 146097) / 4)
  } else {
    b = 0
    c = jd + 32082
  }
  const d = Math.floor((4 * c + 3) / 1461)
  const e = c - Math.floor((1461 * d) / 4)
  const m = Math.floor((5 * e + 2) / 153)
  return [
    e - Math.floor((153 * m + 2) / 5) + 1,
    m + 3 - 12 * Math.floor(m / 10),
    b * 100 + d - 4800 + Math.floor(m / 10),
  ]
}

/** Thời điểm sóc (trăng mới) thứ k tính từ 01/01/1900. */
function trangMoi(k) {
  const T = k / 1236.85
  const T2 = T * T
  const T3 = T2 * T
  const dr = PI / 180

  let jd1 = 2415020.75933 + 29.53058868 * k + 0.0001178 * T2 - 0.000000155 * T3
  jd1 += 0.00033 * Math.sin((166.56 + 132.87 * T - 0.009173 * T2) * dr)

  const M = 359.2242 + 29.10535608 * k - 0.0000333 * T2 - 0.00000347 * T3
  const Mpr = 306.0253 + 385.81691806 * k + 0.0107306 * T2 + 0.00001236 * T3
  const F = 21.2964 + 390.67050646 * k - 0.0016528 * T2 - 0.00000239 * T3

  let c1 = (0.1734 - 0.000393 * T) * Math.sin(M * dr) + 0.0021 * Math.sin(2 * dr * M)
  c1 -= 0.4068 * Math.sin(Mpr * dr) - 0.0161 * Math.sin(dr * 2 * Mpr)
  c1 -= 0.0004 * Math.sin(dr * 3 * Mpr)
  c1 += 0.0104 * Math.sin(dr * 2 * F) - 0.0051 * Math.sin(dr * (M + Mpr))
  c1 -= 0.0074 * Math.sin(dr * (M - Mpr)) - 0.0004 * Math.sin(dr * (2 * F + M))
  c1 -= 0.0004 * Math.sin(dr * (2 * F - M)) + 0.0006 * Math.sin(dr * (2 * F + Mpr))
  c1 += 0.001 * Math.sin(dr * (2 * F - Mpr)) + 0.0005 * Math.sin(dr * (2 * Mpr + M))

  const deltat =
    T < -11
      ? 0.001 + 0.000839 * T + 0.0002261 * T2 - 0.00000845 * T3 - 0.000000081 * T * T3
      : -0.000278 + 0.000265 * T + 0.000262 * T2

  return jd1 + c1 - deltat
}

/** Kinh độ mặt trời (radian) tại thời điểm Julius jdn. */
function kinhDoMatTroi(jdn) {
  const T = (jdn - 2451545.0) / 36525
  const T2 = T * T
  const dr = PI / 180
  const M = 357.5291 + 35999.0503 * T - 0.0001559 * T2 - 0.00000048 * T * T2
  const L0 = 280.46645 + 36000.76983 * T + 0.0003032 * T2
  let dl = (1.9146 - 0.004817 * T - 0.000014 * T2) * Math.sin(dr * M)
  dl += (0.019993 - 0.000101 * T) * Math.sin(dr * 2 * M) + 0.00029 * Math.sin(dr * 3 * M)
  let L = (L0 + dl) * dr
  L -= PI * 2 * Math.floor(L / (PI * 2))
  return L
}

const cungMatTroi = (ngayJd) =>
  Math.floor((kinhDoMatTroi(ngayJd - 0.5 - MUI_GIO / 24) / PI) * 6)

const ngayTrangMoi = (k) => Math.floor(trangMoi(k) + 0.5 + MUI_GIO / 24)

/** Ngày bắt đầu tháng 11 âm lịch của năm dương `nam`. */
function thangMuoiMot(nam) {
  const off = soJulius(31, 12, nam) - 2415021
  const k = Math.floor(off / 29.530588853)
  const nm = ngayTrangMoi(k)
  return cungMatTroi(nm) >= 9 ? ngayTrangMoi(k - 1) : nm
}

/** Vị trí tháng nhuận so với tháng 11 âm lịch. */
function viTriThangNhuan(a11) {
  const k = Math.floor((a11 - 2415021.076998695) / 29.530588853 + 0.5)
  let i = 1
  let truoc = 0
  let cung = cungMatTroi(ngayTrangMoi(k + i))
  do {
    truoc = cung
    i += 1
    cung = cungMatTroi(ngayTrangMoi(k + i))
  } while (cung !== truoc && i < 14)
  return i - 1
}

/**
 * Đổi ngày âm lịch sang dương lịch.
 * @returns {[number, number, number]} [ngày, tháng, năm] dương lịch
 */
export function amSangDuong(ngayAm, thangAm, namAm, nhuan = 0) {
  const a11 = thangAm < 11 ? thangMuoiMot(namAm - 1) : thangMuoiMot(namAm)
  const b11 = thangAm < 11 ? thangMuoiMot(namAm) : thangMuoiMot(namAm + 1)

  const k = Math.floor(0.5 + (a11 - 2415021.076998695) / 29.530588853)
  let off = thangAm - 11
  if (off < 0) off += 12

  if (b11 - a11 > 365) {
    const viTri = viTriThangNhuan(a11)
    let thangNhuan = viTri - 2
    if (thangNhuan < 0) thangNhuan += 12
    if (nhuan !== 0 && thangAm !== thangNhuan) return [0, 0, 0]
    if (nhuan !== 0 || off >= viTri) off += 1
  }

  return tuJulius(ngayTrangMoi(k + off) + ngayAm - 1)
}

/* ─────────────── danh sách ngày lễ ─────────────── */

const iso = (ngay, thang, nam) =>
  `${nam}-${String(thang).padStart(2, '0')}-${String(ngay).padStart(2, '0')}`

/** Cộng/trừ n ngày cho một mốc 'YYYY-MM-DD'. */
function doiNgay(chuoiNgay, n) {
  const d = new Date(`${chuoiNgay}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

/**
 * Toàn bộ ngày nghỉ lễ chính thức của một năm dương lịch.
 * @returns {{ngay: string, ten: string}[]} đã sắp theo thời gian
 */
export function ngayLeVN(nam) {
  const ds = [
    { ngay: iso(1, 1, nam), ten: 'Tết Dương lịch' },
    { ngay: iso(30, 4, nam), ten: 'Ngày Chiến thắng' },
    { ngay: iso(1, 5, nam), ten: 'Quốc tế Lao động' },
    // Quốc khánh nghỉ 2 ngày: 02/9 và một ngày liền kề. Chính phủ công bố
    // trước hay sau tuỳ năm; lấy ngày liền trước làm mặc định.
    { ngay: iso(1, 9, nam), ten: 'Quốc khánh (ngày liền kề)' },
    { ngay: iso(2, 9, nam), ten: 'Quốc khánh' },
  ]

  // Tết Âm lịch: 30 Chạp năm trước → mùng 4 tháng Giêng (5 ngày)
  const [dTet, mTet, yTet] = amSangDuong(1, 1, nam)
  if (yTet === nam) {
    const mungMot = iso(dTet, mTet, yTet)
    const TEN_TET = [
      '30 Tết', 'Mùng 1 Tết', 'Mùng 2 Tết', 'Mùng 3 Tết', 'Mùng 4 Tết',
    ]
    TEN_TET.forEach((ten, i) => ds.push({ ngay: doiNgay(mungMot, i - 1), ten }))
  }

  // Giỗ Tổ Hùng Vương: 10 tháng 3 âm lịch
  const [dGio, mGio, yGio] = amSangDuong(10, 3, nam)
  if (yGio === nam) ds.push({ ngay: iso(dGio, mGio, yGio), ten: 'Giỗ Tổ Hùng Vương' })

  return ds.filter((x) => x.ngay.startsWith(String(nam))).sort((a, b) => (a.ngay < b.ngay ? -1 : 1))
}

// Đổi lịch âm là phép tính lượng giác, mà một trang thường hỏi đi hỏi lại
// cùng một năm — nhớ lại kết quả cho rẻ.
const boNho = new Map()

/** Chỉ lấy danh sách ngày, dùng cho phép so sánh nhanh. */
export function ngayLeVNDangTap(nam) {
  if (!boNho.has(nam)) boNho.set(nam, new Set(ngayLeVN(nam).map((x) => x.ngay)))
  return boNho.get(nam)
}
