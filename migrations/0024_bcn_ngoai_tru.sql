-- =====================================================================
-- Bao cao ngay khoi lam sang: tach ngoai tru.
--   dd_ngoai_tru     so DD cham soc nguoi benh ngoai tru trong ngay
--   so_bn_ngoai_tru  so nguoi benh dieu tri ngoai tru
-- truc_tiep_cham_soc tu nay = so DD truc tiep cham soc NB NOI TRU
--   = co mat - vong ngoai - dd_ngoai_tru (phieu cu: dd_ngoai_tru = 0, khong doi).
-- so_bn_dieu_tri giu nguyen y nghia = so NB dieu tri noi tru.
-- =====================================================================

alter table bao_cao_ngay add column dd_ngoai_tru integer not null default 0;
alter table bao_cao_ngay add column so_bn_ngoai_tru integer not null default 0;
