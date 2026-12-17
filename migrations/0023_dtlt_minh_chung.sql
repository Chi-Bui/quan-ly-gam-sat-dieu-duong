-- =====================================================================
-- Bao cao dao tao lien tuc: them nguoi bao cao / huong dan (giang vien),
-- anh minh chung (nhieu anh, mang JSON cac duong dan R2) va file bai giang.
-- =====================================================================

alter table bao_cao_dtlt add column nguoi_huong_dan text;
alter table bao_cao_dtlt add column anh_minh_chung text;      -- JSON: ["/api/tep/anh-minh-chung/..", ...]
alter table bao_cao_dtlt add column file_bai_giang text;      -- duong dan R2: /api/tep/bai-giang/..
alter table bao_cao_dtlt add column ten_file_bai_giang text;  -- ten goc de hien thi
