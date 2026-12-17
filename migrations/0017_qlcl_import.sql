-- =====================================================================
-- Nguon goc phieu: danh dau phieu duoc NHAP TU HE THONG NGOAI (QLCL-v3).
--
-- Nut "Lay du lieu" ben Cau hinh doc bang gs_vst tren Supabase cua QLCL-v3
-- roi ghi vao vst_phieu. De bam nut nhieu lan khong tao trung, moi phieu nhap
-- ve giu lai ID goc ben QLCL: (nguon, nguon_id) la duy nhat.
--
--   nguon    : 'qlcl_vst' (con danh cho cac loai giam sat khac sau nay)
--   nguon_id : khoa chinh (uuid) cua ban ghi ben QLCL, NULL voi phieu nhap tay
-- =====================================================================

alter table vst_phieu add column nguon    text;
alter table vst_phieu add column nguon_id text;

-- Chi rang buoc duy nhat voi phieu co nguon; phieu nhap tay (nguon NULL) khong dinh gi.
create unique index vst_phieu_nguon_idx on vst_phieu (nguon, nguon_id) where nguon is not null;
