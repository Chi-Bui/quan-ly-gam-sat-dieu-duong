// worker/lib/loi.js — lỗi nghiệp vụ có thông báo tiếng Việt cho người dùng.
//
// Chỉ `LoiNghiepVu` mới được trả nguyên văn ra client. Lỗi khác (lỗi lập trình,
// lỗi D1) trả thông báo chung, chi tiết ghi vào log của Worker — tránh lộ cấu
// trúc CSDL ra ngoài.

export class LoiNghiepVu extends Error {
  constructor(thongBao, maHttp = 400) {
    super(thongBao)
    this.name = 'LoiNghiepVu'
    this.maHttp = maHttp
  }
}
