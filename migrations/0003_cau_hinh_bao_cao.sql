-- =====================================================================
-- CAU HINH BAO CAO theo tung don vi + cac tham so he thong moi.
--
-- 1) don_vi mang them 5 co: don vi nay phai nop loai bao cao nao.
--    Gia tri mac dinh giu DUNG NET CU de khong don vi nao tu dung bi
--    them/bot viec sau khi nang cap:
--      bc_ngay      chi khoi lam sang (noi/ngoai) - dung nhu truoc
--      bc_thang     moi don vi
--      bc_dtlt/nckh moi don vi
--      bc_tong_hop  moi don vi
--
-- 2) cai_dat mang them han nop bao cao thang (tu ngay - den ngay), quy dinh
--    ngay phai bao cao ngay, va 3 moc canh bao hop dong / hoc viec / thu viec.
-- =====================================================================

alter table don_vi add column bc_ngay     integer not null default 0;
alter table don_vi add column bc_thang    integer not null default 1;
alter table don_vi add column bc_dtlt     integer not null default 1;
alter table don_vi add column bc_nckh     integer not null default 1;
alter table don_vi add column bc_tong_hop integer not null default 1;

update don_vi set bc_ngay = 1 where khoi in ('noi', 'ngoai');

-- ------------------------------------------------------------------ --
-- Tham so he thong moi
-- ------------------------------------------------------------------ --
insert into cai_dat (khoa, gia_tri, mo_ta) values
  ('han_nop_bao_cao_thang_tu',  '1',
   'Ngay bat dau nhan bao cao thang (ngay cua thang ke tiep)'),
  ('han_nop_bao_cao_thang_den', '5',
   'Han chot nop bao cao thang (ngay cua thang ke tiep)'),
  ('bao_cao_ngay_thu', '1,2,3,4,5',
   'Thu phai nop bao cao ngay; 1=Thu 2 ... 6=Thu 7, 7=Chu nhat'),
  ('bao_cao_ngay_nghi_le', '',
   'Ngay nghi le khong phai bao cao, dang YYYY-MM-DD cach nhau dau phay'),
  ('so_ngay_canh_bao_hd', '30',
   'Canh bao hop dong lao dong (LDHD) het han truoc bao nhieu ngay'),
  ('so_ngay_canh_bao_hoc_viec', '30',
   'Canh bao het thoi gian hoc viec truoc bao nhieu ngay'),
  ('so_ngay_canh_bao_thu_viec', '30',
   'Canh bao het thoi gian thu viec truoc bao nhieu ngay');

-- Khoa cu 'han_nop_bao_cao_ngay' (mot moc duy nhat) nay tach thanh tu - den.
-- Giu lai con so quan tri da dat: chuyen sang moc "den".
update cai_dat
   set gia_tri = coalesce(
         (select gia_tri from cai_dat c where c.khoa = 'han_nop_bao_cao_ngay'), gia_tri)
 where khoa = 'han_nop_bao_cao_thang_den';

delete from cai_dat where khoa = 'han_nop_bao_cao_ngay';
