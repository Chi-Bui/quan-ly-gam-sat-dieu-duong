-- =====================================================================
-- Bao cao ngay khoi lam sang: bang Bien dong nguoi benh (thu dung).
-- Moi phieu co mot dong cho moi doi tuong (danh sach o chung/thu-dung.js).
--   so_cu    = "Con lai" cua phieu lien truoc (phieu dau tien nhap tay)
--   den_*    nguoi benh tang, di_* nguoi benh giam
-- bao_cao_ngay.so_bn_dieu_tri = tong "Con lai" cac dong noi tru
-- (phieu cu khong co bang nay: giu nguyen so da nhap tay).
-- =====================================================================

create table bao_cao_ngay_thu_dung (
  id               integer primary key autoincrement,
  bao_cao_id       integer not null references bao_cao_ngay(id) on delete cascade,
  doi_tuong        text not null,
  so_cu            integer not null default 0,
  den_don_vi       integer not null default 0,
  den_gia_dinh     integer not null default 0,
  den_chuyen_vien  integer not null default 0,
  den_chuyen_khoa  integer not null default 0,
  di_khoi          integer not null default 0,
  di_chuyen_vien   integer not null default 0,
  di_chuyen_khoa   integer not null default 0,
  di_nang_xin_ve   integer not null default 0,
  di_tu_vong       integer not null default 0,
  di_khac          integer not null default 0,
  unique (bao_cao_id, doi_tuong)
);
