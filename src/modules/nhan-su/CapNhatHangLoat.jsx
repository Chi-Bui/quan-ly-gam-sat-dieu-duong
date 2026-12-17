// src/modules/nhan-su/CapNhatHangLoat.jsx
// Sửa cùng lúc vài trường cho nhiều hồ sơ đã chọn. Mỗi trường có ô "Cập nhật"
// riêng: không tích thì trường đó giữ nguyên ở mọi hồ sơ; tích mà để trống thì
// xoá trắng trường đó — tách bạch hai ý định này để không sửa nhầm hàng loạt.
import { useState } from 'react'
import { Users, AlertTriangle, Save, X } from 'lucide-react'
import Modal from '../../components/Modal'
import { Field } from '../../components/ui'
import { DOI_TUONG_NHAN_SU, LOAI_NHAN_SU } from '../../lib/constants'

const TRUONG = [
  { key: 'doi_tuong', nhan: 'Đối tượng', kieu: 'chon', chon: DOI_TUONG_NHAN_SU },
  { key: 'loai', nhan: 'Loại', kieu: 'chon', chon: LOAI_NHAN_SU },
  { key: 'pham_vi_hanh_nghe', nhan: 'Phạm vi hành nghề', kieu: 'chu' },
  { key: 'ngay_cap_cchn', nhan: 'Ngày cấp CCHN', kieu: 'ngay' },
  { key: 'han_cchn', nhan: 'Hạn CCHN', kieu: 'ngay' },
]

export default function CapNhatHangLoat({ soHoSo, onClose, onLuu, dangLuu }) {
  const [bat, setBat] = useState({}) // { [key]: true } — trường được chọn để cập nhật
  const [gt, setGt] = useState({})

  const daChon = TRUONG.filter((t) => bat[t.key])
  const duLieu = Object.fromEntries(daChon.map((t) => [t.key, gt[t.key] ?? '']))

  return (
    <Modal
      open
      title={`Cập nhật hàng loạt · ${soHoSo} hồ sơ`}
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose}>
            <X size={16} /> Huỷ
          </button>
          <button
            className="btn primary"
            disabled={dangLuu || !daChon.length}
            onClick={() => onLuu(duLieu)}
          >
            <Save size={16} /> {dangLuu ? 'Đang cập nhật…' : `Cập nhật ${daChon.length} trường`}
          </button>
        </>
      }
    >
      <div className="alert info mb">
        <Users size={17} />
        <span>
          Thay đổi sẽ áp cho <b>{soHoSo} hồ sơ</b> đang chọn. Chỉ những trường được tích mới bị ghi
          đè, các trường còn lại giữ nguyên.
        </span>
      </div>

      <div className="hl-luoi">
        {TRUONG.map((t) => (
          <div key={t.key} className={`hl-dong${bat[t.key] ? ' bat' : ''}`}>
            <label className="hl-chon">
              <input
                type="checkbox"
                checked={Boolean(bat[t.key])}
                onChange={(e) => setBat({ ...bat, [t.key]: e.target.checked })}
              />
              {t.nhan}
            </label>
            <div className="hl-o">
              {t.kieu === 'chon' ? (
                <select
                  className="select"
                  disabled={!bat[t.key]}
                  value={gt[t.key] ?? ''}
                  onChange={(e) => setGt({ ...gt, [t.key]: e.target.value })}
                >
                  <option value="">— Xoá trắng —</option>
                  {Object.entries(t.chon).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  className="input"
                  type={t.kieu === 'ngay' ? 'date' : 'text'}
                  disabled={!bat[t.key]}
                  value={gt[t.key] ?? ''}
                  onChange={(e) => setGt({ ...gt, [t.key]: e.target.value })}
                  placeholder={bat[t.key] ? 'Để trống = xoá trắng' : ''}
                />
              )}
            </div>
          </div>
        ))}
      </div>

      {daChon.some((t) => !(gt[t.key] ?? '')) && (
        <div className="alert warn mt">
          <AlertTriangle size={17} />
          <span>
            Có trường được tích nhưng bỏ trống — những trường đó sẽ bị <b>xoá trắng</b> ở cả{' '}
            {soHoSo} hồ sơ.
          </span>
        </div>
      )}
    </Modal>
  )
}
