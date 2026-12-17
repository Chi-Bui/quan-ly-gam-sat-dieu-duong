-- =====================================================================
-- SEED danh muc: co quan ban hanh, chi so
-- bao cao thang, 10 quy trinh ky thuat + bang kiem.
--
-- Chuyen nguyen van tu phan 3/5 va 4/5 cua supabase/schema.sql. D1 chi chay
-- moi tep migration DUNG MOT LAN nen da bo cac chot chong chay lai cua ban
-- Postgres.
--
-- KHI CHUYEN DU LIEU THAT tu Supabase sang thi BO QUA tep nay:
-- xem scripts/chuyen-du-lieu.mjs va huong dan trong README.
-- =====================================================================

-- ------------------------------------------------------------------ --
-- DON VI: ban mau KHONG kem danh sach khoa/phong. Quan tri vien tu them
-- (Cau hinh > Don vi, hoac nhap Excel) sau khi trien khai.

-- ------------------------------------------------------------------ --
-- CO QUAN BAN HANH VAN BAN
-- ------------------------------------------------------------------ --

insert into co_quan_ban_hanh (ten, cap) values
  ('Quoc hoi',                    'trung_uong'),
  ('Chinh phu',                   'trung_uong'),
  ('Bo Y te',                     'bo'),
  ('Bo Quoc phong',               'bo'),
  ('Cuc Quan y',                  'bo'),
  ('So Y te',                     'so'),
  ('Hoi Dieu duong Viet Nam',     'trung_uong'),
  ('Benh vien',                   'benh_vien'),
  ('Phong Dieu duong',            'benh_vien');

-- ------------------------------------------------------------------ --
-- CHI SO BAO CAO THANG (Phong DD sua/them/an trong module Cau hinh)
-- ------------------------------------------------------------------ --

insert into chi_so_bao_cao (ma, ten, don_vi_tinh, nhom, kieu_du_lieu, thu_tu) values
  ('NS01', 'Tong so dieu duong, ho sinh, ky thuat vien', 'nguoi', 'Nhan luc',   'so',    10),
  ('NS02', 'So dieu duong nghi che do trong thang',      'nguoi', 'Nhan luc',   'so',    20),
  ('NS03', 'So dieu duong duoc dao tao trong thang',     'nguoi', 'Nhan luc',   'so',    30),
  ('CS01', 'Tong so nguoi benh dieu tri noi tru',        'nguoi', 'Cham soc',   'so',   110),
  ('CS02', 'So ngay dieu tri',                           'ngay',  'Cham soc',   'so',   120),
  ('CS03', 'So nguoi benh cham soc cap I',               'nguoi', 'Cham soc',   'so',   130),
  ('CS04', 'So nguoi benh cham soc cap II',              'nguoi', 'Cham soc',   'so',   140),
  ('CS05', 'So nguoi benh cham soc cap III',             'nguoi', 'Cham soc',   'so',   150),
  ('KT01', 'So luot tiem truyen thuc hien',              'luot',  'Ky thuat',   'so',   210),
  ('KT02', 'So luot thay bang, cham soc vet thuong',     'luot',  'Ky thuat',   'so',   220),
  ('KT03', 'So luot cham soc ho tro ho hap',             'luot',  'Ky thuat',   'so',   230),
  ('GS01', 'So luot tu giam sat quy trinh ky thuat',     'luot',  'Giam sat',   'so',   310),
  ('GS02', 'Ti le tuan thu ve sinh tay',                 '%',     'Giam sat',   'ti_le',320),
  ('AT01', 'So su co y khoa lien quan dieu duong',       'ca',    'An toan',    'so',   410),
  ('AT02', 'So ca loet ty de moi phat sinh',             'ca',    'An toan',    'so',   420),
  ('AT03', 'So ca nga trong benh vien',                  'ca',    'An toan',    'so',   430),
  ('HL01', 'Ti le nguoi benh hai long voi cham soc',     '%',     'Hai long',   'ti_le',510),
  ('KH01', 'Kho khan, kien nghi trong thang',            '',      'Nhan xet',   'text', 610);

-- ------------------------------------------------------------------ --
-- TAI KHOAN: ban mau KHONG tao san tai khoan nao. Nguoi dau tien mo app
-- se tao tai khoan Quan tri he thong (admin) tren man hinh khoi tao.

-- ------------------------------------------------------------------ --
-- QUY TRINH KY THUAT + BANG KIEM (10 quy trinh, 129 muc)
-- ------------------------------------------------------------------ --

