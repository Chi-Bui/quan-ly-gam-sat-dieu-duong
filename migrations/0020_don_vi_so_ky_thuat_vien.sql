-- =====================================================================
-- So ky thuat vien cua tung don vi, khai trong DANH MUC (Cau hinh -> Don vi / khoa).
--
-- Song song voi giuong_ke_hoach: mot con so gan nhu khong doi, khai mot lan
-- de cac bao cao / thong ke dung lai. Mac dinh 0 (chua khai).
-- =====================================================================

alter table don_vi add column so_ky_thuat_vien integer not null default 0;
