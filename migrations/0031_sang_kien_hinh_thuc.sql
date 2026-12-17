-- =====================================================================
-- Sang kien: them HINH THUC (chon mot hoac ca hai):
--   dang_ky  - Dang ky sang kien, cai tien -> cap / ngay cong nhan, xep loai
--   hoi_thao - Tham gia hoi thao          -> dat giai
-- Sang kien da nhap truoc day deu la dang ky (dang_ky = 1).
-- =====================================================================
alter table bao_cao_sang_kien add column dang_ky  integer not null default 1;
alter table bao_cao_sang_kien add column hoi_thao integer not null default 0;
alter table bao_cao_sang_kien add column dat_giai text
  check (dat_giai in ('xuat_sac','nhat','nhi','ba','khuyen_khich','khong_dat'));
