-- =====================================================================
-- THEM THONG TIN HO SO CHO TAI KHOAN NGUOI DUNG
--
-- Tai khoan truoc day chi co ho_ten + chuc_vu. Bo sung nam sinh, gioi tinh,
-- cap bac, so dien thoai va chung chi quan ly dieu duong (Da co/Chua co) de
-- bieu mau bao cao thang tu dien phan "Dieu duong truong" tu tai khoan dang
-- dang nhap. Tat ca deu text, cho phep null (chua khai).
-- =====================================================================

alter table nguoi_dung add column nam_sinh       text;
alter table nguoi_dung add column gioi_tinh      text;
alter table nguoi_dung add column cap_bac        text;
alter table nguoi_dung add column so_dien_thoai  text;
alter table nguoi_dung add column chung_chi_qldd text;   -- 'Đã có' | 'Chưa có' | null
