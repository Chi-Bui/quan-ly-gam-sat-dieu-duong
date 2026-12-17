// src/modules/nhan-su/ChiTietNhanSu.jsx — hồ sơ nhân sự dạng chỉ đọc.
// Mở khi bấm vào tên trong danh sách. Có nút gọi điện / nhắn tin gọi thẳng ứng
// dụng điện thoại của máy (tel: và sms:), tiện nhất khi dùng trên di động.
import { Phone, MessageSquare, Pencil, IdCard, X } from 'lucide-react'
import Modal from '../../components/Modal'
import { Badge } from '../../components/ui'
import { ngay, thangNam } from '../../lib/format'
import {
  TRINH_DO, nhanChucDanh, TRANG_THAI_NHAN_SU, DOI_TUONG_NHAN_SU, LOAI_NHAN_SU,
} from '../../lib/constants'
import Avatar from './Avatar'

/** Một dòng "nhãn — giá trị"; bỏ qua khi không có dữ liệu. */
function Dong({ nhan, children, an }) {
  if (an) return null
  return (
    <div className="ht-dong">
      <span className="ht-nhan">{nhan}</span>
      <span className="ht-gt">{children}</span>
    </div>
  )
}

export default function ChiTietNhanSu({ nhanSu, nguongCCHN = 90, onSua, onClose }) {
  if (!nhanSu) return null
  const n = nhanSu
  const sdt = (n.so_dien_thoai || '').replace(/[^\d+]/g, '')

  const conLaiCCHN = n.han_cchn
    ? Math.round((new Date(n.han_cchn) - new Date()) / 86400000)
    : null
  const toneCCHN = conLaiCCHN === null ? 'muted' : conLaiCCHN < 0 ? 'danger' : conLaiCCHN <= nguongCCHN ? 'warn' : 'ok'

  return (
    <Modal
      open
      wide
      title="Hồ sơ nhân sự"
      onClose={onClose}
      footer={
        <>
          {/* Trên mobile: chân trang chỉ giữ "Sửa hồ sơ" và "Đóng"; nhắn tin/gọi
              điện đã có nút "Gọi điện" ở đầu hồ sơ nên ẩn bớt cho gọn. */}
          {sdt ? (
            <a className="btn only-desktop" href={`sms:${sdt}`}>
              <MessageSquare size={16} /> Nhắn tin
            </a>
          ) : null}
          {sdt ? (
            <a className="btn primary only-desktop" href={`tel:${sdt}`}>
              <Phone size={16} /> Gọi {n.so_dien_thoai}
            </a>
          ) : (
            <span className="small muted only-desktop">Hồ sơ chưa có số điện thoại</span>
          )}
          {onSua && (
            <button className="btn" onClick={() => onSua(n)}>
              <Pencil size={16} /> Sửa hồ sơ
            </button>
          )}
          <button className="btn" onClick={onClose}>
            <X size={16} /> Đóng
          </button>
        </>
      }
    >
      <div className="ht-dau">
        <Avatar url={n.avatar_url} ten={n.ho_ten} co={64} />
        <div>
          <h3 style={{ fontSize: 17 }}>{n.ho_ten}</h3>
          <p className="small muted" style={{ margin: '3px 0 6px' }}>
            {nhanChucDanh(n.chuc_danh) || 'Chưa ghi chức danh'} · {n.ten_don_vi}
          </p>
          <Badge tone={n.trang_thai === 'dang_lam' ? 'ok' : 'muted'}>
            {TRANG_THAI_NHAN_SU[n.trang_thai] || n.trang_thai}
          </Badge>
        </div>
        <span className="spacer" style={{ flex: 1 }} />
        {sdt && (
          <a className="btn primary" href={`tel:${sdt}`} title={`Gọi ${n.so_dien_thoai}`}>
            <Phone size={16} /> Gọi điện
          </a>
        )}
      </div>

      <div className="ht-luoi">
        <section>
          <h4 className="ht-muc">Thông tin cá nhân</h4>
          <Dong nhan="Giới tính">{n.gioi_tinh || '—'}</Dong>
          <Dong nhan="Ngày sinh">{ngay(n.ngay_sinh)}</Dong>
          <Dong nhan="Số điện thoại">
            {sdt ? <a href={`tel:${sdt}`}>{n.so_dien_thoai}</a> : '—'}
          </Dong>
          <Dong nhan="Đơn vị">
            {n.ten_don_vi}
            {n.ma_don_vi ? ` (${n.ma_don_vi})` : ''}
          </Dong>
          <Dong nhan="Trình độ">{TRINH_DO[n.trinh_do] || n.trinh_do || '—'}</Dong>
          <Dong nhan="Chức danh">{nhanChucDanh(n.chuc_danh) || '—'}</Dong>
        </section>

        <section>
          <h4 className="ht-muc">
            <IdCard size={15} style={{ verticalAlign: -3 }} /> Chứng chỉ hành nghề
          </h4>
          <Dong nhan="Số CCHN">{n.so_cchn || 'Chưa có'}</Dong>
          <Dong nhan="Ngày cấp">{ngay(n.ngay_cap_cchn)}</Dong>
          <Dong nhan="Phạm vi hành nghề">{n.pham_vi_hanh_nghe || '—'}</Dong>
          <Dong nhan="Hạn CCHN">
            {n.han_cchn ? (
              <>
                {ngay(n.han_cchn)}{' '}
                <Badge tone={toneCCHN}>
                  {conLaiCCHN < 0 ? `Quá ${-conLaiCCHN} ngày` : `Còn ${conLaiCCHN} ngày`}
                </Badge>
              </>
            ) : n.so_cchn ? (
              <Badge tone="ok">Vô thời hạn</Badge>
            ) : (
              '—'
            )}
          </Dong>
        </section>

        <section>
          <h4 className="ht-muc">Công tác</h4>
          <Dong nhan="Bắt đầu công tác">{thangNam(n.bat_dau_cong_tac) || '—'}</Dong>
          <Dong nhan="Đối tượng">{DOI_TUONG_NHAN_SU[n.doi_tuong] || n.doi_tuong || '—'}</Dong>
          <Dong nhan="Loại">{LOAI_NHAN_SU[n.loai] || n.loai || '—'}</Dong>
          <Dong nhan="Học việc" an={n.loai !== 'hoc_viec'}>
            {ngay(n.hoc_viec_tu)} — {ngay(n.hoc_viec_den)}
          </Dong>
          <Dong nhan="Thử việc" an={n.loai !== 'thu_viec'}>
            {ngay(n.thu_viec_tu)} — {ngay(n.thu_viec_den)}
          </Dong>
          <Dong nhan="Hợp đồng" an={!(n.loai === 'chinh_thuc' && n.doi_tuong === 'ldhd')}>
            Ký {ngay(n.hd_ky_ngay)} — hết {ngay(n.hd_het_ngay)}
          </Dong>
        </section>

        <section>
          <h4 className="ht-muc">Ghi chú</h4>
          <p className="small" style={{ margin: 0 }}>
            {n.ghi_chu || <span className="muted">Không có ghi chú</span>}
          </p>
        </section>
      </div>
    </Modal>
  )
}
