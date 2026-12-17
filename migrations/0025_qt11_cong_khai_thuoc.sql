-- =====================================================================
-- Cap nhat bang kiem QT11 theo mau "BANG KIEM GIAM SAT CONG KHAI SU DUNG
-- THUOC" (Kem theo Ke hoach so 31/KH-PDD ngay 06/12/2024 cua Phong Dieu
-- duong): 17 noi dung, 4 giai doan, cham Dat / Khong dat.
--
-- Cham diem: moi noi dung 1 diem, tong diem chuan 17; dong giai doan
-- (la_nhom) chi de hien thi. (Cach danh gia "% muc dat": migration 0032.)
--
-- Giu so lieu cu: neu QT11 cu DA CO phieu giam sat thi KHONG sua bang kiem
-- cua no (phieu cu tro vao bang_kiem_muc cu) - doi ma thanh 'QT11-TT23' va
-- an khoi danh sach chon (active = 0), phieu cu van xem/thong ke duoc.
-- Neu chua co phieu nao thi xoa han ban cu.
-- =====================================================================

-- 1) Ban cu chua dung -> xoa
delete from bang_kiem_muc
 where quy_trinh_id in (select id from quy_trinh_ky_thuat q
                         where q.ma = 'QT11'
                           and not exists (select 1 from giam_sat g where g.quy_trinh_id = q.id));
delete from quy_trinh_ky_thuat
 where ma = 'QT11'
   and not exists (select 1 from giam_sat g where g.quy_trinh_id = quy_trinh_ky_thuat.id);

-- 2) Ban cu da co phieu -> luu tru
update quy_trinh_ky_thuat
   set ma = 'QT11-TT23',
       ten = ten || ' (bảng kiểm cũ)',
       active = 0
 where ma = 'QT11';

-- 3) Ban moi
insert into quy_trinh_ky_thuat (ma, ten, nhom, tong_diem_chuan) values
  ('QT11', 'Giám sát công khai sử dụng thuốc của điều dưỡng', 'Dùng thuốc', 17);

insert into bang_kiem_muc (quy_trinh_id, ma_muc, thu_tu, noi_dung, diem_toi_da, la_nhom) values
  ((select id from quy_trinh_ky_thuat where ma='QT11'), 'I', 1, 'Giai đoạn chuẩn bị', 5, 1),
  ((select id from quy_trinh_ky_thuat where ma='QT11'), '1', 2, 'Xem kỹ chỉ định của bác sĩ, đối chiếu sổ sử dụng thuốc tổng hợp.', 1, 0),
  ((select id from quy_trinh_ky_thuat where ma='QT11'), '2', 3, 'Kiểm tra thông tin khai thác tiền sử dị ứng.', 1, 0),
  ((select id from quy_trinh_ky_thuat where ma='QT11'), '3', 4, 'Chuẩn bị đủ thuốc, phương tiện cho người bệnh dùng thuốc: sổ sử dụng thuốc, khay thuốc, dụng cụ, nước, thuốc, dung môi pha thuốc (chuẩn bị dung dịch tiêm cho người bệnh phải pha đúng dung môi, đủ thể tích và theo quy định của nhà sản xuất).', 1, 0),
  ((select id from quy_trinh_ky_thuat where ma='QT11'), '4', 5, 'Sắp xếp xe tiêm đảm bảo sạch sẽ, gọn gàng, dễ thấy, dễ lấy đúng quy định.', 1, 0),
  ((select id from quy_trinh_ky_thuat where ma='QT11'), '5', 6, 'Chuẩn bị sẵn sàng hộp thuốc cấp cứu xử trí phản vệ.', 1, 0),

  ((select id from quy_trinh_ky_thuat where ma='QT11'), 'II', 7, 'Trước khi người bệnh dùng thuốc', 5, 1),
  ((select id from quy_trinh_ky_thuat where ma='QT11'), '6', 8, 'Hỏi lại tiền sử dị ứng thuốc của người bệnh (Bác có tiền sử dị ứng trước đó không?).', 1, 0),
  ((select id from quy_trinh_ky_thuat where ma='QT11'), '7', 9, 'Công khai, thông báo thuốc dùng hàng ngày cho từng người bệnh trước khi dùng thuốc.', 1, 0),
  ((select id from quy_trinh_ky_thuat where ma='QT11'), '8', 10, 'Yêu cầu người bệnh hoặc người nhà ký nhận vào phiếu công khai sử dụng thuốc.', 1, 0),
  ((select id from quy_trinh_ky_thuat where ma='QT11'), '9', 11, 'Hướng dẫn, giải thích thông báo cho người bệnh tuân thủ điều trị.', 1, 0),
  ((select id from quy_trinh_ky_thuat where ma='QT11'), '10', 12, 'Kiểm tra thuốc (tên thuốc, nồng độ, hàm lượng, liều dùng một lần, số lần dùng thuốc trong 24 giờ, khoảng cách giữa các lần dùng thuốc, thời điểm dùng thuốc và đường dùng thuốc) so với chỉ định, kiểm tra hạn sử dụng và chất lượng cảm quan của thuốc. Khi phát hiện những bất thường trong y lệnh như chỉ định sử dụng thuốc quá liều quy định, đường dùng không hợp lý hoặc dùng nhiều thuốc đồng thời gây tương tác hoặc hai thuốc có cùng hoạt chất trong một đơn thuốc hoặc trong cùng một ngày… điều dưỡng viên phải báo cáo với thầy thuốc điều trị hoặc thầy thuốc trực.', 1, 0),

  ((select id from quy_trinh_ky_thuat where ma='QT11'), 'III', 13, 'Khi người bệnh dùng thuốc', 4, 1),
  ((select id from quy_trinh_ky_thuat where ma='QT11'), '11', 14, 'Thực hiện 5 đúng khi sử dụng thuốc (đúng người bệnh, đúng thuốc, đúng đường dùng, đúng thời gian, đúng liều – NVYT cần hỏi tên người bệnh, năm sinh, địa chỉ đối chiếu thông tin giữa phiếu công khai sử dụng thuốc và sổ tổng hợp sử dụng thuốc).', 1, 0),
  ((select id from quy_trinh_ky_thuat where ma='QT11'), '12', 15, 'Điều dưỡng phát thuốc, hướng dẫn sử dụng và xác nhận/chứng kiến người bệnh dùng thuốc.', 1, 0),
  ((select id from quy_trinh_ky_thuat where ma='QT11'), '13', 16, 'Ghi tên thuốc, hàm lượng được pha vào chai dịch và đánh dấu số thứ tự chai dịch truyền (nếu có).', 1, 0),
  ((select id from quy_trinh_ky_thuat where ma='QT11'), '14', 17, 'Ghi tên thuốc, tốc độ truyền, thời gian bắt đầu truyền với thuốc dùng đường truyền tĩnh mạch.', 1, 0),

  ((select id from quy_trinh_ky_thuat where ma='QT11'), 'IV', 18, 'Sau khi người bệnh dùng thuốc', 3, 1),
  ((select id from quy_trinh_ky_thuat where ma='QT11'), '15', 19, 'Theo dõi, kịp thời xử trí bất thường.', 1, 0),
  ((select id from quy_trinh_ky_thuat where ma='QT11'), '16', 20, 'Gạch/đánh dấu trên sổ sử dụng thuốc khi thực hiện thuốc cho người bệnh.', 1, 0),
  ((select id from quy_trinh_ky_thuat where ma='QT11'), '17', 21, 'Ký tên điều dưỡng xác nhận trên phiếu công khai sử dụng thuốc của người bệnh.', 1, 0);