insert into quy_trinh_ky_thuat (ma, ten, nhom, tong_diem_chuan) values
  ('QT02', 'Kỹ thuật tiêm bắp thịt', 'Tiêm truyền', 10),
  ('QT03', 'Kỹ thuật tiêm tĩnh mạch', 'Tiêm truyền', 10),
  ('QT04', 'Kỹ thuật lấy máu tĩnh mạch làm xét nghiệm', 'Xét nghiệm', 10),
  ('QT05', 'Kỹ thuật thay băng vết thương sạch', 'Chăm sóc', 10),
  ('QT06', 'Quy trình ghi điện tim cho người bệnh', 'Cận lâm sàng', 10),
  ('QT07', 'Kỹ thuật truyền dịch tĩnh mạch', 'Tiêm truyền', 10),
  ('QT08', 'Kỹ thuật vỗ rung lồng ngực cho người bệnh', 'Chăm sóc', 10),
  ('QT09', 'Kỹ thuật cho người bệnh uống thuốc (thuốc viên)', 'Dùng thuốc', 10),
  ('QT10', 'Quy trình cho người bệnh thở oxy (kiểu gọng kính)', 'Chăm sóc', 10),
  ('QT11', 'Giám sát sử dụng thuốc trên người bệnh', 'Dùng thuốc', 10);

-- QT02: Kỹ thuật tiêm bắp thịt
insert into bang_kiem_muc (quy_trinh_id, ma_muc, thu_tu, noi_dung, diem_toi_da, la_nhom) values
  ((select id from quy_trinh_ky_thuat where ma='QT02'), '1', 1, 'Công tác chuẩn bị', 2.5, true),
  ((select id from quy_trinh_ky_thuat where ma='QT02'), '1.1', 2, 'Điều dưỡng viên trang phục đầy đủ theo quy định, vệ sinh tay.', 0.5, false),
  ((select id from quy_trinh_ky_thuat where ma='QT02'), '1.2', 3, 'Chuẩn bị dụng cụ: xe tiêm theo quy định; kiểm tra thuốc (tên thuốc, hạn dùng).', 1, false),
  ((select id from quy_trinh_ky_thuat where ma='QT02'), '1.3', 4, 'Chuẩn bị NB: giải thích, động viên để NB hợp tác; hướng dẫn tư thế thích hợp, thực hiện 5 đúng.', 1, false),
  ((select id from quy_trinh_ky_thuat where ma='QT02'), '2', 5, 'Các bước tiến hành kỹ thuật', 7.5, true),
  ((select id from quy_trinh_ky_thuat where ma='QT02'), '2.1', 6, 'Kiểm tra lại thuốc, sát khuẩn ống thuốc, bẻ ống thuốc, đặt vào khay tiêm.', 1, false),
  ((select id from quy_trinh_ky_thuat where ma='QT02'), '2.2', 7, 'Kiểm tra bơm tiêm, kim lấy thuốc; hút thuốc vào bơm tiêm, thay kim tiêm, đuổi khí, đặt bơm tiêm vào khay.', 1, false),
  ((select id from quy_trinh_ky_thuat where ma='QT02'), '2.3', 8, 'Bộc lộ vùng tiêm; xác định vị trí tiêm; sát khuẩn từ trong ra ngoài theo hình xoáy ốc 2 lần.', 1, false),
  ((select id from quy_trinh_ky_thuat where ma='QT02'), '2.4', 9, 'Vệ sinh tay; tiêm thuốc đúng kỹ thuật (2 nhanh 1 chậm), vừa tiêm vừa hỏi/quan sát NB, rút bơm tiêm, sát khuẩn lại vị trí tiêm.', 3, false),
  ((select id from quy_trinh_ky_thuat where ma='QT02'), '2.5', 10, 'Giúp NB về tư thế thoải mái; hướng dẫn theo dõi tác dụng phụ của thuốc; cảm ơn NB.', 1, false),
  ((select id from quy_trinh_ky_thuat where ma='QT02'), '2.6', 11, 'Thu dọn dụng cụ, vệ sinh tay và ghi hồ sơ.', 0.5, false);

