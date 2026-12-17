-- =====================================================================
-- Ngay nghi le Viet Nam tinh TU DONG theo Dieu 112 Bo luat Lao dong 2019.
--
-- Danh sach 11 ngay (ke ca Tet Am lich va Gio To phai doi lich am) do
-- chung/ngay-le-vn.js tinh ra, khong luu vao CSDL - nam nao cung dung.
-- Khoa duoi day chi de BAT/TAT co che do.
--
-- Khoa 'bao_cao_ngay_nghi_le' van giu nguyen y nghia: ngay nghi BO SUNG
-- nhap tay (nghi bu, lich nghi dai do Chinh phu cong bo, nghi rieng cua vien).
-- =====================================================================

insert into cai_dat (khoa, gia_tri, mo_ta) values
  ('bao_cao_ngay_le_tu_dong', '1',
   'Tu dong ap dung ngay nghi le Viet Nam (Dieu 112 BLLD 2019)');

update cai_dat
   set mo_ta = 'Ngay nghi BO SUNG ngoai le chinh thuc, dang YYYY-MM-DD cach nhau dau phay'
 where khoa = 'bao_cao_ngay_nghi_le';
