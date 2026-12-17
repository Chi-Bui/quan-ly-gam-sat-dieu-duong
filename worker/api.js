// worker/api.js — toàn bộ API nghiệp vụ (D1 + R2).
//
// Chạy dưới dạng Pages Function: functions/api/[[route]].js gọi vào đây. File
// tĩnh của bản build Vite do chính Cloudflare Pages phục vụ, cùng một tên miền
// với API nên không cần CORS và không lộ khoá nào ra bundle client.
//
// Đường dẫn:
//   POST /api/rpc/<tên hàm>     gọi RPC, thân là JSON tham số (giữ tên p_*)
//   GET  /api/danh-muc/<bảng>   đọc danh mục dùng chung (?active=1)
//   GET  /api/bang-kiem/<id>    bảng kiểm của một quy trình
//   POST /api/tep               tải tệp lên R2 (multipart: file, prefix)
//   GET  /api/tep/<khoá>        tải tệp về
import { HAM, CONG_KHAI } from './rpc/index.js'
import { tatCa } from './lib/db.js'
import { LoiNghiepVu } from './lib/loi.js'
import { nguoiGoi } from './lib/auth.js'
import { docDanhMuc } from './rpc/danh-muc.js'
import { tai_len, doc_tep, tai_tu_link } from './lib/tep.js'
import { co } from './lib/tien-ich.js'
import { damBaoCsdl } from './lib/khoi-tao.js'

const json = (du_lieu, trangThai = 200) =>
  new Response(JSON.stringify(du_lieu ?? null), {
    status: trangThai,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  })

const loi = (thongBao, trangThai = 400) => json({ error: thongBao }, trangThai)

/** Cửa vào duy nhất của API. Mọi lỗi đều ra JSON, không bao giờ ném ra ngoài. */
export async function xuLyApi(request, env, ctx) {
  const url = new URL(request.url)
  if (!env.DB) {
    return loi('Chưa gắn cơ sở dữ liệu D1. Trên Cloudflare vào dự án Pages > Settings > Bindings, thêm D1 database với tên biến DB, rồi triển khai lại (Retry deployment).', 500)
  }
  try {
    await damBaoCsdl(env)
    return await dinhTuyen(request, env, url, ctx)
  } catch (e) {
    if (e instanceof LoiNghiepVu) return loi(e.message, e.maHttp)
    if (String(e?.message).startsWith('Không chạy được migration')) return loi(e.message, 500)
    // Lỗi ngoài dự kiến: chi tiết chỉ ghi log, client nhận thông báo chung
    console.error('Lỗi API', url.pathname, e?.stack || e)
    return loi('Lỗi hệ thống, vui lòng thử lại', 500)
  }
}

async function dinhTuyen(request, env, url, ctx) {
  const duong = url.pathname.slice('/api/'.length)

  // Tệp: đọc công khai (đường dẫn ngẫu nhiên, giống bucket public cũ)
  if (duong.startsWith('tep/') && request.method === 'GET') {
    return doc_tep(decodeURIComponent(duong.slice('tep/'.length)), env, request)
  }

  if (duong === 'tep' && request.method === 'POST') {
    const actor = await nguoiGoi(env, request)
    if (!actor) return loi('Phiên đăng nhập đã hết hạn, mời đăng nhập lại', 401)
    if (actor.vai_tro === 'lanh_dao') return loi('Tài khoản chỉ xem, không tải tệp lên được', 403)
    return json(await tai_len(request, env))
  }

  if (duong === 'tep-tu-link' && request.method === 'POST') {
    const actor = await nguoiGoi(env, request)
    if (!actor) return loi('Phiên đăng nhập đã hết hạn, mời đăng nhập lại', 401)
    if (actor.vai_tro === 'lanh_dao') return loi('Tài khoản chỉ xem, không tải tệp lên được', 403)
    return json(await tai_tu_link(request, env))
  }

  // Danh mục dùng chung: mọi vai trò đã đăng nhập đều đọc được
  if (duong.startsWith('danh-muc/') && request.method === 'GET') {
    const actor = await nguoiGoi(env, request)
    if (!actor) return loi('Phiên đăng nhập đã hết hạn, mời đăng nhập lại', 401)
    const bang = duong.slice('danh-muc/'.length)
    return json(await docDanhMuc(env, bang, { chiActive: url.searchParams.get('active') === '1' }))
  }

  if (duong.startsWith('bang-kiem/') && request.method === 'GET') {
    const actor = await nguoiGoi(env, request)
    if (!actor) return loi('Phiên đăng nhập đã hết hạn, mời đăng nhập lại', 401)
    const quyTrinhId = Number(duong.slice('bang-kiem/'.length))
    if (!Number.isInteger(quyTrinhId)) return loi('Mã quy trình không hợp lệ', 400)
    const muc = await tatCa(
      env,
      'select * from bang_kiem_muc where quy_trinh_id = ? order by thu_tu',
      quyTrinhId,
    )
    return json(
      muc.map((m) => ({ ...m, la_nhom: co(m.la_nhom), la_muc_quan_trong: co(m.la_muc_quan_trong) })),
    )
  }

  if (duong.startsWith('rpc/') && request.method === 'POST') {
    const ten = duong.slice('rpc/'.length)
    const ham = Object.prototype.hasOwnProperty.call(HAM, ten) ? HAM[ten] : null
    if (!ham) return loi(`Không có hàm "${ten}"`, 404)

    let tham = {}
    try {
      const than = await request.text()
      if (than) tham = JSON.parse(than)
    } catch {
      return loi('Dữ liệu gửi lên không phải JSON hợp lệ', 400)
    }
    if (tham === null || typeof tham !== 'object' || Array.isArray(tham)) {
      return loi('Dữ liệu gửi lên không phải JSON hợp lệ', 400)
    }

    // Danh tính LUÔN lấy từ thẻ phiên. p_actor_id client gửi lên bị bỏ qua.
    const actor = await nguoiGoi(env, request)
    if (!actor && !CONG_KHAI.has(ten)) {
      return loi('Phiên đăng nhập đã hết hạn, mời đăng nhập lại', 401)
    }

    return json(await ham(tham, { env, actor, ctx }))
  }

  return loi('Không tìm thấy đường dẫn', 404)
}