-- QT03: Kỹ thuật tiêm tĩnh mạch
insert into bang_kiem_muc (quy_trinh_id, ma_muc, thu_tu, noi_dung, diem_toi_da, la_nhom) values
  ((select id from quy_trinh_ky_thuat where ma='QT03'), '1', 1, 'Công tác chuẩn bị', 2.5, true),
  ((select id from quy_trinh_ky_thuat where ma='QT03'), '1.1', 2, 'Điều dưỡng đội mũ, đeo khẩu trang, vệ sinh tay.', 0.5, false),
  ((select id from quy_trinh_ky_thuat where ma='QT03'), '1.2', 3, 'Chuẩn bị dụng cụ: xe tiêm theo quy định; thuốc theo y lệnh.', 1, false),
  ((select id from quy_trinh_ky_thuat where ma='QT03'), '1.3', 4, 'Chuẩn bị NB: giải thích, động viên để NB hợp tác; hướng dẫn tư thế thích hợp, thực hiện 5 đúng.', 1, false),
  ((select id from quy_trinh_ky_thuat where ma='QT03'), '2', 5, 'Các bước tiến hành kỹ thuật', 7.5, true),
  ((select id from quy_trinh_ky_thuat where ma='QT03'), '2.1', 6, 'Sát khuẩn ống thuốc, bẻ ống, hút thuốc vào bơm tiêm, thay kim, đuổi khí, đặt vào khay tiêm.', 1, false),
  ((select id from quy_trinh_ky_thuat where ma='QT03'), '2.2', 7, 'Bộc lộ vùng tiêm, xác định vị trí tiêm, đặt dây garo.', 1, false),
  ((select id from quy_trinh_ky_thuat where ma='QT03'), '2.3', 8, 'Buộc garo trên vị trí tiêm 5-10 cm, sát khuẩn từ trong ra ngoài 2 lần theo hình xoáy ốc. Vệ sinh tay.', 1, false),
  ((select id from quy_trinh_ky_thuat where ma='QT03'), '2.4', 9, 'Một tay kéo căng da, một tay cầm bơm tiêm đâm góc 15-30°, rút thấy máu trào vào đốc kim, tháo dây garo.', 1, false),
  ((select id from quy_trinh_ky_thuat where ma='QT03'), '2.5', 10, 'Bơm thuốc từ từ, quan sát sắc mặt NB. Hết thuốc rút kim nhanh, đặt bông vô khuẩn, hướng dẫn NB giữ bông.', 1, false),
  ((select id from quy_trinh_ky_thuat where ma='QT03'), '2.6', 11, 'Giúp NB nằm tư thế thoải mái, dặn dò NB những điều cần thiết.', 1, false),
  ((select id from quy_trinh_ky_thuat where ma='QT03'), '2.7', 12, 'Thu dọn dụng cụ, vệ sinh tay.', 1, false),
  ((select id from quy_trinh_ky_thuat where ma='QT03'), '2.8', 13, 'Ghi hồ sơ.', 0.5, false);

-- QT04: Kỹ thuật lấy máu tĩnh mạch làm xét nghiệm
insert into bang_kiem_muc (quy_trinh_id, ma_muc, thu_tu, noi_dung, diem_toi_da, la_nhom) values
  ((select id from quy_trinh_ky_thuat where ma='QT04'), '1', 1, 'Công tác chuẩn bị', 2.5, true),
  ((select id from quy_trinh_ky_thuat where ma='QT04'), '1.1', 2, 'Điều dưỡng đội mũ, đeo khẩu trang, vệ sinh tay.', 0.5, false),
  ((select id from quy_trinh_ky_thuat where ma='QT04'), '1.2', 3, 'Chuẩn bị dụng cụ: xe lấy máu theo quy định; kiểm tra, đối chiếu phiếu chỉ định XN với thông tin NB; ghi thông tin NB trên ống máu và phiếu XN.', 1, false),
  ((select id from quy_trinh_ky_thuat where ma='QT04'), '1.3', 4, 'Chuẩn bị NB: thông báo, giải thích, hướng dẫn về thời gian, mục đích lấy máu XN; hỏi NB về chế độ ăn uống.', 1, false),
  ((select id from quy_trinh_ky_thuat where ma='QT04'), '2', 5, 'Các bước tiến hành kỹ thuật', 7.5, true),
  ((select id from quy_trinh_ky_thuat where ma='QT04'), '2.1', 6, 'Kiểm tra, xé vỏ bơm tiêm; đặt gối kê dưới vị trí lấy máu, chọn tĩnh mạch thích hợp, buộc dây ga rô (trên chỗ lấy máu 5-10 cm).', 1, false),
  ((select id from quy_trinh_ky_thuat where ma='QT04'), '2.2', 7, 'Sát khuẩn vị trí lấy máu bằng bông cồn theo hình xoáy ốc từ trong ra ngoài; hướng dẫn NB nắm chặt tay khi lấy máu.', 1, false),
  ((select id from quy_trinh_ky_thuat where ma='QT04'), '2.3', 8, 'Vệ sinh tay, mang găng tay.', 1, false),
  ((select id from quy_trinh_ky_thuat where ma='QT04'), '2.4', 9, 'Đâm kim góc 15-30°, rút nhẹ ruột bơm tiêm, lấy đủ lượng máu cần (tránh tạo bọt khí), tháo ga rô, rút kim nhanh, đặt bông khô, hướng dẫn NB giữ bông.', 1.5, false),
  ((select id from quy_trinh_ky_thuat where ma='QT04'), '2.5', 10, 'Dùng panh tháo kim bỏ vào hộp kháng thủng, bơm máu vào ống nghiệm đúng thứ tự (bơm chếch thành ống 45°), bỏ bơm tiêm vào thùng chất thải y tế.', 1, false),
  ((select id from quy_trinh_ky_thuat where ma='QT04'), '2.6', 11, 'Đậy nắp, đảo ngược ống máu nhẹ nhàng số lần phù hợp từng loại XN; đặt ống vào giá theo thứ tự, dán urgo cố định, dặn dò NB.', 1, false),
  ((select id from quy_trinh_ky_thuat where ma='QT04'), '2.7', 12, 'Đánh giá tình trạng NB; thu dọn dụng cụ, tháo găng, vệ sinh tay; ghi người lấy, giờ lấy vào phiếu XN.', 1, false);

