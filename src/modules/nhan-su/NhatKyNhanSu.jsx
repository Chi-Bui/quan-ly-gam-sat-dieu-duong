// src/modules/nhan-su/NhatKyNhanSu.jsx
// Nhật ký thay đổi của một hồ sơ nhân sự.
//
// Server chỉ lưu TÊN TRƯỜNG và giá trị thô (`han_cchn`, `dang_lam`…); phần
// dịch sang tiếng Việt nằm ở đây, dùng chung đúng bộ nhãn với biểu mẫu nhập
// liệu nên đọc nhật ký thấy y hệt chữ trên màn hình sửa hồ sơ.
import { useQuery } from '@tanstack/react-query'
import {
  History, UserPlus, PencilLine, Trash2, LogOut, FileSpreadsheet, ArrowRightLeft,
} from 'lucide-react'
import { rpc } from '../../lib/api'
import { useAuth } from '../../auth/AuthContext'
import Modal from '../../components/Modal'
import { Badge, Loading, ErrorBox, Empty } from '../../components/ui'
import { useDonVi } from '../../lib/hooks'
import { ngayGio } from '../../lib/format'
import {
  TRINH_DO, CHUC_DANH, TRANG_THAI_NHAN_SU, DOI_TUONG_NHAN_SU, LOAI_NHAN_SU,
} from '../../lib/constants'

/** Tên trường trong CSDL -> nhãn hiện trên màn hình. */
const NHAN_TRUONG = {
  ho_ten: 'Họ và tên',
  don_vi_id: 'Đơn vị',
  gioi_tinh: 'Giới tính',
  ngay_sinh: 'Ngày sinh',
  trinh_do: 'Trình độ',
  chuc_danh: 'Chức danh',
  so_cchn: 'Số CCHN',
  ngay_cap_cchn: 'Ngày cấp CCHN',
  pham_vi_hanh_nghe: 'Phạm vi hành nghề',
  han_cchn: 'Hạn CCHN',
  so_dien_thoai: 'Điện thoại',
  bat_dau_cong_tac: 'Bắt đầu công tác',
  doi_tuong: 'Đối tượng',
  loai: 'Loại',
  hoc_viec_tu: 'Học việc từ',
  hoc_viec_den: 'Học việc đến',
  thu_viec_tu: 'Thử việc từ',
  thu_viec_den: 'Thử việc đến',
  hd_ky_ngay: 'Hợp đồng ký ngày',
  hd_het_ngay: 'Hợp đồng hết ngày',
  trang_thai: 'Trạng thái',
  ghi_chu: 'Ghi chú',
  avatar_url: 'Ảnh đại diện',
}

/** Trường nào có bộ nhãn riêng thì tra thêm một lần cho ra chữ tiếng Việt. */
const BANG_TRA = {
  trinh_do: TRINH_DO,
  chuc_danh: CHUC_DANH,
  trang_thai: TRANG_THAI_NHAN_SU,
  doi_tuong: DOI_TUONG_NHAN_SU,
  loai: LOAI_NHAN_SU,
}

const HANH_DONG = {
  them: { nhan: 'Thêm hồ sơ', tone: 'brand', Icon: UserPlus },
  sua: { nhan: 'Sửa thông tin', tone: 'info', Icon: PencilLine },
  xoa: { nhan: 'Xoá hồ sơ', tone: 'danger', Icon: Trash2 },
  chuyen_nghi: { nhan: 'Chuyển đã nghỉ', tone: 'warn', Icon: LogOut },
  chuyen_khoa: { nhan: 'Chuyển khoa', tone: 'info', Icon: ArrowRightLeft },
  nhap_excel: { nhan: 'Nhập từ Excel', tone: 'brand', Icon: FileSpreadsheet },
}

export default function NhatKyNhanSu({ nhanSu, onClose }) {
  const { user } = useAuth()
  const { data: donVi = [] } = useDonVi(false)
  const tenDonVi = Object.fromEntries(donVi.map((d) => [String(d.id), d.ma ? `${d.ma} - ${d.ten}` : d.ten]))

  const { data: rows = [], isPending, error } = useQuery({
    queryKey: ['nhat_ky_nhan_su', user.id, nhanSu?.id],
    enabled: Boolean(nhanSu?.id),
    queryFn: () => rpc('ds_nhat_ky_nhan_su', { p_actor_id: user.id, p_nhan_su_id: nhanSu.id }),
  })

  /** Giá trị thô -> chữ đọc được. Ô trống hiện "(trống)" cho khỏi tưởng mất dòng. */
  const doc = (truong, v) => {
    if (v === null || v === undefined || v === '') return <span className="muted">(trống)</span>
    if (truong === 'don_vi_id') return tenDonVi[String(v)] || `Đơn vị #${v}`
    if (truong === 'avatar_url') return 'ảnh mới'
    return BANG_TRA[truong]?.[v] ?? String(v)
  }

  return (
    <Modal
      open
      wide
      title={`Nhật ký hồ sơ: ${nhanSu?.ho_ten || ''}`}
      onClose={onClose}
      footer={
        <button className="btn primary" onClick={onClose}>
          Đóng
        </button>
      }
    >
      <p className="small muted" style={{ marginTop: 0 }}>
        <History size={13} style={{ verticalAlign: -2 }} /> Ghi lại mọi lần thêm, sửa, xoá hồ sơ
        này — kể cả sửa hàng loạt và nhập từ Excel. Mới nhất lên đầu.
      </p>

      <ErrorBox error={error} />
      {isPending ? (
        <Loading />
      ) : !rows.length ? (
        <Empty text="Chưa có thay đổi nào được ghi lại cho hồ sơ này" />
      ) : (
        <div className="table-wrap" style={{ maxHeight: 420, overflowY: 'auto' }}>
          <table className="tbl">
            <thead>
              <tr>
                <th style={{ width: 150 }}>Thời điểm</th>
                <th style={{ width: 150 }}>Thao tác</th>
                <th style={{ width: 170 }}>Người thực hiện</th>
                <th>Nội dung thay đổi</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const hd = HANH_DONG[r.hanh_dong] || { nhan: r.hanh_dong, tone: 'muted', Icon: History }
                const Icon = hd.Icon
                return (
                  <tr key={r.id}>
                    <td className="small nowrap">{ngayGio(r.thoi_diem)}</td>
                    <td>
                      <Badge tone={hd.tone}>
                        <Icon size={12} style={{ verticalAlign: -2, marginRight: 4 }} />
                        {hd.nhan}
                      </Badge>
                    </td>
                    <td className="small">{r.nguoi_thao_tac || <span className="muted">—</span>}</td>
                    <td>
                      {r.thay_doi.length === 0 ? (
                        <span className="muted small">—</span>
                      ) : (
                        <ul style={{ margin: 0, paddingLeft: 16 }}>
                          {r.thay_doi.map((t, i) => (
                            <li key={i} className="small">
                              <b>{NHAN_TRUONG[t.truong] || t.truong}</b>: {doc(t.truong, t.cu)}{' '}
                              <span className="muted">→</span> {doc(t.truong, t.moi)}
                            </li>
                          ))}
                        </ul>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </Modal>
  )
}
