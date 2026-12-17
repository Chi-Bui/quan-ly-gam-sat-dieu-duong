-- =====================================================================
-- Va ten nguoi giam sat cho cac phieu QLCL da nhap TRUOC khi co cot
-- nguoi_giam_sat_ten (0018).
--
-- Code import cu ghi ten GS vao ghi_chu dang:
--   "Nhap tu QLCL — Nguoi GS: <ten>"            (khong co ghi chu chung)
--   "Nhap tu QLCL — Nguoi GS: <ten>. <ghi chu>" (co ghi chu chung)
-- Trich phan sau "Nguoi GS: " den truoc ". " dau tien (hoac het chuoi) ->
-- do vao nguoi_giam_sat_ten. GIU NGUYEN ghi_chu de con dau vet.
--
-- Chi dong vao phieu nguon QLCL chua co ten; '(khong ro)' -> de NULL de
-- phan hien thi tu fallback.
-- =====================================================================

update vst_phieu
set nguoi_giam_sat_ten = nullif(
  trim(
    case
      when instr(substr(ghi_chu, instr(ghi_chu, 'Người GS: ') + length('Người GS: ')), '. ') > 0
      then substr(
             substr(ghi_chu, instr(ghi_chu, 'Người GS: ') + length('Người GS: ')),
             1,
             instr(substr(ghi_chu, instr(ghi_chu, 'Người GS: ') + length('Người GS: ')), '. ') - 1
           )
      else substr(ghi_chu, instr(ghi_chu, 'Người GS: ') + length('Người GS: '))
    end
  ),
  '(không rõ)'
)
where nguon = 'qlcl_vst'
  and nguoi_giam_sat_ten is null
  and ghi_chu like '%Người GS: %';