-- QT05: Kỹ thuật thay băng vết thương sạch
insert into bang_kiem_muc (quy_trinh_id, ma_muc, thu_tu, noi_dung, diem_toi_da, la_nhom) values
  ((select id from quy_trinh_ky_thuat where ma='QT05'), '1', 1, 'Công tác chuẩn bị', 2.5, true),
  ((select id from quy_trinh_ky_thuat where ma='QT05'), '1.1', 2, 'Điều dưỡng đội mũ, đeo khẩu trang, vệ sinh tay.', 0.5, false),
  ((select id from quy_trinh_ky_thuat where ma='QT05'), '1.2', 3, 'Chuẩn bị dụng cụ: khẩu phần thay băng thường quy, NaCl 0,9%, Betadin, băng gạc vô khuẩn.', 1, false),
  ((select id from quy_trinh_ky_thuat where ma='QT05'), '1.3', 4, 'Chuẩn bị NB: giải thích, động viên NB hợp tác; xác định đúng NB bằng hỏi thông tin và đối chiếu y lệnh.', 1, false),
  ((select id from quy_trinh_ky_thuat where ma='QT05'), '2', 5, 'Các bước tiến hành kỹ thuật', 7.5, true),
  ((select id from quy_trinh_ky_thuat where ma='QT05'), '2.1', 6, 'Mở khẩu phần thay băng; đổ NaCl 0,9% và Betadin vào 2 bát inox; bộc lộ vị trí thay băng, trải nylon dưới vùng thay băng.', 1, false),
  ((select id from quy_trinh_ky_thuat where ma='QT05'), '2.2', 7, 'Vệ sinh tay, mang găng sạch.', 0.5, false),
  ((select id from quy_trinh_ky_thuat where ma='QT05'), '2.3', 8, 'Tháo bỏ băng cũ, nhận định tình trạng vết thương.', 0.5, false),
  ((select id from quy_trinh_ky_thuat where ma='QT05'), '2.4', 9, 'Tháo găng, vệ sinh tay, mang găng vô khuẩn; sắp xếp dụng cụ vô khuẩn thuận tiện cho thao tác.', 0.5, false),
  ((select id from quy_trinh_ky_thuat where ma='QT05'), '2.5', 10, 'Rửa vết thương bằng NaCl 0,9% (từ trên xuống, trong ra ngoài, không để 2 nỉa chạm nhau).', 1, false),
  ((select id from quy_trinh_ky_thuat where ma='QT05'), '2.6', 11, 'Thấm khô, ấn kiểm tra vết thương bằng gạc/bông cầu xem có dịch không.', 1, false),
  ((select id from quy_trinh_ky_thuat where ma='QT05'), '2.7', 12, 'Sát khuẩn vết thương bằng Betadin (như rửa bằng NaCl 0,9%).', 1, false),
  ((select id from quy_trinh_ky_thuat where ma='QT05'), '2.8', 13, 'Đặt gạc vô khuẩn che kín vết thương, dán băng dính; tháo bỏ nylon; giúp NB nằm thoải mái, dặn dò.', 1, false),
  ((select id from quy_trinh_ky_thuat where ma='QT05'), '2.9', 14, 'Thu dọn dụng cụ, tháo bỏ găng tay, vệ sinh tay.', 0.5, false),
  ((select id from quy_trinh_ky_thuat where ma='QT05'), '2.10', 15, 'Ghi hồ sơ.', 0.5, false);

