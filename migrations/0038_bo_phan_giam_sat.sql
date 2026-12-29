
-- 0038_bo_phan_giam_sat.sql
-- Phân loại quy trình thuộc Phòng Điều dưỡng hoặc KSNK.

ALTER TABLE quy_trinh_ky_thuat
ADD COLUMN bo_phan_giam_sat TEXT NOT NULL DEFAULT 'dieu_duong'
CHECK (bo_phan_giam_sat IN ('dieu_duong', 'ksnk'));

-- Quy trình vệ sinh tay thường quy đã có từ trước
-- được chuyển sang nhóm quản lý KSNK.
UPDATE quy_trinh_ky_thuat
SET bo_phan_giam_sat = 'ksnk'
WHERE ma = 'QT01';

CREATE INDEX IF NOT EXISTS
idx_quy_trinh_bo_phan_active
ON quy_trinh_ky_thuat (bo_phan_giam_sat, active);
