-- =====================================================================
-- CHO PHEP HANH DONG 'chuyen_khoa' TRONG NHAT KY NHAN SU
--
-- Them nut "Chuyen khoa": DD truong dieu chuyen nhan vien khoa minh sang khoa
-- khac. Thao tac nay ghi mot dong nhat ky voi hanh_dong = 'chuyen_khoa', nhung
-- CHECK cu (0007) chi cho 5 gia tri nen insert se bi chan. SQLite khong sua
-- duoc CHECK truc tiep -> dung lai bang, giu nguyen du lieu va id cu.
-- =====================================================================

create table nhan_su_log_moi (
  id            integer primary key autoincrement,
  nhan_su_id    integer not null,
  ho_ten        text,
  hanh_dong     text not null
                check (hanh_dong in ('them','sua','xoa','chuyen_nghi','chuyen_khoa','nhap_excel')),
  thay_doi      text,
  nguoi_dung_id integer references nguoi_dung(id),
  nguoi_thao_tac text,
  thoi_diem     text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

insert into nhan_su_log_moi
  (id, nhan_su_id, ho_ten, hanh_dong, thay_doi, nguoi_dung_id, nguoi_thao_tac, thoi_diem)
select id, nhan_su_id, ho_ten, hanh_dong, thay_doi, nguoi_dung_id, nguoi_thao_tac, thoi_diem
from nhan_su_log;

drop table nhan_su_log;
alter table nhan_su_log_moi rename to nhan_su_log;

create index nhan_su_log_ns_idx on nhan_su_log (nhan_su_id, thoi_diem desc);