-- QT06: Quy trình ghi điện tim cho người bệnh
insert into bang_kiem_muc (quy_trinh_id, ma_muc, thu_tu, noi_dung, diem_toi_da, la_nhom) values
  ((select id from quy_trinh_ky_thuat where ma='QT06'), '1', 1, 'Công tác chuẩn bị', 2.5, true),
  ((select id from quy_trinh_ky_thuat where ma='QT06'), '1.1', 2, 'Điều dưỡng đội mũ, đeo khẩu trang.', 0.5, false),
  ((select id from quy_trinh_ky_thuat where ma='QT06'), '1.2', 3, 'Chuẩn bị dụng cụ: kiểm tra máy điện tâm đồ, giấy ghi điện tim, chất dẫn điện (gel) hoặc nước muối sinh lý, gạc sạch.', 1, false),
  ((select id from quy_trinh_ky_thuat where ma='QT06'), '1.3', 4, 'Chuẩn bị NB: giải thích để NB yên tâm hợp tác; không dùng chất kích thích trước khi đo; nghỉ ngơi ít nhất 15 phút; nằm ngửa thoải mái, tháo vật dụng gây nhiễu.', 1, false),
  ((select id from quy_trinh_ky_thuat where ma='QT06'), '2', 5, 'Các bước tiến hành kỹ thuật', 7.5, true),
  ((select id from quy_trinh_ky_thuat where ma='QT06'), '2.1', 6, 'Vệ sinh tay; bộc lộ và vệ sinh da vùng đặt điện cực; lắp điện cực chi và trước tim (V1-V6) theo đúng quy định, bôi chất dẫn điện.', 2.5, false),
  ((select id from quy_trinh_ky_thuat where ma='QT06'), '2.2', 7, 'Nối dây tiếp đất, nối nguồn, bật máy, nhập thông tin NB, bật chống nhiễu, đảm bảo hình ảnh điện tâm đồ rõ nét.', 1, false),
  ((select id from quy_trinh_ky_thuat where ma='QT06'), '2.3', 8, 'Tiến hành ghi và in kết quả điện tâm đồ.', 1, false),
  ((select id from quy_trinh_ky_thuat where ma='QT06'), '2.4', 9, 'Tắt máy, giúp NB nằm thoải mái, dặn dò những điều cần thiết.', 1, false),
  ((select id from quy_trinh_ky_thuat where ma='QT06'), '2.5', 10, 'Thu dọn dụng cụ, vệ sinh tay.', 0.5, false),
  ((select id from quy_trinh_ky_thuat where ma='QT06'), '2.6', 11, 'Dán điện tâm đồ.', 0.5, false),
  ((select id from quy_trinh_ky_thuat where ma='QT06'), '2.7', 12, 'Ghi hồ sơ.', 1, false);

-- QT07: Kỹ thuật truyền dịch tĩnh mạch
insert into bang_kiem_muc (quy_trinh_id, ma_muc, thu_tu, noi_dung, diem_toi_da, la_nhom) values
  ((select id from quy_trinh_ky_thuat where ma='QT07'), '1', 1, 'Công tác chuẩn bị', 2.5, true),
  ((select id from quy_trinh_ky_thuat where ma='QT07'), '1.1', 2, 'Điều dưỡng đội mũ, đeo khẩu trang, vệ sinh tay.', 1, false),
  ((select id from quy_trinh_ky_thuat where ma='QT07'), '1.2', 3, 'Chuẩn bị dụng cụ: xe tiêm theo quy định, dịch truyền theo y lệnh.', 1, false),
  ((select id from quy_trinh_ky_thuat where ma='QT07'), '1.3', 4, 'Chuẩn bị NB: giải thích, động viên NB hợp tác; hướng dẫn tư thế thích hợp, thực hiện 5 đúng.', 0.5, false),
  ((select id from quy_trinh_ky_thuat where ma='QT07'), '2', 5, 'Các bước tiến hành kỹ thuật', 7.5, true),
  ((select id from quy_trinh_ky_thuat where ma='QT07'), '2.1', 6, 'Kiểm tra dịch truyền, dây truyền, kim luồn; sát khuẩn nắp chai, bật nắp; xé kim luồn và dây truyền, khoá dây cách bầu đếm giọt 10-15 cm.', 1, false),
  ((select id from quy_trinh_ky_thuat where ma='QT07'), '2.2', 7, 'Cắm dây truyền, treo chai dịch, cho dịch đầy 2/3 bầu đếm giọt, đuổi khí; xác định vị trí truyền, kê tay, ga rô trên vùng truyền 5-10 cm.', 1, false),
  ((select id from quy_trinh_ky_thuat where ma='QT07'), '2.3', 8, 'Sát khuẩn vị trí truyền từ trong ra ngoài 2 lần bằng cồn 70° theo hình xoáy ốc; vệ sinh tay.', 1, false),
  ((select id from quy_trinh_ky_thuat where ma='QT07'), '2.4', 9, 'Căng da, đưa kim vào tĩnh mạch, tháo ga rô, rút nòng kim, lắp dây truyền vào kim luồn; mở khoá cho dịch chảy chậm, quan sát NB.', 1, false),
  ((select id from quy_trinh_ky_thuat where ma='QT07'), '2.5', 10, 'Đặt gạc/bông vô khuẩn, cố định kim và dây truyền; điều chỉnh tốc độ theo y lệnh.', 1, false),
  ((select id from quy_trinh_ky_thuat where ma='QT07'), '2.6', 11, 'Giúp NB nằm thoải mái, dặn dò NB những điều cần thiết.', 1, false),
  ((select id from quy_trinh_ky_thuat where ma='QT07'), '2.7', 12, 'Thu dọn dụng cụ, vệ sinh tay.', 0.5, false),
  ((select id from quy_trinh_ky_thuat where ma='QT07'), '2.8', 13, 'Ghi hồ sơ: phiếu truyền dịch, gạch sổ thuốc.', 1, false);

