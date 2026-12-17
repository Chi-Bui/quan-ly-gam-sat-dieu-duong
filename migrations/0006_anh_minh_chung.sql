-- =====================================================================
-- Anh minh chung cho tung muc bang kiem cua phieu giam sat.
--
-- Nguoi giam sat dung dien thoai chup thang tai giuong benh (hoac chon anh
-- co san trong may) de chung minh muc do dat / khong dat: sai sot ve vo
-- khuan, nhan thuoc, day truyen, ho so... Truoc day chi co cot ghi_chu
-- bang chu, tranh cai lai khong co bang chung.
--
-- Luu MANG JSON duong dan, vi du:
--   ["/api/tep/anh-minh-chung/1788-a1b2.jpg","/api/tep/anh-minh-chung/1788-c3d4.jpg"]
-- Anh nam o bucket R2 rieng 'nurse103-anh-minh-chung' (binding ANH), da duoc
-- nen ngay tren may nguoi dung (canh dai 1280px, JPEG) truoc khi tai len.
--
-- null / chuoi rong = muc do khong co anh - dung voi toan bo phieu cu.
-- =====================================================================

alter table giam_sat_chi_tiet add column anh_minh_chung text;
