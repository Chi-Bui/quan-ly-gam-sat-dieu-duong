-- So dieu duong cua tung don vi, khai trong Cau hinh -> Don vi / khoa.
-- Mac dinh 0 (chua khai).
alter table don_vi add column so_dieu_duong integer not null default 0;