-- QT08: Kỹ thuật vỗ rung lồng ngực cho người bệnh
insert into bang_kiem_muc (quy_trinh_id, ma_muc, thu_tu, noi_dung, diem_toi_da, la_nhom) values
  ((select id from quy_trinh_ky_thuat where ma='QT08'), '1', 1, 'Công tác chuẩn bị', 3, true),
  ((select id from quy_trinh_ky_thuat where ma='QT08'), '1.1', 2, 'Trang phục theo quy định, vệ sinh tay.', 1, false),
  ((select id from quy_trinh_ky_thuat where ma='QT08'), '1.2', 3, 'Chuẩn bị dụng cụ: máy hút, khay quả đậu, khăn tay, giấy lau, bộ đo huyết áp, ống nghe, gối kê lót.', 1, false),
  ((select id from quy_trinh_ky_thuat where ma='QT08'), '1.3', 4, 'Chuẩn bị NB: thông báo, giải thích quy trình cho NB (nếu tỉnh) hoặc người nhà; hướng dẫn tư thế thích hợp (ngồi, nằm ngửa, nghiêng phải/trái).', 1, false),
  ((select id from quy_trinh_ky_thuat where ma='QT08'), '2', 5, 'Các bước tiến hành kỹ thuật', 7, true),
  ((select id from quy_trinh_ky_thuat where ma='QT08'), '2.1', 6, 'Vỗ: hai bàn tay chụm ngón, khum lòng bàn tay vỗ đều lên thành ngực/vùng lưng; dùng lực bàn tay, hoạt động khớp cổ tay, vỗ nhẹ đều dịch chuyển.', 2, false),
  ((select id from quy_trinh_ky_thuat where ma='QT08'), '2.2', 7, 'Rung: duỗi bàn tay đặt lên thành ngực/vùng lưng, dùng lực rung của cơ cánh tay và vai; rung ở cuối thì hít vào kéo dài đến hết thì thở ra.', 2, false),
  ((select id from quy_trinh_ky_thuat where ma='QT08'), '2.3', 8, 'Hỗ trợ NB về tư thế thoải mái; dặn dò, cảm ơn NB đã hợp tác.', 1, false),
  ((select id from quy_trinh_ky_thuat where ma='QT08'), '2.4', 9, 'Thu dọn dụng cụ, vệ sinh tay.', 1, false),
  ((select id from quy_trinh_ky_thuat where ma='QT08'), '2.5', 10, 'Ghi hồ sơ và báo cáo.', 1, false);

