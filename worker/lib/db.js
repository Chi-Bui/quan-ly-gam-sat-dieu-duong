// worker/lib/db.js — lớp mỏng bọc D1.
//
// D1 không nhận `undefined`, `boolean` hay `Date` trong `bind()`, nên mọi tham
// số đều đi qua `chuan()` trước. Nhờ vậy chỗ gọi cứ viết tự nhiên.

const chuan = (v) => {
  if (v === undefined) return null
  if (typeof v === 'boolean') return v ? 1 : 0
  if (v instanceof Date) return v.toISOString()
  return v
}

const chuanBi = (env, sql, tham) => env.DB.prepare(sql).bind(...tham.map(chuan))

/** Mọi dòng kết quả. */
export async function tatCa(env, sql, ...tham) {
  const { results } = await chuanBi(env, sql, tham).all()
  return results ?? []
}

/** Dòng đầu tiên, hoặc null. */
export function dongDau(env, sql, ...tham) {
  return chuanBi(env, sql, tham).first()
}

/** Giá trị của cột đầu tiên ở dòng đầu tiên, hoặc null. */
export async function oDau(env, sql, ...tham) {
  const dong = await chuanBi(env, sql, tham).first()
  if (!dong) return null
  const cot = Object.keys(dong)
  return cot.length ? dong[cot[0]] : null
}

/** Chạy câu lệnh ghi. Trả `{ last_row_id, changes }`. */
export async function chay(env, sql, ...tham) {
  const { meta } = await chuanBi(env, sql, tham).run()
  return meta
}

/**
 * Chạy nhiều câu lệnh trong MỘT lần gọi D1 — nguyên tử (all-or-nothing).
 * `cauLenh` = [[sql, ...tham], ...]. Dùng khi phải ghi nhiều bảng liền nhau
 * (ví dụ phiếu giám sát: header + chi tiết) để không bao giờ ghi dở dang.
 */
export function loat(env, cauLenh) {
  return env.DB.batch(cauLenh.map(([sql, ...tham]) => chuanBi(env, sql, tham)))
}

/** Đọc một khoá cấu hình dạng chuỗi. */
export async function caiDatChuoi(env, khoa, macDinh = '') {
  const v = await oDau(env, 'select gia_tri from cai_dat where khoa = ?', khoa)
  return v === null || v === undefined ? macDinh : String(v)
}

/** Đọc một khoá cấu hình dạng số (thay cho hàm ctdd_cai_dat_so cũ). */
export async function caiDatSo(env, khoa, macDinh) {
  const v = await oDau(env, 'select gia_tri from cai_dat where khoa = ?', khoa)
  const n = Number(v)
  return v === null || v === undefined || v === '' || Number.isNaN(n) ? macDinh : n
}

/**
 * Đọc nhiều khoá cấu hình trong MỘT truy vấn — dashboard cần cả chục khoá,
 * hỏi từng cái là chục lượt đi về D1.
 */
export async function caiDatNhieu(env, khoa) {
  const cho = khoa.map(() => '?').join(', ')
  const rows = await tatCa(env, `select khoa, gia_tri from cai_dat where khoa in (${cho})`, ...khoa)
  return Object.fromEntries(rows.map((r) => [r.khoa, r.gia_tri]))
}
