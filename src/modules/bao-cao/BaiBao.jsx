// src/modules/bao-cao/BaiBao.jsx
// 5h — Bài báo khoa học của đơn vị (đăng trên tạp chí).
// Khung chung ở BangBaoCaoDonVi; RPC ở worker/rpc/khoa-hoc.js.
import { Newspaper, PenLine } from 'lucide-react'
import BangBaoCaoDonVi from './BangBaoCaoDonVi'
import { VAI_TRO_BAI_BAO } from '../../lib/constants'

const CAU_HINH = {
  rpc: 'bao_cao_bai_bao',
  tieuDe: 'Bài báo',
  donVi: 'bài báo',
  tepExcel: 'bai-bao',
  truong: [
    { key: 'ten_bai_bao', nhan: 'Tên bài báo', kieu: 'textarea', batBuoc: true, full: true, chinh: true, width: '21%' },
    { key: 'tac_gia', nhan: 'Tên tác giả', kieu: 'nhan_su', width: '12%' },
    { key: 'tap_chi', nhan: 'Đăng trên tạp chí', width: '13%' },
    { key: 'vai_tro', nhan: 'Vai trò', kieu: 'chon', options: VAI_TRO_BAI_BAO, width: '9%' },
    { key: 'ngay_dang', nhan: 'Ngày đăng báo', kieu: 'ngay', width: '9%' },
    { key: 'link', nhan: 'Link bài báo', kieu: 'link', full: true, width: '8%' },
  ],
  the: [
    { icon: Newspaper, label: 'Bài báo trong kỳ', tone: 'brand', dem: (rows) => rows.length },
    { icon: PenLine, label: 'Tác giả chính', tone: 'ok', dem: (rows) => rows.filter((r) => r.vai_tro === 'chinh').length },
  ],
}

export default function BaiBao() {
  return <BangBaoCaoDonVi cauHinh={CAU_HINH} />
}
