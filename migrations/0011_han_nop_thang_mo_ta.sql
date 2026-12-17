-- =====================================================================
-- CAP NHAT MO TA HAN NOP BAO CAO THANG
--
-- Truoc day han nop tinh sang "thang ke tiep"; nay tinh trong CHINH thang cua
-- ky bao cao (VD ky 9/2026 -> 26/9 - 30/9). Sua lai mo ta cho khop, khong doi
-- gia tri da cau hinh.
-- =====================================================================

update cai_dat set mo_ta = 'Ngay bat dau nhan bao cao thang (ngay trong thang bao cao)'
 where khoa = 'han_nop_bao_cao_thang_tu';
update cai_dat set mo_ta = 'Han chot nop bao cao thang (ngay trong thang bao cao)'
 where khoa = 'han_nop_bao_cao_thang_den';
