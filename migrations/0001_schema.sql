-- =====================================================================
-- CONG TAC DIEU DUONG - luoc do D1 (SQLite).
-- Chuyen the tu supabase/schema.sql (PostgreSQL) sang SQLite:
--   bigint generated always as identity -> integer primary key autoincrement
--   boolean                             -> integer 0/1
--   date                                -> text 'YYYY-MM-DD'
--   timestamptz                         -> text ISO 8601 UTC ('...Z')
--   numeric                             -> real
-- Toan bo phan quyen (RLS + security definer cu) nay do Worker kiem:
-- xem worker/lib/auth.js.
-- =====================================================================

-- ------------------------------------------------------------------ --
-- DANH MUC
-- ------------------------------------------------------------------ --
create table don_vi (
  id         integer primary key autoincrement,
  ma         text not null unique,
  ten        text not null,
  khoi       text,                      -- noi | ngoai | cls | co_quan
  ghi_chu    text,
  active     integer not null default 1,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

create table co_quan_ban_hanh (
  id     integer primary key autoincrement,
  ten    text not null,
  cap    text,                          -- trung_uong | bo | so | benh_vien ...
  active integer not null default 1
);

create table quy_trinh_ky_thuat (
  id              integer primary key autoincrement,
  ma              text unique,
  ten             text not null,
  nhom            text,
  tong_diem_chuan real not null default 10,
  active          integer not null default 1,
  created_at      text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

create table bang_kiem_muc (
  id                integer primary key autoincrement,
  quy_trinh_id      integer not null references quy_trinh_ky_thuat(id) on delete cascade,
  ma_muc            text,                -- giu dung danh so ban goc: 1, 1.1, 2.7
  thu_tu            integer not null,
  noi_dung          text not null,
  diem_toi_da       real not null default 1,
  la_nhom           integer not null default 0,
  la_muc_quan_trong integer not null default 0
);
create index bang_kiem_muc_qt_tt_idx on bang_kiem_muc (quy_trinh_id, thu_tu);

create table chi_so_bao_cao (
  id           integer primary key autoincrement,
  ma           text not null unique,
  ten          text not null,
  don_vi_tinh  text,
  nhom         text,
  kieu_du_lieu text not null default 'so',   -- so | ti_le | text
  thu_tu       integer not null default 0,
  active       integer not null default 1
);

-- ------------------------------------------------------------------ --
-- NGUOI DUNG (auth tu quan)
-- mat_khau_hash: bcrypt ($2...) mang tu Supabase sang, hoac pbkdf2
-- ($pbkdf2-sha256$...) do Worker sinh. Dang nhap dung mat khau se tu doi
-- hash bcrypt cu sang pbkdf2.
-- ------------------------------------------------------------------ --
create table nguoi_dung (
  id            integer primary key autoincrement,
  username      text not null unique,
  mat_khau_hash text not null,
  ho_ten        text not null,
  don_vi_id     integer references don_vi(id),
  vai_tro       text not null default 'dd_truong'
                check (vai_tro in ('admin','phong_dd','dd_truong','lanh_dao')),
  chuc_vu       text,
  active        integer not null default 1,
  created_at    text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

-- ------------------------------------------------------------------ --
-- NHAN SU (ho so dieu duong - KHAC nguoi_dung)
-- ------------------------------------------------------------------ --
create table nhan_su (
  id                integer primary key autoincrement,
  ho_ten            text not null,
  don_vi_id         integer not null references don_vi(id),
  avatar_url        text,
  gioi_tinh         text,
  ngay_sinh         text,
  trinh_do          text,                -- TC | CD | DH | SDH
  chuc_danh         text,                -- DD | HS | KTV ...
  so_cchn           text,
  ngay_cap_cchn     text,
  pham_vi_hanh_nghe text,
  han_cchn          text,
  so_dien_thoai     text,
  bat_dau_cong_tac  text,
  doi_tuong         text check (doi_tuong is null or doi_tuong in ('quan','ldhd')),
  loai              text check (loai is null or loai in ('chinh_thuc','hoc_viec','thu_viec')),
  hoc_viec_tu       text,
  hoc_viec_den      text,
  thu_viec_tu       text,
  thu_viec_den      text,
  hd_ky_ngay        text,
  hd_het_ngay       text,
  trang_thai        text not null default 'dang_lam',   -- dang_lam | nghi
  ghi_chu           text,
  created_at        text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
create index nhan_su_don_vi_idx   on nhan_su (don_vi_id);
create index nhan_su_han_cchn_idx on nhan_su (han_cchn);

-- ------------------------------------------------------------------ --
-- VAN BAN
-- ------------------------------------------------------------------ --
create table van_ban (
  id                  integer primary key autoincrement,
  so_ky_hieu          text,
  trich_yeu           text not null,
  loai_van_ban        text,
  co_quan_ban_hanh_id integer references co_quan_ban_hanh(id),
  ngay_ban_hanh       text,
  ngay_hieu_luc       text,
  ngay_het_hieu_luc   text,
  linh_vuc            text,
  file_url            text,              -- duong dan /api/tep/... tren R2
  nguoi_dang_id       integer references nguoi_dung(id),
  created_at          text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
create index van_ban_ngay_idx on van_ban (ngay_ban_hanh desc);

-- ------------------------------------------------------------------ --
-- GIAM SAT 2 CAP
-- ------------------------------------------------------------------ --
create table giam_sat (
  id                integer primary key autoincrement,
  quy_trinh_id      integer not null references quy_trinh_ky_thuat(id),
  don_vi_id         integer not null references don_vi(id),   -- don vi DUOC giam sat
  cap_giam_sat      text not null check (cap_giam_sat in ('don_vi','phong','cheo')),
  nguoi_giam_sat_id integer references nguoi_dung(id),
  nhan_su_id        integer references nhan_su(id),
  nguoi_duoc_gs     text,
  thoi_gian_gs      text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  tong_diem         real,
  diem_toi_da       real,
  ti_le             real,
  ket_qua           text,                -- dat | khong_dat
  ket_luan          text,
  kien_nghi         text,
  chu_ky            text,                -- anh chu ky nguoi giam sat (data URL PNG)
  created_at        text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
create index giam_sat_dv_cap_tg_idx on giam_sat (don_vi_id, cap_giam_sat, thoi_gian_gs);
create index giam_sat_nguoi_gs_idx  on giam_sat (nguoi_giam_sat_id);
create index giam_sat_qt_idx        on giam_sat (quy_trinh_id);

create table giam_sat_chi_tiet (
  id               integer primary key autoincrement,
  giam_sat_id      integer not null references giam_sat(id) on delete cascade,
  bang_kiem_muc_id integer not null references bang_kiem_muc(id),
  diem_dat         real not null default 0,
  dat              integer,
  ghi_chu          text
);
create index giam_sat_ct_gs_idx on giam_sat_chi_tiet (giam_sat_id);

-- ------------------------------------------------------------------ --
-- BAO CAO THANG (EAV de chi so cau hinh duoc)
-- ------------------------------------------------------------------ --
create table bao_cao_thang (
  id             integer primary key autoincrement,
  don_vi_id      integer not null references don_vi(id),
  thang          integer not null check (thang between 1 and 12),
  nam            integer not null,
  trang_thai     text not null default 'nhap',   -- nhap | da_nop | da_duyet | tra_lai
  nguoi_nop_id   integer references nguoi_dung(id),
  ngay_nop       text,
  nguoi_duyet_id integer references nguoi_dung(id),
  ngay_duyet     text,
  ghi_chu        text,
  created_at     text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  unique (don_vi_id, thang, nam)
);
create index bao_cao_thang_ky_idx on bao_cao_thang (nam, thang);

create table bao_cao_gia_tri (
  id               integer primary key autoincrement,
  bao_cao_thang_id integer not null references bao_cao_thang(id) on delete cascade,
  chi_so_id        integer not null references chi_so_bao_cao(id),
  gia_tri_so       real,
  gia_tri_text     text,
  unique (bao_cao_thang_id, chi_so_id)
);

-- ------------------------------------------------------------------ --
-- BAO CAO NGAY (moi khoa mot phieu / ngay)
-- Chi luu SO LIEU NHAP TAY; cac o suy ra duoc tinh luc doc. Rieng
-- truc_tiep_cham_soc duoc chot lai theo ngay (Worker tu tinh) vi tong so DD
-- thay doi theo thoi gian, so lieu cu phai giu nguyen.
-- ------------------------------------------------------------------ --
create table bao_cao_ngay (
  id                 integer primary key autoincrement,
  don_vi_id          integer not null references don_vi(id),
  ngay               text not null,
  nguoi_bao_cao_id   integer references nguoi_dung(id),
  nghi_truc          integer not null default 0,
  nghi_phep          integer not null default 0,   -- nghi phep / tranh thu / thai san
  cong_tac           integer not null default 0,
  vong_ngoai         integer not null default 0,   -- linh thuoc, chay ngoai...
  truc_tiep_cham_soc integer not null default 0,
  so_bn_dieu_tri     integer not null default 0,
  giuong_ke_hoach    integer not null default 0,
  nb_csc1            integer not null default 0,
  nb_csc2_3          integer not null default 0,
  y_kien             text,
  created_at         text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at         text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  unique (don_vi_id, ngay)
);
create index bao_cao_ngay_ngay_idx on bao_cao_ngay (ngay desc);

-- ------------------------------------------------------------------ --
-- BAO CAO DAO TAO LIEN TUC / NGHIEN CUU KHOA HOC
-- ------------------------------------------------------------------ --
create table bao_cao_dtlt (
  id               integer primary key autoincrement,
  don_vi_id        integer not null references don_vi(id),
  ngay_bao_cao     text not null,
  nguoi_bao_cao_id integer references nguoi_dung(id),
  noi_dung         text not null,
  hinh_thuc        text,   -- tap_huan | hoi_thao | sinh_hoat_cm | tai_cho | truc_tuyen | khac
  so_nguoi         integer not null default 0,
  gio_tin_chi      real not null default 0,
  created_at       text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at       text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
create index bao_cao_dtlt_ngay_idx on bao_cao_dtlt (ngay_bao_cao desc);
create index bao_cao_dtlt_dv_idx   on bao_cao_dtlt (don_vi_id);

create table bao_cao_nckh (
  id               integer primary key autoincrement,
  don_vi_id        integer not null references don_vi(id),
  ngay_bao_cao     text not null,
  nguoi_bao_cao_id integer references nguoi_dung(id),
  ten_de_tai       text not null,
  chu_nhiem        text,
  ngay_bat_dau     text,
  trang_thai       text not null default 'dang_ky'
                   check (trang_thai in ('dang_ky','dang_thuc_hien','nghiem_thu','tam_dung')),
  ngay_ket_thuc    text,
  created_at       text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at       text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
create index bao_cao_nckh_ngay_idx on bao_cao_nckh (ngay_bao_cao desc);
create index bao_cao_nckh_dv_idx   on bao_cao_nckh (don_vi_id);

-- ------------------------------------------------------------------ --
-- CAI DAT he thong
-- ------------------------------------------------------------------ --
create table cai_dat (
  khoa    text primary key,
  gia_tri text not null,
  mo_ta   text
);

insert into cai_dat (khoa, gia_tri, mo_ta) values
  ('nguong_dat_giam_sat',   '90', 'Ti le % toi thieu de phieu giam sat duoc tinh DAT'),
  ('so_ngay_canh_bao_cchn', '90', 'Canh bao CCHN sap het han trong bao nhieu ngay toi'),
  ('han_nop_bao_cao_ngay',  '5',  'Ngay cua thang ke tiep la han nop bao cao thang');
