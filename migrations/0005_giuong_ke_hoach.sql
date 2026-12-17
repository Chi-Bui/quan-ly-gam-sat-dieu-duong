-- =====================================================================
-- So giuong ke hoach cua tung don vi, dua vao DANH MUC.
--
-- Truoc day so giuong nhap tay tren tung phieu bao cao ngay - mot con so
-- gan nhu khong doi ma ngay nao cung phai go lai, va go lech thi ti le su
-- dung giuong sai theo. Nay khai mot lan trong danh muc, bieu mau bao cao
-- ngay tu dien san (van sua duoc neu hom do ke khac).
--
-- Phieu da luu KHONG bi dong toi: cot giuong_ke_hoach cua bang bao_cao_ngay
-- van giu nguyen so da chot theo tung ngay.
-- =====================================================================

alter table don_vi add column giuong_ke_hoach integer not null default 0;

-- Suy nguoc tu so lieu da bao cao: lay so giuong cua phieu gan nhat cua
-- moi khoa, de khong phai go lai tu dau 72 don vi.
update don_vi
   set giuong_ke_hoach = coalesce((
         select b.giuong_ke_hoach
           from bao_cao_ngay b
          where b.don_vi_id = don_vi.id and b.giuong_ke_hoach > 0
          order by b.ngay desc
          limit 1), 0);