-- QT09: Kỹ thuật cho người bệnh uống thuốc (thuốc viên)
insert into bang_kiem_muc (quy_trinh_id, ma_muc, thu_tu, noi_dung, diem_toi_da, la_nhom) values
  ((select id from quy_trinh_ky_thuat where ma='QT09'), '1', 1, 'Công tác chuẩn bị', 3, true),
  ((select id from quy_trinh_ky_thuat where ma='QT09'), '1.1', 2, 'Điều dưỡng đội mũ, đeo khẩu trang, vệ sinh tay.', 1, false),
  ((select id from quy_trinh_ky_thuat where ma='QT09'), '1.2', 3, 'Chuẩn bị dụng cụ: thuốc theo y lệnh (thuốc viên), cốc đựng thuốc, cốc nước uống, bình nước, thìa cà phê, phiếu chỉ định thuốc, khay quả đậu, gạc miếng.', 1, false),
  ((select id from quy_trinh_ky_thuat where ma='QT09'), '1.3', 4, 'Chuẩn bị NB: thông báo thời gian uống thuốc, giải thích cho NB những điều cần thiết.', 1, false),
  ((select id from quy_trinh_ky_thuat where ma='QT09'), '2', 5, 'Các bước tiến hành kỹ thuật', 7, true),
  ((select id from quy_trinh_ky_thuat where ma='QT09'), '2.1', 6, 'Đẩy xe 3 tầng đến bên giường bệnh; thực hiện 5 đúng.', 1, false),
  ((select id from quy_trinh_ky_thuat where ma='QT09'), '2.2', 7, 'Giúp NB ngồi hoặc nằm đầu cao.', 1, false),
  ((select id from quy_trinh_ky_thuat where ma='QT09'), '2.3', 8, 'Lấy thuốc: dùng nắp chai hứng thuốc, dùng thìa đếm đủ số lượng thuốc cho vào cốc.', 1, false),
  ((select id from quy_trinh_ky_thuat where ma='QT09'), '2.4', 9, 'Đặt thuốc lên khay, bình nước và cốc nước uống.', 1, false),
  ((select id from quy_trinh_ky_thuat where ma='QT09'), '2.5', 10, 'Đưa thuốc và nước uống cho NB uống.', 1, false),
  ((select id from quy_trinh_ky_thuat where ma='QT09'), '2.6', 11, 'Thu dọn dụng cụ.', 0.5, false),
  ((select id from quy_trinh_ky_thuat where ma='QT09'), '2.7', 12, 'Vệ sinh tay.', 1, false),
  ((select id from quy_trinh_ky_thuat where ma='QT09'), '2.8', 13, 'Ghi hồ sơ.', 0.5, false);

-- QT10: Quy trình cho người bệnh thở oxy (kiểu gọng kính)
insert into bang_kiem_muc (quy_trinh_id, ma_muc, thu_tu, noi_dung, diem_toi_da, la_nhom) values
  ((select id from quy_trinh_ky_thuat where ma='QT10'), '1', 1, 'Công tác chuẩn bị', 2.5, true),
  ((select id from quy_trinh_ky_thuat where ma='QT10'), '1.1', 2, 'Điều dưỡng đội mũ, đeo khẩu trang, vệ sinh tay.', 0.5, false),
  ((select id from quy_trinh_ky_thuat where ma='QT10'), '1.2', 3, 'Chuẩn bị dụng cụ: hệ thống oxy (đổ nước cất đến vạch vào bình làm ẩm); dụng cụ vô khuẩn (dây thở oxy 2 đường kiểu gọng kính, ống hút đờm dãi, gạc, găng tay); dụng cụ khác (khay chữ nhật, cốc nước sạch, khăn mặt, tăm bông, băng dính, kéo, máy hút).', 1, false),
  ((select id from quy_trinh_ky_thuat where ma='QT10'), '1.3', 4, 'Chuẩn bị NB: hỗ trợ tư thế thích hợp, đảm bảo thông thoáng đường hô hấp.', 1, false),
  ((select id from quy_trinh_ky_thuat where ma='QT10'), '2', 5, 'Các bước tiến hành kỹ thuật', 7.5, true),
  ((select id from quy_trinh_ky_thuat where ma='QT10'), '2.1', 6, 'Nhận định tình trạng khó thở của NB (nhịp thở, sắc mặt, tinh thần, môi, đầu chi hoặc qua Monitor).', 1, false),
  ((select id from quy_trinh_ky_thuat where ma='QT10'), '2.2', 7, 'Nới rộng áo, đặt khăn trước ngực.', 1, false),
  ((select id from quy_trinh_ky_thuat where ma='QT10'), '2.3', 8, 'Vệ sinh tay, mang găng, hút đờm dãi (nếu cần), vệ sinh mũi miệng; xé túi nilon dây oxy bỏ vào khay chữ nhật.', 1, false),
  ((select id from quy_trinh_ky_thuat where ma='QT10'), '2.4', 9, 'Lắp dây thở oxy vào bình làm ẩm, mở khoá điều chỉnh oxy theo y lệnh, kiểm tra sự lưu thông của dây thở oxy.', 1, false),
  ((select id from quy_trinh_ky_thuat where ma='QT10'), '2.5', 10, 'Đưa dây thở oxy vào 2 lỗ mũi NB đúng kỹ thuật, cố định dây thở lên đầu hoặc dưới cằm NB.', 1, false),
  ((select id from quy_trinh_ky_thuat where ma='QT10'), '2.6', 11, 'Theo dõi tình trạng NB khi thở oxy và hệ thống oxy, dặn dò NB.', 1, false),
  ((select id from quy_trinh_ky_thuat where ma='QT10'), '2.7', 12, 'Thu dọn dụng cụ, tháo găng, vệ sinh tay.', 0.5, false),
  ((select id from quy_trinh_ky_thuat where ma='QT10'), '2.8', 13, 'Ghi hồ sơ điều dưỡng.', 1, false);

