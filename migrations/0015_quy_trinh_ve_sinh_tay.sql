-- =====================================================================
-- Them quy trinh "Ve sinh tay thuong quy (6 buoc)" vao danh muc Quy trinh
-- ky thuat (dung cho tab "Quy trinh ky thuat" cua Giam sat - cham diem).
--
-- KHAC module Giam sat tuan thu ve sinh tay (5 thoi diem, cham theo co hoi):
-- day la bang kiem CHAM DIEM ky thuat rua tay thuong quy 6 buoc theo Bo Y te,
-- tong diem chuan 10. Nguoi dung co the sua noi dung trong Cau hinh -> Quy
-- trinh ky thuat.
-- =====================================================================

insert into quy_trinh_ky_thuat (ma, ten, nhom, tong_diem_chuan) values
  ('QT01', 'Quy trình vệ sinh tay thường quy (6 bước)', 'Kiểm soát nhiễm khuẩn', 10);

insert into bang_kiem_muc (quy_trinh_id, ma_muc, thu_tu, noi_dung, diem_toi_da, la_nhom) values
  ((select id from quy_trinh_ky_thuat where ma='QT01'), '1', 1, 'Chuẩn bị', 2, true),
  ((select id from quy_trinh_ky_thuat where ma='QT01'), '1.1', 2, 'Chuẩn bị phương tiện: nước sạch, xà phòng hoặc dung dịch sát khuẩn tay chứa cồn, khăn lau tay dùng một lần.', 1, false),
  ((select id from quy_trinh_ky_thuat where ma='QT01'), '1.2', 3, 'Tháo bỏ trang sức ở tay (nhẫn, đồng hồ); móng tay cắt ngắn, không sơn móng.', 1, false),

  ((select id from quy_trinh_ky_thuat where ma='QT01'), '2', 4, 'Sáu bước chà tay', 7, true),
  ((select id from quy_trinh_ky_thuat where ma='QT01'), '2.1', 5, 'Bước 1: Làm ướt hai bàn tay, lấy xà phòng/dung dịch sát khuẩn; chà hai lòng bàn tay vào nhau.', 1, false),
  ((select id from quy_trinh_ky_thuat where ma='QT01'), '2.2', 6, 'Bước 2: Chà lòng bàn tay này lên mu và kẽ ngoài các ngón của bàn tay kia và ngược lại.', 1, false),
  ((select id from quy_trinh_ky_thuat where ma='QT01'), '2.3', 7, 'Bước 3: Chà hai lòng bàn tay vào nhau, miết mạnh các kẽ trong của các ngón tay.', 1, false),
  ((select id from quy_trinh_ky_thuat where ma='QT01'), '2.4', 8, 'Bước 4: Chà mặt ngoài các ngón tay của bàn tay này vào lòng bàn tay kia.', 1, false),
  ((select id from quy_trinh_ky_thuat where ma='QT01'), '2.5', 9, 'Bước 5: Xoay ngón cái của bàn tay này trong lòng bàn tay kia và ngược lại.', 1, false),
  ((select id from quy_trinh_ky_thuat where ma='QT01'), '2.6', 10, 'Bước 6: Xoay các đầu ngón tay của bàn tay này trong lòng bàn tay kia và ngược lại.', 1, false),
  ((select id from quy_trinh_ky_thuat where ma='QT01'), '2.7', 11, 'Bảo đảm thời gian: mỗi bước chà tối thiểu 5 lần; tổng thời gian tối thiểu theo quy định (rửa với nước 30–60 giây, sát khuẩn cồn 20–30 giây).', 1, false),

  ((select id from quy_trinh_ky_thuat where ma='QT01'), '3', 12, 'Hoàn tất', 1, true),
  ((select id from quy_trinh_ky_thuat where ma='QT01'), '3.1', 13, 'Tráng tay dưới vòi nước và làm khô bằng khăn dùng một lần (nếu rửa với nước); không chạm lại vào vòi/bề mặt bẩn; tay khô sạch trước khi thao tác.', 1, false);
