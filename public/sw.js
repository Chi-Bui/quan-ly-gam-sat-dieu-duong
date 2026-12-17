/* public/sw.js — service worker cho PWA "Điều dưỡng số".
 *
 * Nguyên tắc:
 *   - Vỏ ứng dụng (index.html, logo, icon) được cache để mở được khi mạng chập chờn.
 *   - File trong /assets/ có mã băm trong tên nên cache vĩnh viễn, an toàn.
 *   - MỌI request /api/* (dữ liệu và tệp đính kèm) đi thẳng ra mạng, KHÔNG cache —
 *     tránh hiển thị số liệu cũ, không lưu dữ liệu xuống máy, và không để dữ
 *     liệu của người này còn lại cho người sau đăng nhập trên cùng máy.
 *
 * Đổi PHIEN_BAN mỗi lần muốn ép làm mới toàn bộ cache.
 */

const PHIEN_BAN = 'ctdd-v3'
const CACHE_VO = `${PHIEN_BAN}-vo`
const CACHE_ASSET = `${PHIEN_BAN}-asset`

const VO_UNG_DUNG = [
  '/',
  '/manifest.webmanifest',
  '/logo.svg',
  '/icon-192.png',
  '/icon-512.png',
  '/icon-maskable-512.png',
  '/apple-touch-icon.png',
  '/favicon-32.png',
]

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches
      .open(CACHE_VO)
      // addAll hỏng nếu một file lỗi -> thêm từng file để không chặn cài đặt.
      .then((c) => Promise.all(VO_UNG_DUNG.map((u) => c.add(u).catch(() => null))))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((ten) =>
        Promise.all(ten.filter((t) => !t.startsWith(PHIEN_BAN)).map((t) => caches.delete(t))),
      )
      .then(() => self.clients.claim()),
  )
})

/** Chỉ cache phản hồi thành công, cùng origin. */
const dangCache = (res) => res && res.status === 200 && res.type === 'basic'

self.addEventListener('fetch', (e) => {
  const req = e.request
  if (req.method !== 'GET') return

  const url = new URL(req.url)
  if (url.origin !== self.location.origin) return // CDN bên ngoài: để nguyên

  // API và tệp đính kèm dùng chung origin với app -> phải loại trừ tường minh,
  // nếu không nhánh 3 bên dưới sẽ cache mất dữ liệu nghiệp vụ.
  if (url.pathname.startsWith('/api/')) return

  // 1. Điều hướng trang: ưu tiên mạng, mất mạng thì lấy vỏ đã cache.
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then((res) => {
          if (dangCache(res)) {
            const ban = res.clone()
            caches.open(CACHE_VO).then((c) => c.put('/', ban))
          }
          return res
        })
        .catch(() => caches.match('/', { ignoreSearch: true }).then((r) => r || Response.error())),
    )
    return
  }

  // 2. /assets/*: tên có mã băm -> cache trước, có sẵn thì trả ngay.
  if (url.pathname.startsWith('/assets/')) {
    e.respondWith(
      caches.match(req).then(
        (co) =>
          co ||
          fetch(req).then((res) => {
            if (dangCache(res)) {
              const ban = res.clone()
              caches.open(CACHE_ASSET).then((c) => c.put(req, ban))
            }
            return res
          }),
      ),
    )
    return
  }

  // 3. Tài nguyên tĩnh khác (logo, icon, manifest): trả cache rồi cập nhật ngầm.
  e.respondWith(
    caches.match(req).then((co) => {
      const mang = fetch(req)
        .then((res) => {
          if (dangCache(res)) {
            const ban = res.clone()
            caches.open(CACHE_VO).then((c) => c.put(req, ban))
          }
          return res
        })
        .catch(() => co)
      return co || mang
    }),
  )
})