-- QT11: Giám sát sử dụng thuốc trên người bệnh (Thông tư 23/2011/TT-BYT)
insert into bang_kiem_muc (quy_trinh_id, ma_muc, thu_tu, noi_dung, diem_toi_da, la_nhom, la_muc_quan_trong) values
  ((select id from quy_trinh_ky_thuat where ma='QT11'), '1', 1, 'Công tác chuẩn bị', 2.5, true, false),
  ((select id from quy_trinh_ky_thuat where ma='QT11'), '1.1', 2, 'Điều dưỡng trang phục theo quy định, vệ sinh tay trước khi chuẩn bị thuốc.', 0.5, false, false),
  ((select id from quy_trinh_ky_thuat where ma='QT11'), '1.2', 3, 'Chuẩn bị đủ dụng cụ: xe/khay thuốc, cốc chia thuốc, nước uống, phiếu công khai thuốc, hộp thuốc chống sốc còn hạn dùng.', 1, false, false),
  ((select id from quy_trinh_ky_thuat where ma='QT11'), '1.3', 4, 'Sao chép y lệnh chính xác; đối chiếu y lệnh với hồ sơ bệnh án về tên thuốc, hàm lượng, liều dùng, đường dùng, thời gian dùng.', 1, false, false),
  ((select id from quy_trinh_ky_thuat where ma='QT11'), '2', 5, 'Chuẩn bị và bảo quản thuốc', 2.5, true, false),
  ((select id from quy_trinh_ky_thuat where ma='QT11'), '2.1', 6, 'Kiểm tra chất lượng thuốc trước khi dùng: nhãn thuốc, hạn dùng, biến màu, vẩn đục, kết tủa, bao bì nguyên vẹn.', 1, false, false),
  ((select id from quy_trinh_ky_thuat where ma='QT11'), '2.2', 7, 'Chia thuốc theo từng người bệnh, không chia trước quá xa thời điểm dùng; thuốc của mỗi người bệnh để riêng, có ghi nhãn.', 0.5, false, false),
  ((select id from quy_trinh_ky_thuat where ma='QT11'), '2.3', 8, 'Thuốc gây nghiện, hướng thần, thuốc độc và thuốc nguy cơ cao (LASA, kali clorid, insulin, thuốc chống đông…) được bảo quản, cấp phát, bàn giao theo quy định riêng, có sổ theo dõi.', 1, false, true),
  ((select id from quy_trinh_ky_thuat where ma='QT11'), '3', 9, 'Thực hiện thuốc cho người bệnh', 4, true, false),
  ((select id from quy_trinh_ky_thuat where ma='QT11'), '3.1', 10, 'Xác định đúng người bệnh trước khi dùng thuốc: hỏi họ tên, đối chiếu vòng đeo tay / hồ sơ bệnh án.', 0.5, false, false),
  ((select id from quy_trinh_ky_thuat where ma='QT11'), '3.2', 11, 'Thực hiện đủ 5 đúng: đúng người bệnh, đúng thuốc, đúng liều, đúng đường dùng, đúng thời gian.', 1.5, false, true),
  ((select id from quy_trinh_ky_thuat where ma='QT11'), '3.3', 12, 'Giải thích, hướng dẫn người bệnh về thuốc sẽ dùng; công khai thuốc hằng ngày với người bệnh hoặc người nhà.', 0.5, false, false),
  ((select id from quy_trinh_ky_thuat where ma='QT11'), '3.4', 13, 'Trực tiếp chứng kiến người bệnh dùng thuốc; không để người bệnh hoặc người nhà tự dùng khi chưa được phép.', 0.5, false, false),
  ((select id from quy_trinh_ky_thuat where ma='QT11'), '3.5', 14, 'Theo dõi người bệnh sau khi dùng thuốc, phát hiện sớm phản ứng có hại của thuốc (ADR); xử trí và báo cáo bác sĩ kịp thời.', 1, false, true),
  ((select id from quy_trinh_ky_thuat where ma='QT11'), '4', 15, 'Ghi chép hồ sơ và kết thúc', 1, true, false),
  ((select id from quy_trinh_ky_thuat where ma='QT11'), '4.1', 16, 'Ghi đầy đủ vào phiếu chăm sóc / phiếu công khai thuốc: tên thuốc, liều dùng, đường dùng, thời gian, người thực hiện.', 0.5, false, false),
  ((select id from quy_trinh_ky_thuat where ma='QT11'), '4.2', 17, 'Thu dọn dụng cụ, xử lý thuốc thừa và vỏ thuốc đúng quy định; vệ sinh tay; tủ thuốc trực bảo quản đúng điều kiện.', 0.5, false, false);

