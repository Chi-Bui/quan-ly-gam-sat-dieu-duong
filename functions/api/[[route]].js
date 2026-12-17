// functions/api/[[route]].js — Pages Function nhận MỌI đường dẫn /api/*.
//
// Cloudflare Pages ưu tiên Function hơn file tĩnh, nên /api/* luôn vào đây còn
// mọi đường dẫn khác do Pages phục vụ từ thư mục dist (SPA fallback nằm ở
// public/_redirects).
//
// Toàn bộ logic ở worker/api.js — file này chỉ là lớp vỏ, để đổi giữa Pages và
// Workers sau này không phải sửa nghiệp vụ.
import { xuLyApi } from '../../worker/api.js'

export const onRequest = ({ request, env, waitUntil, passThroughOnException }) =>
  xuLyApi(request, env, { waitUntil, passThroughOnException })
