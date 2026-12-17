-- =====================================================================
-- Bao cao nghien cuu khoa hoc: them "Cap thuc hien" cua de tai.
-- Gia tri: co_so | hoc_vien | bo | nha_nuoc (nhan hien thi o
-- src/lib/constants.js -> CAP_DE_TAI). De trong voi de tai cu.
-- =====================================================================
alter table bao_cao_nckh add column cap_thuc_hien text;
