-- =====================================================================
-- Module Giam sat tuan thu ve sinh tay (WHO 5 thoi diem).
--
-- KHAC giam sat quy trinh ky thuat (cham diem theo bang kiem): moi phieu la
-- MOT lan quan sat mot nhan vien y te, ghi ket qua o 5 thoi diem, moi thoi
-- diem nhan mot trong ba trang thai: dat / khong dat / khong ap dung.
--
-- Ti le tuan thu = so co hoi DAT / tong so CO HOI, trong do CO HOI = so thoi
-- diem co ap dung (dat + khong dat); "khong ap dung" KHONG tinh vao mau so.
-- Vi ban chat "co hoi" nay khac han cham diem nen dung bang RIENG, khong
-- tron vao giam_sat / giam_sat_chi_tiet.
-- =====================================================================

create table vst_phieu (
  id                integer primary key autoincrement,
  don_vi_id         integer not null references don_vi(id),          -- khoa duoc giam sat
  cap_giam_sat      text not null check (cap_giam_sat in ('don_vi','phong','cheo')),
  nguoi_giam_sat_id integer references nguoi_dung(id),
  nhan_su_id        integer references nhan_su(id),                  -- nguoi duoc GS (neu co ho so)
  doi_tuong         text,                -- DD | BS | KTV | NVVS | HV | KHAC
  nguoi_duoc_gs     text,                -- ten tu do khi khong chon nhan su
  thoi_gian_gs      text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  so_co_hoi         integer not null default 0,   -- so thoi diem ap dung (dat + khong dat)
  so_dat            integer not null default 0,   -- so thoi diem dat
  ti_le             real,                          -- so_dat / so_co_hoi * 100
  ket_qua           text,                          -- dat | khong_dat (theo nguong)
  ghi_chu           text,
  chu_ky            text,                          -- anh chu ky nguoi giam sat (data URL)
  created_at        text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
create index vst_phieu_dv_cap_tg_idx on vst_phieu (don_vi_id, cap_giam_sat, thoi_gian_gs);
create index vst_phieu_nguoi_gs_idx  on vst_phieu (nguoi_giam_sat_id);

create table vst_chi_tiet (
  id        integer primary key autoincrement,
  phieu_id  integer not null references vst_phieu(id) on delete cascade,
  thoi_diem integer not null,                     -- 1..5 (xem chung/ve-sinh-tay.js)
  ket_qua   text not null check (ket_qua in ('dat','khong_dat','khong_ap_dung')),
  ghi_chu   text
);
create index vst_chi_tiet_phieu_idx on vst_chi_tiet (phieu_id);
