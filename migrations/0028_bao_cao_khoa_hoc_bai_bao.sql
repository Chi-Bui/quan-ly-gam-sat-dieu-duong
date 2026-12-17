-- =====================================================================
-- Hai bao cao moi cua don vi (Bao cao -> ...):
--   bao_cao_khoa_hoc : bao cao khoa hoc trinh bay tai hoi nghi
--   bao_cao_bai_bao  : bai bao dang tren tap chi
-- Kem co bc_khoa_hoc / bc_bai_bao de bat/tat theo don vi o Cau hinh bao cao.
-- =====================================================================
create table bao_cao_khoa_hoc (
  id               integer primary key autoincrement,
  don_vi_id        integer not null references don_vi(id),
  ngay_bao_cao     text not null,
  nguoi_bao_cao_id integer references nguoi_dung(id),
  ten_bao_cao      text not null,
  hoi_nghi         text,
  created_at       text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at       text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
create index bao_cao_khoa_hoc_ngay_idx on bao_cao_khoa_hoc (ngay_bao_cao desc);
create index bao_cao_khoa_hoc_dv_idx   on bao_cao_khoa_hoc (don_vi_id);

create table bao_cao_bai_bao (
  id               integer primary key autoincrement,
  don_vi_id        integer not null references don_vi(id),
  ngay_bao_cao     text not null,
  nguoi_bao_cao_id integer references nguoi_dung(id),
  ten_bai_bao      text not null,
  tap_chi          text,
  vai_tro          text check (vai_tro in ('chinh','tham_gia')),
  ngay_dang        text,
  link             text,
  created_at       text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at       text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
create index bao_cao_bai_bao_ngay_idx on bao_cao_bai_bao (ngay_bao_cao desc);
create index bao_cao_bai_bao_dv_idx   on bao_cao_bai_bao (don_vi_id);

alter table don_vi add column bc_khoa_hoc integer not null default 1;
alter table don_vi add column bc_bai_bao  integer not null default 1;
