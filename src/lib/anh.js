// src/lib/anh.js — nén ảnh ngay ở máy người dùng trước khi tải lên Storage.
// Ảnh chụp từ điện thoại thường 3–8 MB. Ảnh gốc KHÔNG bao giờ rời khỏi máy:
//   nenAnhVuong     avatar — cắt vuông, 512px, JPEG 0.82 → ~30–60 KB
//   nenAnhMinhChung ảnh minh chứng giám sát — giữ nguyên khung hình, cạnh dài
//                   1280px, JPEG 0.72 → ~120–250 KB, vẫn đọc được nhãn thuốc,
//                   bảng theo dõi, dây truyền trong ảnh.

/** Đọc file ảnh thành ImageBitmap, xoay đúng chiều theo EXIF nếu trình duyệt hỗ trợ. */
async function docAnh(file) {
  try {
    return await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    // Safari cũ chưa nhận tham số thứ hai — thử lại kiểu đơn giản.
    try {
      return await createImageBitmap(file)
    } catch {
      throw new Error('Không đọc được ảnh này. Hãy dùng file JPG hoặc PNG.')
    }
  }
}

/**
 * Cắt vuông ở giữa, thu nhỏ và nén thành JPEG.
 * @returns {Promise<File>} file .jpg đã nén, sẵn sàng tải lên.
 */
export async function nenAnhVuong(file, { canh = 512, chatLuong = 0.82 } = {}) {
  if (!file?.type?.startsWith('image/')) throw new Error('File được chọn không phải ảnh')

  const anh = await docAnh(file)
  const canhGoc = Math.min(anh.width, anh.height)
  const ra = Math.min(canh, canhGoc)

  const canvas = document.createElement('canvas')
  canvas.width = ra
  canvas.height = ra
  const ctx = canvas.getContext('2d')
  ctx.imageSmoothingQuality = 'high'
  // JPEG không có kênh trong suốt: lót nền trắng để PNG trong suốt không thành đen.
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, ra, ra)
  ctx.drawImage(anh, (anh.width - canhGoc) / 2, (anh.height - canhGoc) / 2, canhGoc, canhGoc, 0, 0, ra, ra)
  anh.close?.()

  return xuatJpeg(canvas, chatLuong, 'avatar.jpg')
}

/**
 * Thu nhỏ theo cạnh dài, GIỮ NGUYÊN khung hình rồi nén JPEG. Ảnh minh chứng
 * phải đọc được chi tiết nên không cắt vuông như avatar; ảnh vốn đã nhỏ hơn
 * `canhDai` thì không phóng to (phóng to chỉ làm file nặng thêm mà không nét).
 * @returns {Promise<File>} file .jpg đã nén, sẵn sàng tải lên.
 */
export async function nenAnhMinhChung(file, { canhDai = 1280, chatLuong = 0.72 } = {}) {
  if (!file?.type?.startsWith('image/')) throw new Error('File được chọn không phải ảnh')

  const anh = await docAnh(file)
  const ti = Math.min(1, canhDai / Math.max(anh.width, anh.height))
  const rong = Math.max(1, Math.round(anh.width * ti))
  const cao = Math.max(1, Math.round(anh.height * ti))

  const canvas = document.createElement('canvas')
  canvas.width = rong
  canvas.height = cao
  const ctx = canvas.getContext('2d')
  ctx.imageSmoothingQuality = 'high'
  // JPEG không có kênh trong suốt: lót nền trắng để PNG trong suốt không thành đen.
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, rong, cao)
  ctx.drawImage(anh, 0, 0, rong, cao)
  anh.close?.()

  return xuatJpeg(canvas, chatLuong, 'minh-chung.jpg')
}

/** Canvas -> File JPEG. */
async function xuatJpeg(canvas, chatLuong, ten) {
  const blob = await new Promise((ok, loi) =>
    canvas.toBlob((b) => (b ? ok(b) : loi(new Error('Không nén được ảnh'))), 'image/jpeg', chatLuong),
  )
  return new File([blob], ten, { type: 'image/jpeg' })
}
