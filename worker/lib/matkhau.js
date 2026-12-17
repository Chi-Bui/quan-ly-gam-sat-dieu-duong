// worker/lib/matkhau.js — băm và kiểm mật khẩu.
//
// Bản Supabase cũ dùng bcrypt của pgcrypto (`crypt` / `gen_salt('bf')`).
// Workers không có pgcrypto, mà bcrypt cũng không lấy lại được mật khẩu gốc để
// băm lại, nên hệ thống chấp nhận SONG SONG hai định dạng:
//
//   $2a$/$2b$/$2y$...                       — hash bcrypt mang từ Supabase sang
//   $pbkdf2-sha256$<vòng>$<muối>$<khoá>     — hash mới, sinh bằng WebCrypto
//
// Đăng nhập đúng mật khẩu bằng hash bcrypt cũ sẽ được ghi đè ngay sang pbkdf2
// (xem rpc/auth.js), nên bcrypt tự rụng dần mà không ai phải đặt lại mật khẩu.
import bcrypt from 'bcryptjs'
import { LoiNghiepVu } from './loi.js'

// Số vòng lặp khi băm mật khẩu MỚI. Kiểm mật khẩu luôn dùng số vòng ghi trong
// chính hash, nên đổi con số này không làm ai mất tài khoản — người dùng được
// nâng dần mỗi lần đổi mật khẩu.
//
// 25.000 vòng ≈ 4 ms CPU, vừa khít hạn mức 10 ms/lượt của gói Workers Free
// (đăng nhập băm 1 lần, đổi mật khẩu băm 2 lần). Gói Workers Paid cho tới 30 s
// nên nâng thoải mái: đặt biến môi trường PBKDF2_VONG = 200000 chẳng hạn.
const VONG_MAC_DINH = 25_000
const DAI_MUOI = 16
const DAI_KHOA = 32

const soVong = (env) => {
  const n = Number(env?.PBKDF2_VONG)
  return Number.isInteger(n) && n >= 1000 ? n : VONG_MAC_DINH
}

const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)))
const tuB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))

async function daoKhoa(matKhau, muoi, vong) {
  const goc = await crypto.subtle.importKey(
    'raw', new TextEncoder().encode(matKhau), 'PBKDF2', false, ['deriveBits'],
  )
  const bit = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: muoi, iterations: vong }, goc, DAI_KHOA * 8,
  )
  return new Uint8Array(bit)
}

/** So sánh không phụ thuộc thời gian — tránh lộ thông tin qua độ trễ. */
function bangNhau(a, b) {
  if (a.length !== b.length) return false
  let x = 0
  for (let i = 0; i < a.length; i++) x |= a[i] ^ b[i]
  return x === 0
}

/** Băm mật khẩu mới. Luôn ra định dạng pbkdf2. */
export async function bam(matKhau, env) {
  const vong = soVong(env)
  const muoi = crypto.getRandomValues(new Uint8Array(DAI_MUOI))
  const khoa = await daoKhoa(matKhau, muoi, vong)
  return `$pbkdf2-sha256$${vong}$${b64(muoi)}$${b64(khoa)}`
}

/** Đúng mật khẩu không? Nhận cả hash bcrypt cũ lẫn pbkdf2 mới. */
export async function kiem(matKhau, hash) {
  if (typeof matKhau !== 'string' || !matKhau || typeof hash !== 'string') return false

  if (hash.startsWith('$pbkdf2-sha256$')) {
    const [, , vong, muoi, khoa] = hash.split('$')
    const n = Number(vong)
    if (!Number.isInteger(n) || n <= 0) return false
    try {
      return bangNhau(await daoKhoa(matKhau, tuB64(muoi), n), tuB64(khoa))
    } catch {
      return false
    }
  }

  // Hash bcrypt cũ từ Supabase. Chỉ dùng để KIỂM, không bao giờ tạo mới.
  if (hash.startsWith('$2')) {
    try {
      return bcrypt.compareSync(matKhau, hash)
    } catch {
      return false
    }
  }
  return false
}

/** Hash này còn ở định dạng cũ, cần nâng cấp sau khi đăng nhập đúng? */
export const canNangCap = (hash) => typeof hash === 'string' && hash.startsWith('$2')

/** Ràng buộc độ dài tối thiểu, dùng chung cho mọi chỗ đặt mật khẩu. */
export function kiemDoManh(matKhau) {
  if (typeof matKhau !== 'string' || matKhau.length < 6) {
    throw new LoiNghiepVu('Mật khẩu phải từ 6 ký tự trở lên')
  }
}
