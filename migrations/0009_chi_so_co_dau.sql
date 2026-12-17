-- =====================================================================
-- SUA TEN CHI SO BAO CAO THANG SANG TIENG VIET CO DAU
--
-- Seed ban dau (0002) nhap ten/nhom/don vi tinh khong dau nen form bao cao
-- hien "So su co y khoa...", nhom "An toan"... Cap nhat lai theo tung MA de
-- hien dung tieng Viet co dau. Chi doi ten/nhom/don_vi_tinh, khong dung toi
-- gia tri da nhap (bao_cao_gia_tri) vi lien ket qua chi_so_id.
-- =====================================================================

update chi_so_bao_cao set ten = 'Tổng số điều dưỡng, hộ sinh, kỹ thuật viên', don_vi_tinh = 'người', nhom = 'Nhân lực' where ma = 'NS01';
update chi_so_bao_cao set ten = 'Số điều dưỡng nghỉ chế độ trong tháng',      don_vi_tinh = 'người', nhom = 'Nhân lực' where ma = 'NS02';
update chi_so_bao_cao set ten = 'Số điều dưỡng được đào tạo trong tháng',     don_vi_tinh = 'người', nhom = 'Nhân lực' where ma = 'NS03';

update chi_so_bao_cao set ten = 'Tổng số người bệnh điều trị nội trú', don_vi_tinh = 'người', nhom = 'Chăm sóc' where ma = 'CS01';
update chi_so_bao_cao set ten = 'Số ngày điều trị',                    don_vi_tinh = 'ngày',  nhom = 'Chăm sóc' where ma = 'CS02';
update chi_so_bao_cao set ten = 'Số người bệnh chăm sóc cấp I',        don_vi_tinh = 'người', nhom = 'Chăm sóc' where ma = 'CS03';
update chi_so_bao_cao set ten = 'Số người bệnh chăm sóc cấp II',       don_vi_tinh = 'người', nhom = 'Chăm sóc' where ma = 'CS04';
update chi_so_bao_cao set ten = 'Số người bệnh chăm sóc cấp III',      don_vi_tinh = 'người', nhom = 'Chăm sóc' where ma = 'CS05';

update chi_so_bao_cao set ten = 'Số lượt tiêm truyền thực hiện',          don_vi_tinh = 'lượt', nhom = 'Kỹ thuật' where ma = 'KT01';
update chi_so_bao_cao set ten = 'Số lượt thay băng, chăm sóc vết thương', don_vi_tinh = 'lượt', nhom = 'Kỹ thuật' where ma = 'KT02';
update chi_so_bao_cao set ten = 'Số lượt chăm sóc hỗ trợ hô hấp',         don_vi_tinh = 'lượt', nhom = 'Kỹ thuật' where ma = 'KT03';

update chi_so_bao_cao set ten = 'Số lượt tự giám sát quy trình kỹ thuật', don_vi_tinh = 'lượt', nhom = 'Giám sát' where ma = 'GS01';
update chi_so_bao_cao set ten = 'Tỉ lệ tuân thủ vệ sinh tay',             don_vi_tinh = '%',    nhom = 'Giám sát' where ma = 'GS02';

update chi_so_bao_cao set ten = 'Số sự cố y khoa liên quan điều dưỡng', don_vi_tinh = 'ca', nhom = 'An toàn' where ma = 'AT01';
update chi_so_bao_cao set ten = 'Số ca loét tỳ đè mới phát sinh',        don_vi_tinh = 'ca', nhom = 'An toàn' where ma = 'AT02';
update chi_so_bao_cao set ten = 'Số ca ngã trong bệnh viện',            don_vi_tinh = 'ca', nhom = 'An toàn' where ma = 'AT03';

update chi_so_bao_cao set ten = 'Tỉ lệ người bệnh hài lòng với chăm sóc', don_vi_tinh = '%', nhom = 'Hài lòng' where ma = 'HL01';

update chi_so_bao_cao set ten = 'Khó khăn, kiến nghị trong tháng', nhom = 'Nhận xét' where ma = 'KH01';
