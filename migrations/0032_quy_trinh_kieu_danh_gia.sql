-- =====================================================================
-- Cach danh gia cua quy trinh ky thuat (cot kieu_danh_gia):
--   'diem'      - nhu cu: cham diem, ket qua DAT/KHONG DAT theo nguong.
--   'ti_le_dat' - chi tick Dat/Khong dat, ket qua = ti le % so muc dat.
-- QT11 (Giam sat cong khai su dung thuoc - migration 0025) dung 'ti_le_dat'.
--
-- Tach rieng khoi 0025: ban 0025 da chay tren CSDL that truoc khi cot nay
-- duoc them vao, nen sua 0025 khong co tac dung.
-- =====================================================================
alter table quy_trinh_ky_thuat add column kieu_danh_gia text not null default 'diem';

update quy_trinh_ky_thuat set kieu_danh_gia = 'ti_le_dat' where ma = 'QT11';
