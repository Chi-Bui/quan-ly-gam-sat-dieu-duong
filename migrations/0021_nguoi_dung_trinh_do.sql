-- =====================================================================
-- Trinh do chuyen mon cua nguoi dung (Thac sy / Dai hoc / Cao dang).
-- Khai trong Thong tin ca nhan hoac Cau hinh -> Nguoi dung; bao cao thang
-- tu dien vao muc "Trinh do chuyen mon" cua DD truong.
-- =====================================================================

alter table nguoi_dung add column trinh_do text;
