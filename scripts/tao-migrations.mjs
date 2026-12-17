// scripts/tao-migrations.mjs — gói các tệp migrations/*.sql vào
// worker/lib/migrations.gen.js để Worker TỰ tạo/cập nhật CSDL ở lần gọi đầu.
//
// Nhờ vậy người triển khai qua GitHub + Cloudflare Pages không phải chạy
// `wrangler d1 migrations apply`. Bảng theo dõi dùng chung tên `d1_migrations`
// với wrangler, nên vẫn có thể dùng lệnh wrangler song song.
//
// Chạy tự động trong `npm run build`.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

/** Tách một tệp SQL thành từng câu lệnh (bỏ chú thích, tôn trọng chuỗi '...'). */
export function tachCauLenh(sql) {
  const ra = []
  let cur = ''
  let i = 0
  while (i < sql.length) {
    const c = sql[i]
    const n = sql[i + 1]
    if (c === '-' && n === '-') {
      while (i < sql.length && sql[i] !== '\n') i++
      continue
    }
    if (c === '/' && n === '*') {
      const e = sql.indexOf('*/', i + 2)
      i = e < 0 ? sql.length : e + 2
      continue
    }
    if (c === "'" || c === '"' || c === '`') {
      let j = i + 1
      while (j < sql.length) {
        if (sql[j] === c) {
          if (sql[j + 1] === c) { j += 2; continue }
          break
        }
        j++
      }
      cur += sql.slice(i, j + 1)
      i = j + 1
      continue
    }
    if (c === ';') {
      if (cur.trim()) ra.push(cur.trim())
      cur = ''
      i++
      continue
    }
    if (/^begin\b/i.test(sql.slice(i, i + 6)) && /create\s+trigger/i.test(cur)) {
      throw new Error('Chưa hỗ trợ CREATE TRIGGER trong migration')
    }
    cur += c
    i++
  }
  if (cur.trim()) ra.push(cur.trim())
  return ra
}

const thuMuc = 'migrations'
const tep = readdirSync(thuMuc).filter((f) => /^\d+.*\.sql$/.test(f)).sort()
const ds = tep.map((name) => ({ name, cau: tachCauLenh(readFileSync(join(thuMuc, name), 'utf8').replace(/\r/g, '')) }))

writeFileSync(
  'worker/lib/migrations.gen.js',
  '// TỆP SINH TỰ ĐỘNG bởi scripts/tao-migrations.mjs — đừng sửa tay.\n' +
    '// Nguồn: thư mục migrations/*.sql\n' +
    `export const MIGRATIONS = ${JSON.stringify(ds, null, 1)}\n`,
)
console.log(`Đã gói ${ds.length} migration (${ds.reduce((s, m) => s + m.cau.length, 0)} câu lệnh) vào worker/lib/migrations.gen.js`)
