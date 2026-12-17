-- =====================================================================
-- BAN MAU: thong tin don vi su dung + khoa bi mat tu sinh.
--
-- - cai_dat.ten_benh_vien / ten_phong: in tren giao dien, phieu giam sat,
--   bao cao Word. Quan tri vien dat o man hinh khoi tao va sua o
--   Cau hinh > Tham so he thong.
-- - bi_mat: luu SESSION_SECRET tu sinh khi chua dat bien moi truong.
--   Tach khoi cai_dat vi cai_dat doc duoc boi moi tai khoan da dang nhap.
-- =====================================================================

insert or ignore into cai_dat (khoa, gia_tri, mo_ta) values
  ('ten_benh_vien', 'Bệnh viện', 'Tên bệnh viện in trên giao diện và văn bản xuất'),
  ('ten_phong', 'Phòng Điều dưỡng', 'Tên phòng/khoa quản lý điều dưỡng');

create table if not exists bi_mat (
  khoa    text primary key,
  gia_tri text not null
);
