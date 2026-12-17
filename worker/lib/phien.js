// worker/lib/phien.js — phiên đăng nhập bằng thẻ ký HMAC.
//
// Bản Supabase cũ để client tự gửi `p_actor_id` trong mỗi lời gọi RPC: ai biết
// anon key cũng tự xưng được là admin. Nay đăng nhập trả về một thẻ ký bằng
// SESSION_SECRET; Worker chỉ tin `id` đọc ra từ thẻ, còn `p_actor_id` trong
// thân yêu cầu bị bỏ qua hoàn toàn.
//
// Thẻ: <id>.<hết hạn epoch giây>.<HMAC-SHA256 base64url của "id.hết hạn">

import { LoiNghiepVu } from './loi.js'
import { biMatPhien } from './khoi-tao.js'

const HAN_NGAY = 30
const HAN = HAN_NGAY * 24 * 60 * 60

const encoder = new TextEncoder()

const b64url = (buf) =>
  btoa(String.fromCharCode(...new Uint8Array(buf)))
    .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

async function khoaKy(env) {
  // Bản mẫu: không đặt SESSION_SECRET thì tự sinh và lưu trong D1 (bảng bi_mat).
  const bimat = await biMatPhien(env)
  if (!bimat) throw new LoiNghiepVu('Máy chủ chưa cấu hình SESSION_SECRET', 500)
  return crypto.subtle.importKey(
    'raw', encoder.encode(bimat), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'],
  )
}

const chuKy = async (env, than) =>
  b64url(await crypto.subtle.sign('HMAC', await khoaKy(env), encoder.encode(than)))

/** Tạo thẻ phiên cho một tài khoản. */
export async function taoThe(env, nguoiDungId) {
  const than = `${nguoiDungId}.${Math.floor(Date.now() / 1000) + HAN}`
  return `${than}.${await chuKy(env, than)}`
}

/**
 * Đọc id tài khoản từ thẻ. Trả null nếu thẻ sai, hỏng hoặc hết hạn —
 * chỗ gọi tự quyết định báo lỗi thế nào.
 */
export async function docThe(env, the) {
  if (typeof the !== 'string') return null
  const phan = the.split('.')
  if (phan.length !== 3) return null
  const [id, han, ky] = phan
  const than = `${id}.${han}`

  let mong
  try {
    mong = await chuKy(env, than)
  } catch {
    return null
  }
  // So sánh không phụ thuộc thời gian
  if (ky.length !== mong.length) return null
  let x = 0
  for (let i = 0; i < ky.length; i++) x |= ky.charCodeAt(i) ^ mong.charCodeAt(i)
  if (x !== 0) return null

  const hetHan = Number(han)
  if (!Number.isFinite(hetHan) || hetHan < Math.floor(Date.now() / 1000)) return null

  const so = Number(id)
  return Number.isInteger(so) && so > 0 ? so : null
}
