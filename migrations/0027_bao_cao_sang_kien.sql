-- =====================================================================
-- Bao cao SANG KIEN, CAI TIEN cua don vi (Bao cao -> Sang kien, cai tien).
-- Moi dong la mot sang kien. Cap cong nhan dung chung ma voi cap de tai
-- NCKH: co_so | hoc_vien | bo | nha_nuoc. Xep loai A/B/C/D.
-- Them co bc_sang_kien de bat/tat theo don vi o Cau hinh bao cao.
-- =====================================================================
create table bao_cao_sang_kien (
  id               integer primary key autoincrement,
  don_vi_id        integer not null references don_vi(id),
  ngay_bao_cao     text not null,
  nguoi_bao_cao_id integer references nguoi_dung(id),
  ten_sang_kien    text not null,
  tac_gia_chinh    text,
  nhom_tac_gia     text,
  cap_cong_nhan    text,
  ngay_cong_nhan   text,
  xep_loai         text check (xep_loai in ('A','B','C','D')),
  created_at       text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at       text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
create index bao_cao_sang_kien_ngay_idx on bao_cao_sang_kien (ngay_bao_cao desc);
create index bao_cao_sang_kien_dv_idx   on bao_cao_sang_kien (don_vi_id);

alter table don_vi add column bc_sang_kien integer not null default 1;
