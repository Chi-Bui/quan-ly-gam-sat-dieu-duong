// worker/lib/khoi-tao.js — tự chuẩn bị CSDL cho bản mẫu.
//
// 1. damBaoCsdl: lần gọi API đầu tiên của mỗi phiên bản Worker, chạy các
//    migration còn thiếu (gói sẵn ở migrations.gen.js). Ghi vào bảng
//    d1_migrations giống wrangler, mỗi migration một lô nguyên tử.
// 2. biMatPhien: SESSION_SECRET lấy từ biến môi trường nếu có; nếu không thì
//    tự sinh một lần và lưu trong bảng bi_mat.
import { MIGRATIONS } from './migrations.gen.js'

let daKiem = false
let dangChay = null

async function chayMigration(env) {
  await env.DB.prepare(
    `create table if not exists d1_migrations (
       id integer primary key autoincrement,
       name text unique,
       applied_at timestamp default current_timestamp not null
     )`,
  ).run()
  const { results } = await env.DB.prepare('select name from d1_migrations').all()
  const daCo = new Set((results ?? []).map((r) => r.name))

  for (const m of MIGRATIONS) {
    if (daCo.has(m.name)) continue
    const lo = m.cau.map((s) => env.DB.prepare(s))
    lo.push(env.DB.prepare('insert into d1_migrations (name) values (?)').bind(m.name))
    try {
      await env.DB.batch(lo)
    } catch (e) {
      // Một yêu cầu song song vừa chạy xong migration này thì bỏ qua.
      const r = await env.DB.prepare('select 1 as c from d1_migrations where name = ?').bind(m.name).first()
      if (!r) throw new Error(`Không chạy được migration ${m.name}: ${e.message}`)
    }
  }
}

export async function damBaoCsdl(env) {
  if (daKiem) return
  if (!dangChay) {
    dangChay = chayMigration(env).then(
      () => { daKiem = true },
      (e) => { dangChay = null; throw e },
    )
  }
  await dangChay
}

let biMatDem = null

export async function biMatPhien(env) {
  if (env.SESSION_SECRET) return env.SESSION_SECRET
  if (biMatDem) return biMatDem
  await damBaoCsdl(env)
  const moi = [...crypto.getRandomValues(new Uint8Array(32))].map((b) => b.toString(16).padStart(2, '0')).join('')
  await env.DB.prepare("insert or ignore into bi_mat (khoa, gia_tri) values ('session_secret', ?)").bind(moi).run()
  const r = await env.DB.prepare("select gia_tri from bi_mat where khoa = 'session_secret'").first()
  biMatDem = r.gia_tri
  return biMatDem
}
