-- =====================================================================
-- Ten nguoi giam sat GIU NGUYEN theo QLCL.
--
-- Phieu nhap tay tren he thong nay dung nguoi_giam_sat_id (join sang
-- nguoi_dung). Phieu nhap tu QLCL: nguoi giam sat khong co tai khoan o day
-- -> luu ten dang text tu do vao cot nay; phan hien thi uu tien cot nay
-- (coalesce(nguoi_giam_sat_ten, u.ho_ten)).
--
-- Tach rieng khoi 0017 vi 0017 da duoc ap tren remote; D1 khong chay lai
-- migration da ghi nhan.
-- =====================================================================

alter table vst_phieu add column nguoi_giam_sat_ten text;
