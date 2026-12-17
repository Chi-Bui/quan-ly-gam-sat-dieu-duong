-- =====================================================================
-- THEM NGUOI TAO CHO BAO CAO THANG
--
-- Quy tac phan quyen moi: bao cao / giam sat chi NGUOI TAO moi sua/xoa
-- duoc, admin toan quyen. Cac bang giam_sat / bao_cao_ngay / bao_cao_dtlt /
-- bao_cao_nckh da co cot nguoi tao (nguoi_giam_sat_id, nguoi_bao_cao_id).
-- Rieng bao_cao_thang moi don vi 1 phieu/ky, truoc day khong ghi nguoi tao,
-- nen bo sung cot nay.
--
-- Backfill: phieu da tung nop thi nguoi nop chinh la nguoi tao. Phieu nhap
-- chua nop khong co dau vet nguoi tao -> de null, chi admin sua duoc (co the
-- xoa tao lai). He thong con moi nen so nay khong dang ke.
-- =====================================================================

alter table bao_cao_thang add column nguoi_tao_id integer references nguoi_dung(id);

update bao_cao_thang
   set nguoi_tao_id = nguoi_nop_id
 where nguoi_tao_id is null and nguoi_nop_id is not null;
