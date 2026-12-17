-- =====================================================================
-- Bao cao ngay khoi Can lam sang (CLS).
-- Phieu CLS dung chung bang bao_cao_ngay (nhan luc: nghi truc / nghi phep /
-- cong tac; truc_tiep_cham_soc = so KTV lam viec trong ngay; y_kien = kien
-- nghi, de xuat). Rieng hai bang "Thuc hien DVKT" va "Tu choi DVKT" co so
-- dong tuy y nen tach ra bang chi tiet.
--
-- danh_muc_dvkt: ten dich vu ky thuat de goi y khi nhap. Ten moi go tay tren
-- phieu tu dong duoc them vao danh muc khi luu.
-- =====================================================================

create table danh_muc_dvkt (
  id         integer primary key autoincrement,
  ten        text not null collate nocase unique,
  active     integer not null default 1,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

create table bao_cao_ngay_dvkt (
  id             integer primary key autoincrement,
  bao_cao_id     integer not null references bao_cao_ngay(id) on delete cascade,
  loai           text not null check (loai in ('thuc_hien', 'tu_choi')),
  thu_tu         integer not null default 0,
  ten_dvkt       text not null,
  noi_tru        integer not null default 0,
  ngoai_tru      integer not null default 0,
  ghi_chu        text,              -- bang Thuc hien
  khoa_chi_dinh  text,              -- bang Tu choi
  ly_do          text               -- bang Tu choi
);
create index bao_cao_ngay_dvkt_bc_idx on bao_cao_ngay_dvkt (bao_cao_id);
