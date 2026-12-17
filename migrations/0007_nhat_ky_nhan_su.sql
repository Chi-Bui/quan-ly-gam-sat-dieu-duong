-- =====================================================================
-- NHAT KY THAY DOI HO SO NHAN SU
--
-- Ho so nhan su la thu bi sua nhieu tay: DD truong khoa sua nguoi cua khoa
-- minh, Phong DD sua toan vien, lai them nhap Excel va cap nhat hang loat.
-- Truoc day sua xong khong con dau vet gi - cai nhau "ai doi han CCHN cua
-- nguoi nay" thi khong tra lai duoc.
--
-- Moi lan ghi sinh MOT dong log, cot thay_doi la mang JSON chi nhung truong
-- THUC SU doi:
--   [{"truong":"han_cchn","cu":"2026-05-01","moi":"2031-05-01"}]
-- Them moi va xoa thi thay_doi = null (khong co gi de so).
--
-- nhan_su_id CO Y khong dat khoa ngoai: xoa han ho so thi log van con, do
-- moi la luc can tra cuu nhat. Doi lai phai tu don log khi muon xoa han.
-- =====================================================================

create table nhan_su_log (
  id            integer primary key autoincrement,
  nhan_su_id    integer not null,
  ho_ten        text,                -- chup lai ten luc do, ho so xoa roi van doc duoc
  hanh_dong     text not null
                check (hanh_dong in ('them','sua','xoa','chuyen_nghi','nhap_excel')),
  thay_doi      text,                -- mang JSON [{truong, cu, moi}], null neu khong co
  nguoi_dung_id integer references nguoi_dung(id),
  nguoi_thao_tac text,               -- chup lai ten nguoi thao tac
  thoi_diem     text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

-- Tra cuu luon theo mot ho so, moi nhat truoc
create index nhan_su_log_ns_idx on nhan_su_log (nhan_su_id, thoi_diem desc);
