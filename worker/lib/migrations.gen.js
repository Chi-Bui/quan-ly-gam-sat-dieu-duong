// TỆP SINH TỰ ĐỘNG bởi scripts/tao-migrations.mjs — đừng sửa tay.
// Nguồn: thư mục migrations/*.sql
export const MIGRATIONS = [
 {
  "name": "0001_schema.sql",
  "cau": [
   "create table don_vi (\n  id         integer primary key autoincrement,\n  ma         text not null unique,\n  ten        text not null,\n  khoi       text,                      \n  ghi_chu    text,\n  active     integer not null default 1,\n  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now'))\n)",
   "create table co_quan_ban_hanh (\n  id     integer primary key autoincrement,\n  ten    text not null,\n  cap    text,                          \n  active integer not null default 1\n)",
   "create table quy_trinh_ky_thuat (\n  id              integer primary key autoincrement,\n  ma              text unique,\n  ten             text not null,\n  nhom            text,\n  tong_diem_chuan real not null default 10,\n  active          integer not null default 1,\n  created_at      text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now'))\n)",
   "create table bang_kiem_muc (\n  id                integer primary key autoincrement,\n  quy_trinh_id      integer not null references quy_trinh_ky_thuat(id) on delete cascade,\n  ma_muc            text,                \n  thu_tu            integer not null,\n  noi_dung          text not null,\n  diem_toi_da       real not null default 1,\n  la_nhom           integer not null default 0,\n  la_muc_quan_trong integer not null default 0\n)",
   "create index bang_kiem_muc_qt_tt_idx on bang_kiem_muc (quy_trinh_id, thu_tu)",
   "create table chi_so_bao_cao (\n  id           integer primary key autoincrement,\n  ma           text not null unique,\n  ten          text not null,\n  don_vi_tinh  text,\n  nhom         text,\n  kieu_du_lieu text not null default 'so',   \n  thu_tu       integer not null default 0,\n  active       integer not null default 1\n)",
   "create table nguoi_dung (\n  id            integer primary key autoincrement,\n  username      text not null unique,\n  mat_khau_hash text not null,\n  ho_ten        text not null,\n  don_vi_id     integer references don_vi(id),\n  vai_tro       text not null default 'dd_truong'\n                check (vai_tro in ('admin','phong_dd','dd_truong','lanh_dao')),\n  chuc_vu       text,\n  active        integer not null default 1,\n  created_at    text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now'))\n)",
   "create table nhan_su (\n  id                integer primary key autoincrement,\n  ho_ten            text not null,\n  don_vi_id         integer not null references don_vi(id),\n  avatar_url        text,\n  gioi_tinh         text,\n  ngay_sinh         text,\n  trinh_do          text,                \n  chuc_danh         text,                \n  so_cchn           text,\n  ngay_cap_cchn     text,\n  pham_vi_hanh_nghe text,\n  han_cchn          text,\n  so_dien_thoai     text,\n  bat_dau_cong_tac  text,\n  doi_tuong         text check (doi_tuong is null or doi_tuong in ('quan','ldhd')),\n  loai              text check (loai is null or loai in ('chinh_thuc','hoc_viec','thu_viec')),\n  hoc_viec_tu       text,\n  hoc_viec_den      text,\n  thu_viec_tu       text,\n  thu_viec_den      text,\n  hd_ky_ngay        text,\n  hd_het_ngay       text,\n  trang_thai        text not null default 'dang_lam',   \n  ghi_chu           text,\n  created_at        text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now'))\n)",
   "create index nhan_su_don_vi_idx   on nhan_su (don_vi_id)",
   "create index nhan_su_han_cchn_idx on nhan_su (han_cchn)",
   "create table van_ban (\n  id                  integer primary key autoincrement,\n  so_ky_hieu          text,\n  trich_yeu           text not null,\n  loai_van_ban        text,\n  co_quan_ban_hanh_id integer references co_quan_ban_hanh(id),\n  ngay_ban_hanh       text,\n  ngay_hieu_luc       text,\n  ngay_het_hieu_luc   text,\n  linh_vuc            text,\n  file_url            text,              \n  nguoi_dang_id       integer references nguoi_dung(id),\n  created_at          text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now'))\n)",
   "create index van_ban_ngay_idx on van_ban (ngay_ban_hanh desc)",
   "create table giam_sat (\n  id                integer primary key autoincrement,\n  quy_trinh_id      integer not null references quy_trinh_ky_thuat(id),\n  don_vi_id         integer not null references don_vi(id),   \n  cap_giam_sat      text not null check (cap_giam_sat in ('don_vi','phong','cheo')),\n  nguoi_giam_sat_id integer references nguoi_dung(id),\n  nhan_su_id        integer references nhan_su(id),\n  nguoi_duoc_gs     text,\n  thoi_gian_gs      text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now')),\n  tong_diem         real,\n  diem_toi_da       real,\n  ti_le             real,\n  ket_qua           text,                \n  ket_luan          text,\n  kien_nghi         text,\n  chu_ky            text,                \n  created_at        text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now'))\n)",
   "create index giam_sat_dv_cap_tg_idx on giam_sat (don_vi_id, cap_giam_sat, thoi_gian_gs)",
   "create index giam_sat_nguoi_gs_idx  on giam_sat (nguoi_giam_sat_id)",
   "create index giam_sat_qt_idx        on giam_sat (quy_trinh_id)",
   "create table giam_sat_chi_tiet (\n  id               integer primary key autoincrement,\n  giam_sat_id      integer not null references giam_sat(id) on delete cascade,\n  bang_kiem_muc_id integer not null references bang_kiem_muc(id),\n  diem_dat         real not null default 0,\n  dat              integer,\n  ghi_chu          text\n)",
   "create index giam_sat_ct_gs_idx on giam_sat_chi_tiet (giam_sat_id)",
   "create table bao_cao_thang (\n  id             integer primary key autoincrement,\n  don_vi_id      integer not null references don_vi(id),\n  thang          integer not null check (thang between 1 and 12),\n  nam            integer not null,\n  trang_thai     text not null default 'nhap',   \n  nguoi_nop_id   integer references nguoi_dung(id),\n  ngay_nop       text,\n  nguoi_duyet_id integer references nguoi_dung(id),\n  ngay_duyet     text,\n  ghi_chu        text,\n  created_at     text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now')),\n  unique (don_vi_id, thang, nam)\n)",
   "create index bao_cao_thang_ky_idx on bao_cao_thang (nam, thang)",
   "create table bao_cao_gia_tri (\n  id               integer primary key autoincrement,\n  bao_cao_thang_id integer not null references bao_cao_thang(id) on delete cascade,\n  chi_so_id        integer not null references chi_so_bao_cao(id),\n  gia_tri_so       real,\n  gia_tri_text     text,\n  unique (bao_cao_thang_id, chi_so_id)\n)",
   "create table bao_cao_ngay (\n  id                 integer primary key autoincrement,\n  don_vi_id          integer not null references don_vi(id),\n  ngay               text not null,\n  nguoi_bao_cao_id   integer references nguoi_dung(id),\n  nghi_truc          integer not null default 0,\n  nghi_phep          integer not null default 0,   \n  cong_tac           integer not null default 0,\n  vong_ngoai         integer not null default 0,   \n  truc_tiep_cham_soc integer not null default 0,\n  so_bn_dieu_tri     integer not null default 0,\n  giuong_ke_hoach    integer not null default 0,\n  nb_csc1            integer not null default 0,\n  nb_csc2_3          integer not null default 0,\n  y_kien             text,\n  created_at         text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now')),\n  updated_at         text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now')),\n  unique (don_vi_id, ngay)\n)",
   "create index bao_cao_ngay_ngay_idx on bao_cao_ngay (ngay desc)",
   "create table bao_cao_dtlt (\n  id               integer primary key autoincrement,\n  don_vi_id        integer not null references don_vi(id),\n  ngay_bao_cao     text not null,\n  nguoi_bao_cao_id integer references nguoi_dung(id),\n  noi_dung         text not null,\n  hinh_thuc        text,   \n  so_nguoi         integer not null default 0,\n  gio_tin_chi      real not null default 0,\n  created_at       text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now')),\n  updated_at       text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now'))\n)",
   "create index bao_cao_dtlt_ngay_idx on bao_cao_dtlt (ngay_bao_cao desc)",
   "create index bao_cao_dtlt_dv_idx   on bao_cao_dtlt (don_vi_id)",
   "create table bao_cao_nckh (\n  id               integer primary key autoincrement,\n  don_vi_id        integer not null references don_vi(id),\n  ngay_bao_cao     text not null,\n  nguoi_bao_cao_id integer references nguoi_dung(id),\n  ten_de_tai       text not null,\n  chu_nhiem        text,\n  ngay_bat_dau     text,\n  trang_thai       text not null default 'dang_ky'\n                   check (trang_thai in ('dang_ky','dang_thuc_hien','nghiem_thu','tam_dung')),\n  ngay_ket_thuc    text,\n  created_at       text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now')),\n  updated_at       text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now'))\n)",
   "create index bao_cao_nckh_ngay_idx on bao_cao_nckh (ngay_bao_cao desc)",
   "create index bao_cao_nckh_dv_idx   on bao_cao_nckh (don_vi_id)",
   "create table cai_dat (\n  khoa    text primary key,\n  gia_tri text not null,\n  mo_ta   text\n)",
   "insert into cai_dat (khoa, gia_tri, mo_ta) values\n  ('nguong_dat_giam_sat',   '90', 'Ti le % toi thieu de phieu giam sat duoc tinh DAT'),\n  ('so_ngay_canh_bao_cchn', '90', 'Canh bao CCHN sap het han trong bao nhieu ngay toi'),\n  ('han_nop_bao_cao_ngay',  '5',  'Ngay cua thang ke tiep la han nop bao cao thang')"
  ]
 },
 {
  "name": "0002_seed.sql",
  "cau": [
   "insert into co_quan_ban_hanh (ten, cap) values\n  ('Quoc hoi',                    'trung_uong'),\n  ('Chinh phu',                   'trung_uong'),\n  ('Bo Y te',                     'bo'),\n  ('Bo Quoc phong',               'bo'),\n  ('Cuc Quan y',                  'bo'),\n  ('So Y te',                     'so'),\n  ('Hoi Dieu duong Viet Nam',     'trung_uong'),\n  ('Benh vien',                   'benh_vien'),\n  ('Phong Dieu duong',            'benh_vien')",
   "insert into chi_so_bao_cao (ma, ten, don_vi_tinh, nhom, kieu_du_lieu, thu_tu) values\n  ('NS01', 'Tong so dieu duong, ho sinh, ky thuat vien', 'nguoi', 'Nhan luc',   'so',    10),\n  ('NS02', 'So dieu duong nghi che do trong thang',      'nguoi', 'Nhan luc',   'so',    20),\n  ('NS03', 'So dieu duong duoc dao tao trong thang',     'nguoi', 'Nhan luc',   'so',    30),\n  ('CS01', 'Tong so nguoi benh dieu tri noi tru',        'nguoi', 'Cham soc',   'so',   110),\n  ('CS02', 'So ngay dieu tri',                           'ngay',  'Cham soc',   'so',   120),\n  ('CS03', 'So nguoi benh cham soc cap I',               'nguoi', 'Cham soc',   'so',   130),\n  ('CS04', 'So nguoi benh cham soc cap II',              'nguoi', 'Cham soc',   'so',   140),\n  ('CS05', 'So nguoi benh cham soc cap III',             'nguoi', 'Cham soc',   'so',   150),\n  ('KT01', 'So luot tiem truyen thuc hien',              'luot',  'Ky thuat',   'so',   210),\n  ('KT02', 'So luot thay bang, cham soc vet thuong',     'luot',  'Ky thuat',   'so',   220),\n  ('KT03', 'So luot cham soc ho tro ho hap',             'luot',  'Ky thuat',   'so',   230),\n  ('GS01', 'So luot tu giam sat quy trinh ky thuat',     'luot',  'Giam sat',   'so',   310),\n  ('GS02', 'Ti le tuan thu ve sinh tay',                 '%',     'Giam sat',   'ti_le',320),\n  ('AT01', 'So su co y khoa lien quan dieu duong',       'ca',    'An toan',    'so',   410),\n  ('AT02', 'So ca loet ty de moi phat sinh',             'ca',    'An toan',    'so',   420),\n  ('AT03', 'So ca nga trong benh vien',                  'ca',    'An toan',    'so',   430),\n  ('HL01', 'Ti le nguoi benh hai long voi cham soc',     '%',     'Hai long',   'ti_le',510),\n  ('KH01', 'Kho khan, kien nghi trong thang',            '',      'Nhan xet',   'text', 610)",
   "insert into quy_trinh_ky_thuat (ma, ten, nhom, tong_diem_chuan) values\n  ('QT02', 'Kỹ thuật tiêm bắp thịt', 'Tiêm truyền', 10),\n  ('QT03', 'Kỹ thuật tiêm tĩnh mạch', 'Tiêm truyền', 10),\n  ('QT04', 'Kỹ thuật lấy máu tĩnh mạch làm xét nghiệm', 'Xét nghiệm', 10),\n  ('QT05', 'Kỹ thuật thay băng vết thương sạch', 'Chăm sóc', 10),\n  ('QT06', 'Quy trình ghi điện tim cho người bệnh', 'Cận lâm sàng', 10),\n  ('QT07', 'Kỹ thuật truyền dịch tĩnh mạch', 'Tiêm truyền', 10),\n  ('QT08', 'Kỹ thuật vỗ rung lồng ngực cho người bệnh', 'Chăm sóc', 10),\n  ('QT09', 'Kỹ thuật cho người bệnh uống thuốc (thuốc viên)', 'Dùng thuốc', 10),\n  ('QT10', 'Quy trình cho người bệnh thở oxy (kiểu gọng kính)', 'Chăm sóc', 10),\n  ('QT11', 'Giám sát sử dụng thuốc trên người bệnh', 'Dùng thuốc', 10)",
   "insert into bang_kiem_muc (quy_trinh_id, ma_muc, thu_tu, noi_dung, diem_toi_da, la_nhom) values\n  ((select id from quy_trinh_ky_thuat where ma='QT02'), '1', 1, 'Công tác chuẩn bị', 2.5, true),\n  ((select id from quy_trinh_ky_thuat where ma='QT02'), '1.1', 2, 'Điều dưỡng viên trang phục đầy đủ theo quy định, vệ sinh tay.', 0.5, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT02'), '1.2', 3, 'Chuẩn bị dụng cụ: xe tiêm theo quy định; kiểm tra thuốc (tên thuốc, hạn dùng).', 1, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT02'), '1.3', 4, 'Chuẩn bị NB: giải thích, động viên để NB hợp tác; hướng dẫn tư thế thích hợp, thực hiện 5 đúng.', 1, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT02'), '2', 5, 'Các bước tiến hành kỹ thuật', 7.5, true),\n  ((select id from quy_trinh_ky_thuat where ma='QT02'), '2.1', 6, 'Kiểm tra lại thuốc, sát khuẩn ống thuốc, bẻ ống thuốc, đặt vào khay tiêm.', 1, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT02'), '2.2', 7, 'Kiểm tra bơm tiêm, kim lấy thuốc; hút thuốc vào bơm tiêm, thay kim tiêm, đuổi khí, đặt bơm tiêm vào khay.', 1, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT02'), '2.3', 8, 'Bộc lộ vùng tiêm; xác định vị trí tiêm; sát khuẩn từ trong ra ngoài theo hình xoáy ốc 2 lần.', 1, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT02'), '2.4', 9, 'Vệ sinh tay; tiêm thuốc đúng kỹ thuật (2 nhanh 1 chậm), vừa tiêm vừa hỏi/quan sát NB, rút bơm tiêm, sát khuẩn lại vị trí tiêm.', 3, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT02'), '2.5', 10, 'Giúp NB về tư thế thoải mái; hướng dẫn theo dõi tác dụng phụ của thuốc; cảm ơn NB.', 1, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT02'), '2.6', 11, 'Thu dọn dụng cụ, vệ sinh tay và ghi hồ sơ.', 0.5, false)",
   "insert into bang_kiem_muc (quy_trinh_id, ma_muc, thu_tu, noi_dung, diem_toi_da, la_nhom) values\n  ((select id from quy_trinh_ky_thuat where ma='QT03'), '1', 1, 'Công tác chuẩn bị', 2.5, true),\n  ((select id from quy_trinh_ky_thuat where ma='QT03'), '1.1', 2, 'Điều dưỡng đội mũ, đeo khẩu trang, vệ sinh tay.', 0.5, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT03'), '1.2', 3, 'Chuẩn bị dụng cụ: xe tiêm theo quy định; thuốc theo y lệnh.', 1, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT03'), '1.3', 4, 'Chuẩn bị NB: giải thích, động viên để NB hợp tác; hướng dẫn tư thế thích hợp, thực hiện 5 đúng.', 1, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT03'), '2', 5, 'Các bước tiến hành kỹ thuật', 7.5, true),\n  ((select id from quy_trinh_ky_thuat where ma='QT03'), '2.1', 6, 'Sát khuẩn ống thuốc, bẻ ống, hút thuốc vào bơm tiêm, thay kim, đuổi khí, đặt vào khay tiêm.', 1, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT03'), '2.2', 7, 'Bộc lộ vùng tiêm, xác định vị trí tiêm, đặt dây garo.', 1, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT03'), '2.3', 8, 'Buộc garo trên vị trí tiêm 5-10 cm, sát khuẩn từ trong ra ngoài 2 lần theo hình xoáy ốc. Vệ sinh tay.', 1, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT03'), '2.4', 9, 'Một tay kéo căng da, một tay cầm bơm tiêm đâm góc 15-30°, rút thấy máu trào vào đốc kim, tháo dây garo.', 1, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT03'), '2.5', 10, 'Bơm thuốc từ từ, quan sát sắc mặt NB. Hết thuốc rút kim nhanh, đặt bông vô khuẩn, hướng dẫn NB giữ bông.', 1, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT03'), '2.6', 11, 'Giúp NB nằm tư thế thoải mái, dặn dò NB những điều cần thiết.', 1, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT03'), '2.7', 12, 'Thu dọn dụng cụ, vệ sinh tay.', 1, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT03'), '2.8', 13, 'Ghi hồ sơ.', 0.5, false)",
   "insert into bang_kiem_muc (quy_trinh_id, ma_muc, thu_tu, noi_dung, diem_toi_da, la_nhom) values\n  ((select id from quy_trinh_ky_thuat where ma='QT04'), '1', 1, 'Công tác chuẩn bị', 2.5, true),\n  ((select id from quy_trinh_ky_thuat where ma='QT04'), '1.1', 2, 'Điều dưỡng đội mũ, đeo khẩu trang, vệ sinh tay.', 0.5, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT04'), '1.2', 3, 'Chuẩn bị dụng cụ: xe lấy máu theo quy định; kiểm tra, đối chiếu phiếu chỉ định XN với thông tin NB; ghi thông tin NB trên ống máu và phiếu XN.', 1, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT04'), '1.3', 4, 'Chuẩn bị NB: thông báo, giải thích, hướng dẫn về thời gian, mục đích lấy máu XN; hỏi NB về chế độ ăn uống.', 1, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT04'), '2', 5, 'Các bước tiến hành kỹ thuật', 7.5, true),\n  ((select id from quy_trinh_ky_thuat where ma='QT04'), '2.1', 6, 'Kiểm tra, xé vỏ bơm tiêm; đặt gối kê dưới vị trí lấy máu, chọn tĩnh mạch thích hợp, buộc dây ga rô (trên chỗ lấy máu 5-10 cm).', 1, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT04'), '2.2', 7, 'Sát khuẩn vị trí lấy máu bằng bông cồn theo hình xoáy ốc từ trong ra ngoài; hướng dẫn NB nắm chặt tay khi lấy máu.', 1, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT04'), '2.3', 8, 'Vệ sinh tay, mang găng tay.', 1, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT04'), '2.4', 9, 'Đâm kim góc 15-30°, rút nhẹ ruột bơm tiêm, lấy đủ lượng máu cần (tránh tạo bọt khí), tháo ga rô, rút kim nhanh, đặt bông khô, hướng dẫn NB giữ bông.', 1.5, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT04'), '2.5', 10, 'Dùng panh tháo kim bỏ vào hộp kháng thủng, bơm máu vào ống nghiệm đúng thứ tự (bơm chếch thành ống 45°), bỏ bơm tiêm vào thùng chất thải y tế.', 1, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT04'), '2.6', 11, 'Đậy nắp, đảo ngược ống máu nhẹ nhàng số lần phù hợp từng loại XN; đặt ống vào giá theo thứ tự, dán urgo cố định, dặn dò NB.', 1, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT04'), '2.7', 12, 'Đánh giá tình trạng NB; thu dọn dụng cụ, tháo găng, vệ sinh tay; ghi người lấy, giờ lấy vào phiếu XN.', 1, false)",
   "insert into bang_kiem_muc (quy_trinh_id, ma_muc, thu_tu, noi_dung, diem_toi_da, la_nhom) values\n  ((select id from quy_trinh_ky_thuat where ma='QT05'), '1', 1, 'Công tác chuẩn bị', 2.5, true),\n  ((select id from quy_trinh_ky_thuat where ma='QT05'), '1.1', 2, 'Điều dưỡng đội mũ, đeo khẩu trang, vệ sinh tay.', 0.5, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT05'), '1.2', 3, 'Chuẩn bị dụng cụ: khẩu phần thay băng thường quy, NaCl 0,9%, Betadin, băng gạc vô khuẩn.', 1, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT05'), '1.3', 4, 'Chuẩn bị NB: giải thích, động viên NB hợp tác; xác định đúng NB bằng hỏi thông tin và đối chiếu y lệnh.', 1, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT05'), '2', 5, 'Các bước tiến hành kỹ thuật', 7.5, true),\n  ((select id from quy_trinh_ky_thuat where ma='QT05'), '2.1', 6, 'Mở khẩu phần thay băng; đổ NaCl 0,9% và Betadin vào 2 bát inox; bộc lộ vị trí thay băng, trải nylon dưới vùng thay băng.', 1, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT05'), '2.2', 7, 'Vệ sinh tay, mang găng sạch.', 0.5, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT05'), '2.3', 8, 'Tháo bỏ băng cũ, nhận định tình trạng vết thương.', 0.5, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT05'), '2.4', 9, 'Tháo găng, vệ sinh tay, mang găng vô khuẩn; sắp xếp dụng cụ vô khuẩn thuận tiện cho thao tác.', 0.5, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT05'), '2.5', 10, 'Rửa vết thương bằng NaCl 0,9% (từ trên xuống, trong ra ngoài, không để 2 nỉa chạm nhau).', 1, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT05'), '2.6', 11, 'Thấm khô, ấn kiểm tra vết thương bằng gạc/bông cầu xem có dịch không.', 1, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT05'), '2.7', 12, 'Sát khuẩn vết thương bằng Betadin (như rửa bằng NaCl 0,9%).', 1, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT05'), '2.8', 13, 'Đặt gạc vô khuẩn che kín vết thương, dán băng dính; tháo bỏ nylon; giúp NB nằm thoải mái, dặn dò.', 1, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT05'), '2.9', 14, 'Thu dọn dụng cụ, tháo bỏ găng tay, vệ sinh tay.', 0.5, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT05'), '2.10', 15, 'Ghi hồ sơ.', 0.5, false)",
   "insert into bang_kiem_muc (quy_trinh_id, ma_muc, thu_tu, noi_dung, diem_toi_da, la_nhom) values\n  ((select id from quy_trinh_ky_thuat where ma='QT06'), '1', 1, 'Công tác chuẩn bị', 2.5, true),\n  ((select id from quy_trinh_ky_thuat where ma='QT06'), '1.1', 2, 'Điều dưỡng đội mũ, đeo khẩu trang.', 0.5, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT06'), '1.2', 3, 'Chuẩn bị dụng cụ: kiểm tra máy điện tâm đồ, giấy ghi điện tim, chất dẫn điện (gel) hoặc nước muối sinh lý, gạc sạch.', 1, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT06'), '1.3', 4, 'Chuẩn bị NB: giải thích để NB yên tâm hợp tác; không dùng chất kích thích trước khi đo; nghỉ ngơi ít nhất 15 phút; nằm ngửa thoải mái, tháo vật dụng gây nhiễu.', 1, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT06'), '2', 5, 'Các bước tiến hành kỹ thuật', 7.5, true),\n  ((select id from quy_trinh_ky_thuat where ma='QT06'), '2.1', 6, 'Vệ sinh tay; bộc lộ và vệ sinh da vùng đặt điện cực; lắp điện cực chi và trước tim (V1-V6) theo đúng quy định, bôi chất dẫn điện.', 2.5, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT06'), '2.2', 7, 'Nối dây tiếp đất, nối nguồn, bật máy, nhập thông tin NB, bật chống nhiễu, đảm bảo hình ảnh điện tâm đồ rõ nét.', 1, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT06'), '2.3', 8, 'Tiến hành ghi và in kết quả điện tâm đồ.', 1, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT06'), '2.4', 9, 'Tắt máy, giúp NB nằm thoải mái, dặn dò những điều cần thiết.', 1, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT06'), '2.5', 10, 'Thu dọn dụng cụ, vệ sinh tay.', 0.5, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT06'), '2.6', 11, 'Dán điện tâm đồ.', 0.5, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT06'), '2.7', 12, 'Ghi hồ sơ.', 1, false)",
   "insert into bang_kiem_muc (quy_trinh_id, ma_muc, thu_tu, noi_dung, diem_toi_da, la_nhom) values\n  ((select id from quy_trinh_ky_thuat where ma='QT07'), '1', 1, 'Công tác chuẩn bị', 2.5, true),\n  ((select id from quy_trinh_ky_thuat where ma='QT07'), '1.1', 2, 'Điều dưỡng đội mũ, đeo khẩu trang, vệ sinh tay.', 1, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT07'), '1.2', 3, 'Chuẩn bị dụng cụ: xe tiêm theo quy định, dịch truyền theo y lệnh.', 1, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT07'), '1.3', 4, 'Chuẩn bị NB: giải thích, động viên NB hợp tác; hướng dẫn tư thế thích hợp, thực hiện 5 đúng.', 0.5, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT07'), '2', 5, 'Các bước tiến hành kỹ thuật', 7.5, true),\n  ((select id from quy_trinh_ky_thuat where ma='QT07'), '2.1', 6, 'Kiểm tra dịch truyền, dây truyền, kim luồn; sát khuẩn nắp chai, bật nắp; xé kim luồn và dây truyền, khoá dây cách bầu đếm giọt 10-15 cm.', 1, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT07'), '2.2', 7, 'Cắm dây truyền, treo chai dịch, cho dịch đầy 2/3 bầu đếm giọt, đuổi khí; xác định vị trí truyền, kê tay, ga rô trên vùng truyền 5-10 cm.', 1, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT07'), '2.3', 8, 'Sát khuẩn vị trí truyền từ trong ra ngoài 2 lần bằng cồn 70° theo hình xoáy ốc; vệ sinh tay.', 1, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT07'), '2.4', 9, 'Căng da, đưa kim vào tĩnh mạch, tháo ga rô, rút nòng kim, lắp dây truyền vào kim luồn; mở khoá cho dịch chảy chậm, quan sát NB.', 1, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT07'), '2.5', 10, 'Đặt gạc/bông vô khuẩn, cố định kim và dây truyền; điều chỉnh tốc độ theo y lệnh.', 1, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT07'), '2.6', 11, 'Giúp NB nằm thoải mái, dặn dò NB những điều cần thiết.', 1, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT07'), '2.7', 12, 'Thu dọn dụng cụ, vệ sinh tay.', 0.5, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT07'), '2.8', 13, 'Ghi hồ sơ: phiếu truyền dịch, gạch sổ thuốc.', 1, false)",
   "insert into bang_kiem_muc (quy_trinh_id, ma_muc, thu_tu, noi_dung, diem_toi_da, la_nhom) values\n  ((select id from quy_trinh_ky_thuat where ma='QT08'), '1', 1, 'Công tác chuẩn bị', 3, true),\n  ((select id from quy_trinh_ky_thuat where ma='QT08'), '1.1', 2, 'Trang phục theo quy định, vệ sinh tay.', 1, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT08'), '1.2', 3, 'Chuẩn bị dụng cụ: máy hút, khay quả đậu, khăn tay, giấy lau, bộ đo huyết áp, ống nghe, gối kê lót.', 1, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT08'), '1.3', 4, 'Chuẩn bị NB: thông báo, giải thích quy trình cho NB (nếu tỉnh) hoặc người nhà; hướng dẫn tư thế thích hợp (ngồi, nằm ngửa, nghiêng phải/trái).', 1, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT08'), '2', 5, 'Các bước tiến hành kỹ thuật', 7, true),\n  ((select id from quy_trinh_ky_thuat where ma='QT08'), '2.1', 6, 'Vỗ: hai bàn tay chụm ngón, khum lòng bàn tay vỗ đều lên thành ngực/vùng lưng; dùng lực bàn tay, hoạt động khớp cổ tay, vỗ nhẹ đều dịch chuyển.', 2, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT08'), '2.2', 7, 'Rung: duỗi bàn tay đặt lên thành ngực/vùng lưng, dùng lực rung của cơ cánh tay và vai; rung ở cuối thì hít vào kéo dài đến hết thì thở ra.', 2, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT08'), '2.3', 8, 'Hỗ trợ NB về tư thế thoải mái; dặn dò, cảm ơn NB đã hợp tác.', 1, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT08'), '2.4', 9, 'Thu dọn dụng cụ, vệ sinh tay.', 1, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT08'), '2.5', 10, 'Ghi hồ sơ và báo cáo.', 1, false)",
   "insert into bang_kiem_muc (quy_trinh_id, ma_muc, thu_tu, noi_dung, diem_toi_da, la_nhom) values\n  ((select id from quy_trinh_ky_thuat where ma='QT09'), '1', 1, 'Công tác chuẩn bị', 3, true),\n  ((select id from quy_trinh_ky_thuat where ma='QT09'), '1.1', 2, 'Điều dưỡng đội mũ, đeo khẩu trang, vệ sinh tay.', 1, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT09'), '1.2', 3, 'Chuẩn bị dụng cụ: thuốc theo y lệnh (thuốc viên), cốc đựng thuốc, cốc nước uống, bình nước, thìa cà phê, phiếu chỉ định thuốc, khay quả đậu, gạc miếng.', 1, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT09'), '1.3', 4, 'Chuẩn bị NB: thông báo thời gian uống thuốc, giải thích cho NB những điều cần thiết.', 1, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT09'), '2', 5, 'Các bước tiến hành kỹ thuật', 7, true),\n  ((select id from quy_trinh_ky_thuat where ma='QT09'), '2.1', 6, 'Đẩy xe 3 tầng đến bên giường bệnh; thực hiện 5 đúng.', 1, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT09'), '2.2', 7, 'Giúp NB ngồi hoặc nằm đầu cao.', 1, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT09'), '2.3', 8, 'Lấy thuốc: dùng nắp chai hứng thuốc, dùng thìa đếm đủ số lượng thuốc cho vào cốc.', 1, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT09'), '2.4', 9, 'Đặt thuốc lên khay, bình nước và cốc nước uống.', 1, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT09'), '2.5', 10, 'Đưa thuốc và nước uống cho NB uống.', 1, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT09'), '2.6', 11, 'Thu dọn dụng cụ.', 0.5, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT09'), '2.7', 12, 'Vệ sinh tay.', 1, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT09'), '2.8', 13, 'Ghi hồ sơ.', 0.5, false)",
   "insert into bang_kiem_muc (quy_trinh_id, ma_muc, thu_tu, noi_dung, diem_toi_da, la_nhom) values\n  ((select id from quy_trinh_ky_thuat where ma='QT10'), '1', 1, 'Công tác chuẩn bị', 2.5, true),\n  ((select id from quy_trinh_ky_thuat where ma='QT10'), '1.1', 2, 'Điều dưỡng đội mũ, đeo khẩu trang, vệ sinh tay.', 0.5, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT10'), '1.2', 3, 'Chuẩn bị dụng cụ: hệ thống oxy (đổ nước cất đến vạch vào bình làm ẩm); dụng cụ vô khuẩn (dây thở oxy 2 đường kiểu gọng kính, ống hút đờm dãi, gạc, găng tay); dụng cụ khác (khay chữ nhật, cốc nước sạch, khăn mặt, tăm bông, băng dính, kéo, máy hút).', 1, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT10'), '1.3', 4, 'Chuẩn bị NB: hỗ trợ tư thế thích hợp, đảm bảo thông thoáng đường hô hấp.', 1, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT10'), '2', 5, 'Các bước tiến hành kỹ thuật', 7.5, true),\n  ((select id from quy_trinh_ky_thuat where ma='QT10'), '2.1', 6, 'Nhận định tình trạng khó thở của NB (nhịp thở, sắc mặt, tinh thần, môi, đầu chi hoặc qua Monitor).', 1, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT10'), '2.2', 7, 'Nới rộng áo, đặt khăn trước ngực.', 1, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT10'), '2.3', 8, 'Vệ sinh tay, mang găng, hút đờm dãi (nếu cần), vệ sinh mũi miệng; xé túi nilon dây oxy bỏ vào khay chữ nhật.', 1, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT10'), '2.4', 9, 'Lắp dây thở oxy vào bình làm ẩm, mở khoá điều chỉnh oxy theo y lệnh, kiểm tra sự lưu thông của dây thở oxy.', 1, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT10'), '2.5', 10, 'Đưa dây thở oxy vào 2 lỗ mũi NB đúng kỹ thuật, cố định dây thở lên đầu hoặc dưới cằm NB.', 1, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT10'), '2.6', 11, 'Theo dõi tình trạng NB khi thở oxy và hệ thống oxy, dặn dò NB.', 1, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT10'), '2.7', 12, 'Thu dọn dụng cụ, tháo găng, vệ sinh tay.', 0.5, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT10'), '2.8', 13, 'Ghi hồ sơ điều dưỡng.', 1, false)",
   "insert into bang_kiem_muc (quy_trinh_id, ma_muc, thu_tu, noi_dung, diem_toi_da, la_nhom, la_muc_quan_trong) values\n  ((select id from quy_trinh_ky_thuat where ma='QT11'), '1', 1, 'Công tác chuẩn bị', 2.5, true, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT11'), '1.1', 2, 'Điều dưỡng trang phục theo quy định, vệ sinh tay trước khi chuẩn bị thuốc.', 0.5, false, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT11'), '1.2', 3, 'Chuẩn bị đủ dụng cụ: xe/khay thuốc, cốc chia thuốc, nước uống, phiếu công khai thuốc, hộp thuốc chống sốc còn hạn dùng.', 1, false, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT11'), '1.3', 4, 'Sao chép y lệnh chính xác; đối chiếu y lệnh với hồ sơ bệnh án về tên thuốc, hàm lượng, liều dùng, đường dùng, thời gian dùng.', 1, false, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT11'), '2', 5, 'Chuẩn bị và bảo quản thuốc', 2.5, true, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT11'), '2.1', 6, 'Kiểm tra chất lượng thuốc trước khi dùng: nhãn thuốc, hạn dùng, biến màu, vẩn đục, kết tủa, bao bì nguyên vẹn.', 1, false, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT11'), '2.2', 7, 'Chia thuốc theo từng người bệnh, không chia trước quá xa thời điểm dùng; thuốc của mỗi người bệnh để riêng, có ghi nhãn.', 0.5, false, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT11'), '2.3', 8, 'Thuốc gây nghiện, hướng thần, thuốc độc và thuốc nguy cơ cao (LASA, kali clorid, insulin, thuốc chống đông…) được bảo quản, cấp phát, bàn giao theo quy định riêng, có sổ theo dõi.', 1, false, true),\n  ((select id from quy_trinh_ky_thuat where ma='QT11'), '3', 9, 'Thực hiện thuốc cho người bệnh', 4, true, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT11'), '3.1', 10, 'Xác định đúng người bệnh trước khi dùng thuốc: hỏi họ tên, đối chiếu vòng đeo tay / hồ sơ bệnh án.', 0.5, false, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT11'), '3.2', 11, 'Thực hiện đủ 5 đúng: đúng người bệnh, đúng thuốc, đúng liều, đúng đường dùng, đúng thời gian.', 1.5, false, true),\n  ((select id from quy_trinh_ky_thuat where ma='QT11'), '3.3', 12, 'Giải thích, hướng dẫn người bệnh về thuốc sẽ dùng; công khai thuốc hằng ngày với người bệnh hoặc người nhà.', 0.5, false, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT11'), '3.4', 13, 'Trực tiếp chứng kiến người bệnh dùng thuốc; không để người bệnh hoặc người nhà tự dùng khi chưa được phép.', 0.5, false, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT11'), '3.5', 14, 'Theo dõi người bệnh sau khi dùng thuốc, phát hiện sớm phản ứng có hại của thuốc (ADR); xử trí và báo cáo bác sĩ kịp thời.', 1, false, true),\n  ((select id from quy_trinh_ky_thuat where ma='QT11'), '4', 15, 'Ghi chép hồ sơ và kết thúc', 1, true, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT11'), '4.1', 16, 'Ghi đầy đủ vào phiếu chăm sóc / phiếu công khai thuốc: tên thuốc, liều dùng, đường dùng, thời gian, người thực hiện.', 0.5, false, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT11'), '4.2', 17, 'Thu dọn dụng cụ, xử lý thuốc thừa và vỏ thuốc đúng quy định; vệ sinh tay; tủ thuốc trực bảo quản đúng điều kiện.', 0.5, false, false)"
  ]
 },
 {
  "name": "0003_cau_hinh_bao_cao.sql",
  "cau": [
   "alter table don_vi add column bc_ngay     integer not null default 0",
   "alter table don_vi add column bc_thang    integer not null default 1",
   "alter table don_vi add column bc_dtlt     integer not null default 1",
   "alter table don_vi add column bc_nckh     integer not null default 1",
   "alter table don_vi add column bc_tong_hop integer not null default 1",
   "update don_vi set bc_ngay = 1 where khoi in ('noi', 'ngoai')",
   "insert into cai_dat (khoa, gia_tri, mo_ta) values\n  ('han_nop_bao_cao_thang_tu',  '1',\n   'Ngay bat dau nhan bao cao thang (ngay cua thang ke tiep)'),\n  ('han_nop_bao_cao_thang_den', '5',\n   'Han chot nop bao cao thang (ngay cua thang ke tiep)'),\n  ('bao_cao_ngay_thu', '1,2,3,4,5',\n   'Thu phai nop bao cao ngay; 1=Thu 2 ... 6=Thu 7, 7=Chu nhat'),\n  ('bao_cao_ngay_nghi_le', '',\n   'Ngay nghi le khong phai bao cao, dang YYYY-MM-DD cach nhau dau phay'),\n  ('so_ngay_canh_bao_hd', '30',\n   'Canh bao hop dong lao dong (LDHD) het han truoc bao nhieu ngay'),\n  ('so_ngay_canh_bao_hoc_viec', '30',\n   'Canh bao het thoi gian hoc viec truoc bao nhieu ngay'),\n  ('so_ngay_canh_bao_thu_viec', '30',\n   'Canh bao het thoi gian thu viec truoc bao nhieu ngay')",
   "update cai_dat\n   set gia_tri = coalesce(\n         (select gia_tri from cai_dat c where c.khoa = 'han_nop_bao_cao_ngay'), gia_tri)\n where khoa = 'han_nop_bao_cao_thang_den'",
   "delete from cai_dat where khoa = 'han_nop_bao_cao_ngay'"
  ]
 },
 {
  "name": "0004_ngay_le_tu_dong.sql",
  "cau": [
   "insert into cai_dat (khoa, gia_tri, mo_ta) values\n  ('bao_cao_ngay_le_tu_dong', '1',\n   'Tu dong ap dung ngay nghi le Viet Nam (Dieu 112 BLLD 2019)')",
   "update cai_dat\n   set mo_ta = 'Ngay nghi BO SUNG ngoai le chinh thuc, dang YYYY-MM-DD cach nhau dau phay'\n where khoa = 'bao_cao_ngay_nghi_le'"
  ]
 },
 {
  "name": "0005_giuong_ke_hoach.sql",
  "cau": [
   "alter table don_vi add column giuong_ke_hoach integer not null default 0",
   "update don_vi\n   set giuong_ke_hoach = coalesce((\n         select b.giuong_ke_hoach\n           from bao_cao_ngay b\n          where b.don_vi_id = don_vi.id and b.giuong_ke_hoach > 0\n          order by b.ngay desc\n          limit 1), 0)"
  ]
 },
 {
  "name": "0006_anh_minh_chung.sql",
  "cau": [
   "alter table giam_sat_chi_tiet add column anh_minh_chung text"
  ]
 },
 {
  "name": "0007_nhat_ky_nhan_su.sql",
  "cau": [
   "create table nhan_su_log (\n  id            integer primary key autoincrement,\n  nhan_su_id    integer not null,\n  ho_ten        text,                \n  hanh_dong     text not null\n                check (hanh_dong in ('them','sua','xoa','chuyen_nghi','nhap_excel')),\n  thay_doi      text,                \n  nguoi_dung_id integer references nguoi_dung(id),\n  nguoi_thao_tac text,               \n  thoi_diem     text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now'))\n)",
   "create index nhan_su_log_ns_idx on nhan_su_log (nhan_su_id, thoi_diem desc)"
  ]
 },
 {
  "name": "0008_bao_cao_thang_noi_dung.sql",
  "cau": [
   "alter table bao_cao_thang add column noi_dung text"
  ]
 },
 {
  "name": "0009_chi_so_co_dau.sql",
  "cau": [
   "update chi_so_bao_cao set ten = 'Tổng số điều dưỡng, hộ sinh, kỹ thuật viên', don_vi_tinh = 'người', nhom = 'Nhân lực' where ma = 'NS01'",
   "update chi_so_bao_cao set ten = 'Số điều dưỡng nghỉ chế độ trong tháng',      don_vi_tinh = 'người', nhom = 'Nhân lực' where ma = 'NS02'",
   "update chi_so_bao_cao set ten = 'Số điều dưỡng được đào tạo trong tháng',     don_vi_tinh = 'người', nhom = 'Nhân lực' where ma = 'NS03'",
   "update chi_so_bao_cao set ten = 'Tổng số người bệnh điều trị nội trú', don_vi_tinh = 'người', nhom = 'Chăm sóc' where ma = 'CS01'",
   "update chi_so_bao_cao set ten = 'Số ngày điều trị',                    don_vi_tinh = 'ngày',  nhom = 'Chăm sóc' where ma = 'CS02'",
   "update chi_so_bao_cao set ten = 'Số người bệnh chăm sóc cấp I',        don_vi_tinh = 'người', nhom = 'Chăm sóc' where ma = 'CS03'",
   "update chi_so_bao_cao set ten = 'Số người bệnh chăm sóc cấp II',       don_vi_tinh = 'người', nhom = 'Chăm sóc' where ma = 'CS04'",
   "update chi_so_bao_cao set ten = 'Số người bệnh chăm sóc cấp III',      don_vi_tinh = 'người', nhom = 'Chăm sóc' where ma = 'CS05'",
   "update chi_so_bao_cao set ten = 'Số lượt tiêm truyền thực hiện',          don_vi_tinh = 'lượt', nhom = 'Kỹ thuật' where ma = 'KT01'",
   "update chi_so_bao_cao set ten = 'Số lượt thay băng, chăm sóc vết thương', don_vi_tinh = 'lượt', nhom = 'Kỹ thuật' where ma = 'KT02'",
   "update chi_so_bao_cao set ten = 'Số lượt chăm sóc hỗ trợ hô hấp',         don_vi_tinh = 'lượt', nhom = 'Kỹ thuật' where ma = 'KT03'",
   "update chi_so_bao_cao set ten = 'Số lượt tự giám sát quy trình kỹ thuật', don_vi_tinh = 'lượt', nhom = 'Giám sát' where ma = 'GS01'",
   "update chi_so_bao_cao set ten = 'Tỉ lệ tuân thủ vệ sinh tay',             don_vi_tinh = '%',    nhom = 'Giám sát' where ma = 'GS02'",
   "update chi_so_bao_cao set ten = 'Số sự cố y khoa liên quan điều dưỡng', don_vi_tinh = 'ca', nhom = 'An toàn' where ma = 'AT01'",
   "update chi_so_bao_cao set ten = 'Số ca loét tỳ đè mới phát sinh',        don_vi_tinh = 'ca', nhom = 'An toàn' where ma = 'AT02'",
   "update chi_so_bao_cao set ten = 'Số ca ngã trong bệnh viện',            don_vi_tinh = 'ca', nhom = 'An toàn' where ma = 'AT03'",
   "update chi_so_bao_cao set ten = 'Tỉ lệ người bệnh hài lòng với chăm sóc', don_vi_tinh = '%', nhom = 'Hài lòng' where ma = 'HL01'",
   "update chi_so_bao_cao set ten = 'Khó khăn, kiến nghị trong tháng', nhom = 'Nhận xét' where ma = 'KH01'"
  ]
 },
 {
  "name": "0010_nguoi_dung_ho_so.sql",
  "cau": [
   "alter table nguoi_dung add column nam_sinh       text",
   "alter table nguoi_dung add column gioi_tinh      text",
   "alter table nguoi_dung add column cap_bac        text",
   "alter table nguoi_dung add column so_dien_thoai  text",
   "alter table nguoi_dung add column chung_chi_qldd text"
  ]
 },
 {
  "name": "0011_han_nop_thang_mo_ta.sql",
  "cau": [
   "update cai_dat set mo_ta = 'Ngay bat dau nhan bao cao thang (ngay trong thang bao cao)'\n where khoa = 'han_nop_bao_cao_thang_tu'",
   "update cai_dat set mo_ta = 'Han chot nop bao cao thang (ngay trong thang bao cao)'\n where khoa = 'han_nop_bao_cao_thang_den'"
  ]
 },
 {
  "name": "0012_bao_cao_thang_nguoi_tao.sql",
  "cau": [
   "alter table bao_cao_thang add column nguoi_tao_id integer references nguoi_dung(id)",
   "update bao_cao_thang\n   set nguoi_tao_id = nguoi_nop_id\n where nguoi_tao_id is null and nguoi_nop_id is not null"
  ]
 },
 {
  "name": "0013_ve_sinh_tay.sql",
  "cau": [
   "create table vst_phieu (\n  id                integer primary key autoincrement,\n  don_vi_id         integer not null references don_vi(id),          \n  cap_giam_sat      text not null check (cap_giam_sat in ('don_vi','phong','cheo')),\n  nguoi_giam_sat_id integer references nguoi_dung(id),\n  nhan_su_id        integer references nhan_su(id),                  \n  doi_tuong         text,                \n  nguoi_duoc_gs     text,                \n  thoi_gian_gs      text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now')),\n  so_co_hoi         integer not null default 0,   \n  so_dat            integer not null default 0,   \n  ti_le             real,                          \n  ket_qua           text,                          \n  ghi_chu           text,\n  chu_ky            text,                          \n  created_at        text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now'))\n)",
   "create index vst_phieu_dv_cap_tg_idx on vst_phieu (don_vi_id, cap_giam_sat, thoi_gian_gs)",
   "create index vst_phieu_nguoi_gs_idx  on vst_phieu (nguoi_giam_sat_id)",
   "create table vst_chi_tiet (\n  id        integer primary key autoincrement,\n  phieu_id  integer not null references vst_phieu(id) on delete cascade,\n  thoi_diem integer not null,                     \n  ket_qua   text not null check (ket_qua in ('dat','khong_dat','khong_ap_dung')),\n  ghi_chu   text\n)",
   "create index vst_chi_tiet_phieu_idx on vst_chi_tiet (phieu_id)"
  ]
 },
 {
  "name": "0014_vst_seed_hoi_suc_ngoai.sql",
  "cau": []
 },
 {
  "name": "0015_quy_trinh_ve_sinh_tay.sql",
  "cau": [
   "insert into quy_trinh_ky_thuat (ma, ten, nhom, tong_diem_chuan) values\n  ('QT01', 'Quy trình vệ sinh tay thường quy (6 bước)', 'Kiểm soát nhiễm khuẩn', 10)",
   "insert into bang_kiem_muc (quy_trinh_id, ma_muc, thu_tu, noi_dung, diem_toi_da, la_nhom) values\n  ((select id from quy_trinh_ky_thuat where ma='QT01'), '1', 1, 'Chuẩn bị', 2, true),\n  ((select id from quy_trinh_ky_thuat where ma='QT01'), '1.1', 2, 'Chuẩn bị phương tiện: nước sạch, xà phòng hoặc dung dịch sát khuẩn tay chứa cồn, khăn lau tay dùng một lần.', 1, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT01'), '1.2', 3, 'Tháo bỏ trang sức ở tay (nhẫn, đồng hồ); móng tay cắt ngắn, không sơn móng.', 1, false),\n\n  ((select id from quy_trinh_ky_thuat where ma='QT01'), '2', 4, 'Sáu bước chà tay', 7, true),\n  ((select id from quy_trinh_ky_thuat where ma='QT01'), '2.1', 5, 'Bước 1: Làm ướt hai bàn tay, lấy xà phòng/dung dịch sát khuẩn; chà hai lòng bàn tay vào nhau.', 1, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT01'), '2.2', 6, 'Bước 2: Chà lòng bàn tay này lên mu và kẽ ngoài các ngón của bàn tay kia và ngược lại.', 1, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT01'), '2.3', 7, 'Bước 3: Chà hai lòng bàn tay vào nhau, miết mạnh các kẽ trong của các ngón tay.', 1, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT01'), '2.4', 8, 'Bước 4: Chà mặt ngoài các ngón tay của bàn tay này vào lòng bàn tay kia.', 1, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT01'), '2.5', 9, 'Bước 5: Xoay ngón cái của bàn tay này trong lòng bàn tay kia và ngược lại.', 1, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT01'), '2.6', 10, 'Bước 6: Xoay các đầu ngón tay của bàn tay này trong lòng bàn tay kia và ngược lại.', 1, false),\n  ((select id from quy_trinh_ky_thuat where ma='QT01'), '2.7', 11, 'Bảo đảm thời gian: mỗi bước chà tối thiểu 5 lần; tổng thời gian tối thiểu theo quy định (rửa với nước 30–60 giây, sát khuẩn cồn 20–30 giây).', 1, false),\n\n  ((select id from quy_trinh_ky_thuat where ma='QT01'), '3', 12, 'Hoàn tất', 1, true),\n  ((select id from quy_trinh_ky_thuat where ma='QT01'), '3.1', 13, 'Tráng tay dưới vòi nước và làm khô bằng khăn dùng một lần (nếu rửa với nước); không chạm lại vào vòi/bề mặt bẩn; tay khô sạch trước khi thao tác.', 1, false)"
  ]
 },
 {
  "name": "0016_nhat_ky_chuyen_khoa.sql",
  "cau": [
   "create table nhan_su_log_moi (\n  id            integer primary key autoincrement,\n  nhan_su_id    integer not null,\n  ho_ten        text,\n  hanh_dong     text not null\n                check (hanh_dong in ('them','sua','xoa','chuyen_nghi','chuyen_khoa','nhap_excel')),\n  thay_doi      text,\n  nguoi_dung_id integer references nguoi_dung(id),\n  nguoi_thao_tac text,\n  thoi_diem     text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now'))\n)",
   "insert into nhan_su_log_moi\n  (id, nhan_su_id, ho_ten, hanh_dong, thay_doi, nguoi_dung_id, nguoi_thao_tac, thoi_diem)\nselect id, nhan_su_id, ho_ten, hanh_dong, thay_doi, nguoi_dung_id, nguoi_thao_tac, thoi_diem\nfrom nhan_su_log",
   "drop table nhan_su_log",
   "alter table nhan_su_log_moi rename to nhan_su_log",
   "create index nhan_su_log_ns_idx on nhan_su_log (nhan_su_id, thoi_diem desc)"
  ]
 },
 {
  "name": "0017_qlcl_import.sql",
  "cau": [
   "alter table vst_phieu add column nguon    text",
   "alter table vst_phieu add column nguon_id text",
   "create unique index vst_phieu_nguon_idx on vst_phieu (nguon, nguon_id) where nguon is not null"
  ]
 },
 {
  "name": "0018_vst_nguoi_giam_sat_ten.sql",
  "cau": [
   "alter table vst_phieu add column nguoi_giam_sat_ten text"
  ]
 },
 {
  "name": "0019_vst_backfill_nguoi_gs.sql",
  "cau": [
   "update vst_phieu\nset nguoi_giam_sat_ten = nullif(\n  trim(\n    case\n      when instr(substr(ghi_chu, instr(ghi_chu, 'Người GS: ') + length('Người GS: ')), '. ') > 0\n      then substr(\n             substr(ghi_chu, instr(ghi_chu, 'Người GS: ') + length('Người GS: ')),\n             1,\n             instr(substr(ghi_chu, instr(ghi_chu, 'Người GS: ') + length('Người GS: ')), '. ') - 1\n           )\n      else substr(ghi_chu, instr(ghi_chu, 'Người GS: ') + length('Người GS: '))\n    end\n  ),\n  '(không rõ)'\n)\nwhere nguon = 'qlcl_vst'\n  and nguoi_giam_sat_ten is null\n  and ghi_chu like '%Người GS: %'"
  ]
 },
 {
  "name": "0020_don_vi_so_bac_sy.sql",
  "cau": [
   "alter table don_vi add column so_bac_sy integer not null default 0"
  ]
 },
 {
  "name": "0021_nguoi_dung_trinh_do.sql",
  "cau": [
   "alter table nguoi_dung add column trinh_do text"
  ]
 },
 {
  "name": "0022_bao_cao_ngay_cls.sql",
  "cau": [
   "create table danh_muc_dvkt (\n  id         integer primary key autoincrement,\n  ten        text not null collate nocase unique,\n  active     integer not null default 1,\n  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now'))\n)",
   "create table bao_cao_ngay_dvkt (\n  id             integer primary key autoincrement,\n  bao_cao_id     integer not null references bao_cao_ngay(id) on delete cascade,\n  loai           text not null check (loai in ('thuc_hien', 'tu_choi')),\n  thu_tu         integer not null default 0,\n  ten_dvkt       text not null,\n  noi_tru        integer not null default 0,\n  ngoai_tru      integer not null default 0,\n  ghi_chu        text,              \n  khoa_chi_dinh  text,              \n  ly_do          text               \n)",
   "create index bao_cao_ngay_dvkt_bc_idx on bao_cao_ngay_dvkt (bao_cao_id)"
  ]
 },
 {
  "name": "0023_dtlt_minh_chung.sql",
  "cau": [
   "alter table bao_cao_dtlt add column nguoi_huong_dan text",
   "alter table bao_cao_dtlt add column anh_minh_chung text",
   "alter table bao_cao_dtlt add column file_bai_giang text",
   "alter table bao_cao_dtlt add column ten_file_bai_giang text"
  ]
 },
 {
  "name": "0024_bcn_ngoai_tru.sql",
  "cau": [
   "alter table bao_cao_ngay add column dd_ngoai_tru integer not null default 0",
   "alter table bao_cao_ngay add column so_bn_ngoai_tru integer not null default 0"
  ]
 },
 {
  "name": "0025_qt11_cong_khai_thuoc.sql",
  "cau": [
   "delete from bang_kiem_muc\n where quy_trinh_id in (select id from quy_trinh_ky_thuat q\n                         where q.ma = 'QT11'\n                           and not exists (select 1 from giam_sat g where g.quy_trinh_id = q.id))",
   "delete from quy_trinh_ky_thuat\n where ma = 'QT11'\n   and not exists (select 1 from giam_sat g where g.quy_trinh_id = quy_trinh_ky_thuat.id)",
   "update quy_trinh_ky_thuat\n   set ma = 'QT11-TT23',\n       ten = ten || ' (bảng kiểm cũ)',\n       active = 0\n where ma = 'QT11'",
   "insert into quy_trinh_ky_thuat (ma, ten, nhom, tong_diem_chuan) values\n  ('QT11', 'Giám sát công khai sử dụng thuốc của điều dưỡng', 'Dùng thuốc', 17)",
   "insert into bang_kiem_muc (quy_trinh_id, ma_muc, thu_tu, noi_dung, diem_toi_da, la_nhom) values\n  ((select id from quy_trinh_ky_thuat where ma='QT11'), 'I', 1, 'Giai đoạn chuẩn bị', 5, 1),\n  ((select id from quy_trinh_ky_thuat where ma='QT11'), '1', 2, 'Xem kỹ chỉ định của bác sĩ, đối chiếu sổ sử dụng thuốc tổng hợp.', 1, 0),\n  ((select id from quy_trinh_ky_thuat where ma='QT11'), '2', 3, 'Kiểm tra thông tin khai thác tiền sử dị ứng.', 1, 0),\n  ((select id from quy_trinh_ky_thuat where ma='QT11'), '3', 4, 'Chuẩn bị đủ thuốc, phương tiện cho người bệnh dùng thuốc: sổ sử dụng thuốc, khay thuốc, dụng cụ, nước, thuốc, dung môi pha thuốc (chuẩn bị dung dịch tiêm cho người bệnh phải pha đúng dung môi, đủ thể tích và theo quy định của nhà sản xuất).', 1, 0),\n  ((select id from quy_trinh_ky_thuat where ma='QT11'), '4', 5, 'Sắp xếp xe tiêm đảm bảo sạch sẽ, gọn gàng, dễ thấy, dễ lấy đúng quy định.', 1, 0),\n  ((select id from quy_trinh_ky_thuat where ma='QT11'), '5', 6, 'Chuẩn bị sẵn sàng hộp thuốc cấp cứu xử trí phản vệ.', 1, 0),\n\n  ((select id from quy_trinh_ky_thuat where ma='QT11'), 'II', 7, 'Trước khi người bệnh dùng thuốc', 5, 1),\n  ((select id from quy_trinh_ky_thuat where ma='QT11'), '6', 8, 'Hỏi lại tiền sử dị ứng thuốc của người bệnh (Bác có tiền sử dị ứng trước đó không?).', 1, 0),\n  ((select id from quy_trinh_ky_thuat where ma='QT11'), '7', 9, 'Công khai, thông báo thuốc dùng hàng ngày cho từng người bệnh trước khi dùng thuốc.', 1, 0),\n  ((select id from quy_trinh_ky_thuat where ma='QT11'), '8', 10, 'Yêu cầu người bệnh hoặc người nhà ký nhận vào phiếu công khai sử dụng thuốc.', 1, 0),\n  ((select id from quy_trinh_ky_thuat where ma='QT11'), '9', 11, 'Hướng dẫn, giải thích thông báo cho người bệnh tuân thủ điều trị.', 1, 0),\n  ((select id from quy_trinh_ky_thuat where ma='QT11'), '10', 12, 'Kiểm tra thuốc (tên thuốc, nồng độ, hàm lượng, liều dùng một lần, số lần dùng thuốc trong 24 giờ, khoảng cách giữa các lần dùng thuốc, thời điểm dùng thuốc và đường dùng thuốc) so với chỉ định, kiểm tra hạn sử dụng và chất lượng cảm quan của thuốc. Khi phát hiện những bất thường trong y lệnh như chỉ định sử dụng thuốc quá liều quy định, đường dùng không hợp lý hoặc dùng nhiều thuốc đồng thời gây tương tác hoặc hai thuốc có cùng hoạt chất trong một đơn thuốc hoặc trong cùng một ngày… điều dưỡng viên phải báo cáo với thầy thuốc điều trị hoặc thầy thuốc trực.', 1, 0),\n\n  ((select id from quy_trinh_ky_thuat where ma='QT11'), 'III', 13, 'Khi người bệnh dùng thuốc', 4, 1),\n  ((select id from quy_trinh_ky_thuat where ma='QT11'), '11', 14, 'Thực hiện 5 đúng khi sử dụng thuốc (đúng người bệnh, đúng thuốc, đúng đường dùng, đúng thời gian, đúng liều – NVYT cần hỏi tên người bệnh, năm sinh, địa chỉ đối chiếu thông tin giữa phiếu công khai sử dụng thuốc và sổ tổng hợp sử dụng thuốc).', 1, 0),\n  ((select id from quy_trinh_ky_thuat where ma='QT11'), '12', 15, 'Điều dưỡng phát thuốc, hướng dẫn sử dụng và xác nhận/chứng kiến người bệnh dùng thuốc.', 1, 0),\n  ((select id from quy_trinh_ky_thuat where ma='QT11'), '13', 16, 'Ghi tên thuốc, hàm lượng được pha vào chai dịch và đánh dấu số thứ tự chai dịch truyền (nếu có).', 1, 0),\n  ((select id from quy_trinh_ky_thuat where ma='QT11'), '14', 17, 'Ghi tên thuốc, tốc độ truyền, thời gian bắt đầu truyền với thuốc dùng đường truyền tĩnh mạch.', 1, 0),\n\n  ((select id from quy_trinh_ky_thuat where ma='QT11'), 'IV', 18, 'Sau khi người bệnh dùng thuốc', 3, 1),\n  ((select id from quy_trinh_ky_thuat where ma='QT11'), '15', 19, 'Theo dõi, kịp thời xử trí bất thường.', 1, 0),\n  ((select id from quy_trinh_ky_thuat where ma='QT11'), '16', 20, 'Gạch/đánh dấu trên sổ sử dụng thuốc khi thực hiện thuốc cho người bệnh.', 1, 0),\n  ((select id from quy_trinh_ky_thuat where ma='QT11'), '17', 21, 'Ký tên điều dưỡng xác nhận trên phiếu công khai sử dụng thuốc của người bệnh.', 1, 0)"
  ]
 },
 {
  "name": "0026_nckh_cap_thuc_hien.sql",
  "cau": [
   "alter table bao_cao_nckh add column cap_thuc_hien text"
  ]
 },
 {
  "name": "0027_bao_cao_sang_kien.sql",
  "cau": [
   "create table bao_cao_sang_kien (\n  id               integer primary key autoincrement,\n  don_vi_id        integer not null references don_vi(id),\n  ngay_bao_cao     text not null,\n  nguoi_bao_cao_id integer references nguoi_dung(id),\n  ten_sang_kien    text not null,\n  tac_gia_chinh    text,\n  nhom_tac_gia     text,\n  cap_cong_nhan    text,\n  ngay_cong_nhan   text,\n  xep_loai         text check (xep_loai in ('A','B','C','D')),\n  created_at       text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now')),\n  updated_at       text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now'))\n)",
   "create index bao_cao_sang_kien_ngay_idx on bao_cao_sang_kien (ngay_bao_cao desc)",
   "create index bao_cao_sang_kien_dv_idx   on bao_cao_sang_kien (don_vi_id)",
   "alter table don_vi add column bc_sang_kien integer not null default 1"
  ]
 },
 {
  "name": "0028_bao_cao_khoa_hoc_bai_bao.sql",
  "cau": [
   "create table bao_cao_khoa_hoc (\n  id               integer primary key autoincrement,\n  don_vi_id        integer not null references don_vi(id),\n  ngay_bao_cao     text not null,\n  nguoi_bao_cao_id integer references nguoi_dung(id),\n  ten_bao_cao      text not null,\n  hoi_nghi         text,\n  created_at       text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now')),\n  updated_at       text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now'))\n)",
   "create index bao_cao_khoa_hoc_ngay_idx on bao_cao_khoa_hoc (ngay_bao_cao desc)",
   "create index bao_cao_khoa_hoc_dv_idx   on bao_cao_khoa_hoc (don_vi_id)",
   "create table bao_cao_bai_bao (\n  id               integer primary key autoincrement,\n  don_vi_id        integer not null references don_vi(id),\n  ngay_bao_cao     text not null,\n  nguoi_bao_cao_id integer references nguoi_dung(id),\n  ten_bai_bao      text not null,\n  tap_chi          text,\n  vai_tro          text check (vai_tro in ('chinh','tham_gia')),\n  ngay_dang        text,\n  link             text,\n  created_at       text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now')),\n  updated_at       text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now'))\n)",
   "create index bao_cao_bai_bao_ngay_idx on bao_cao_bai_bao (ngay_bao_cao desc)",
   "create index bao_cao_bai_bao_dv_idx   on bao_cao_bai_bao (don_vi_id)",
   "alter table don_vi add column bc_khoa_hoc integer not null default 1",
   "alter table don_vi add column bc_bai_bao  integer not null default 1"
  ]
 },
 {
  "name": "0029_khoa_hoc_bao_cao_vien.sql",
  "cau": [
   "alter table bao_cao_khoa_hoc add column bao_cao_vien text"
  ]
 },
 {
  "name": "0030_bai_bao_tac_gia.sql",
  "cau": [
   "alter table bao_cao_bai_bao add column tac_gia text"
  ]
 },
 {
  "name": "0031_sang_kien_hinh_thuc.sql",
  "cau": [
   "alter table bao_cao_sang_kien add column dang_ky  integer not null default 1",
   "alter table bao_cao_sang_kien add column hoi_thao integer not null default 0",
   "alter table bao_cao_sang_kien add column dat_giai text\n  check (dat_giai in ('xuat_sac','nhat','nhi','ba','khuyen_khich','khong_dat'))"
  ]
 },
 {
  "name": "0032_quy_trinh_kieu_danh_gia.sql",
  "cau": [
   "alter table quy_trinh_ky_thuat add column kieu_danh_gia text not null default 'diem'",
   "update quy_trinh_ky_thuat set kieu_danh_gia = 'ti_le_dat' where ma = 'QT11'"
  ]
 },
 {
  "name": "0033_nguoi_dung_id_zalo.sql",
  "cau": [
   "alter table nguoi_dung add column id_zalo text"
  ]
 },
 {
  "name": "0034_bao_cao_ngay_thu_dung.sql",
  "cau": [
   "create table bao_cao_ngay_thu_dung (\n  id               integer primary key autoincrement,\n  bao_cao_id       integer not null references bao_cao_ngay(id) on delete cascade,\n  doi_tuong        text not null,\n  so_cu            integer not null default 0,\n  den_don_vi       integer not null default 0,\n  den_gia_dinh     integer not null default 0,\n  den_chuyen_vien  integer not null default 0,\n  den_chuyen_khoa  integer not null default 0,\n  di_khoi          integer not null default 0,\n  di_chuyen_vien   integer not null default 0,\n  di_chuyen_khoa   integer not null default 0,\n  di_nang_xin_ve   integer not null default 0,\n  di_tu_vong       integer not null default 0,\n  di_khac          integer not null default 0,\n  unique (bao_cao_id, doi_tuong)\n)"
  ]
 },
 {
  "name": "0035_khoi_tao_ban_mau.sql",
  "cau": [
   "insert or ignore into cai_dat (khoa, gia_tri, mo_ta) values\n  ('ten_benh_vien', 'Bệnh viện', 'Tên bệnh viện in trên giao diện và văn bản xuất'),\n  ('ten_phong', 'Phòng Điều dưỡng', 'Tên phòng/khoa quản lý điều dưỡng')",
   "create table if not exists bi_mat (\n  khoa    text primary key,\n  gia_tri text not null\n)"
  ]
 }
]
