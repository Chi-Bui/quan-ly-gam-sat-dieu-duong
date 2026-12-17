// src/modules/bao-cao/SangKien.jsx
// 5f — Báo cáo sáng kiến, cải tiến của đơn vị. Cùng khuôn với NghienCuuKhoaHoc:
// lọc theo KHOẢNG kỳ của NGÀY BÁO CÁO; mobile mỗi dòng là một thẻ gọn, chạm vào
// mở hộp chi tiết kèm nút Sửa/Xoá. ĐD trưởng chỉ thấy và ghi được khoa mình.
import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus, PencilLine, Trash2, Download, Check, X, Lightbulb, Award, Star, Trophy } from 'lucide-react'
import { rpc } from '../../lib/api'
import { useAuth } from '../../auth/AuthContext'
import { useDonVi } from '../../lib/hooks'
import { Card, Field, Badge, Loading, ErrorBox, ChonKhoangKy, Stat } from '../../components/ui'
import DataTable from '../../components/DataTable'
import Modal, { XacNhan } from '../../components/Modal'
import ChonTimKiem from '../../components/ChonTimKiem'
import ChonNhanSu from '../../components/ChonNhanSu'
import NhapNgay from '../../components/NhapNgay'
import { useToast } from '../../components/ToastContext'
import { ngay, isoNgay, so, kyHienTai } from '../../lib/format'
import { CAP_DE_TAI, DAT_GIAI_HOI_THAO, tenDonVi } from '../../lib/constants'

const XEP_LOAI = ['A', 'B', 'C', 'D']
const MAU_XEP_LOAI = { A: 'ok', B: 'info', C: 'warn', D: 'muted' }

const RONG = {
  id: null,
  ngay_bao_cao: isoNgay(),
  don_vi_id: '',
  ten_sang_kien: '',
  tac_gia_chinh: '',
  nhom_tac_gia: '',
  cap_cong_nhan: '',
  ngay_cong_nhan: '',
  xep_loai: '',
  dang_ky: true,
  hoi_thao: false,
  dat_giai: '',
}

/** Mặc định: từ đầu năm nay đến tháng hiện tại. */
const khoangMacDinh = () => {
  const k = kyHienTai()
  return { tuThang: 1, tuNam: k.nam, denThang: k.thang, denNam: k.nam }
}

const tenCap = (v) => CAP_DE_TAI[v] || v || '—'
const tenGiai = (v) => DAT_GIAI_HOI_THAO[v] || v || '—'
/** "Đăng ký SK" / "Hội thao" / cả hai. */
const hinhThuc = (r) =>
  [r.dang_ky && 'Đăng ký sáng kiến', r.hoi_thao && 'Tham gia hội thao'].filter(Boolean).join(', ')
const XepLoai = ({ v }) =>
  v ? <Badge tone={MAU_XEP_LOAI[v] || 'muted'}>Loại {v}</Badge> : '—'

export default function SangKien() {
  const { user, laDDTruong, laAdmin, chiXem, donViKhoa } = useAuth()
  const qc = useQueryClient()
  const toast = useToast()

  const [ky, setKy] = useState(khoangMacDinh)
  const [form, setForm] = useState(null)
  const [xoa, setXoa] = useState(null)
  const [xem, setXem] = useState(null)

  const { data: donVi = [] } = useDonVi()

  const { data: rows = [], isPending: isLoading, error } = useQuery({
    queryKey: ['bao_cao_sang_kien', user.id, ky.tuThang, ky.tuNam, ky.denThang, ky.denNam],
    queryFn: () =>
      rpc('ds_bao_cao_sang_kien', {
        p_actor_id: user.id,
        p_tu_thang: ky.tuThang,
        p_tu_nam: ky.tuNam,
        p_den_thang: ky.denThang,
        p_den_nam: ky.denNam,
      }),
  })

  const luuMut = useMutation({
    mutationFn: (f) =>
      rpc('luu_bao_cao_sang_kien', {
        p_actor_id: user.id,
        p_id: f.id || null,
        p_data: {
          ngay_bao_cao: f.ngay_bao_cao,
          don_vi_id: f.don_vi_id ? String(f.don_vi_id) : '',
          ten_sang_kien: f.ten_sang_kien,
          tac_gia_chinh: f.tac_gia_chinh || '',
          nhom_tac_gia: f.nhom_tac_gia || '',
          cap_cong_nhan: f.cap_cong_nhan || '',
          ngay_cong_nhan: f.ngay_cong_nhan || '',
          xep_loai: f.xep_loai || '',
          dang_ky: f.dang_ky,
          hoi_thao: f.hoi_thao,
          dat_giai: f.dat_giai || '',
        },
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['bao_cao_sang_kien'] })
      qc.invalidateQueries({ queryKey: ['dem_bao_cao'] })
      toast.ok('Đã lưu báo cáo sáng kiến, cải tiến')
      setForm(null)
    },
    onError: (e) => toast.loi(e),
  })

  const xoaMut = useMutation({
    mutationFn: (id) => rpc('xoa_bao_cao_sang_kien', { p_actor_id: user.id, p_id: id }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['bao_cao_sang_kien'] })
      qc.invalidateQueries({ queryKey: ['dem_bao_cao'] })
      toast.ok('Đã xoá báo cáo')
      setXoa(null)
    },
    onError: (e) => toast.loi(e),
  })

  const tong = {
    sang_kien: rows.length,
    cong_nhan: rows.filter((r) => r.cap_cong_nhan || r.ngay_cong_nhan).length,
    loai_a: rows.filter((r) => r.xep_loai === 'A').length,
    dat_giai: rows.filter((r) => r.hoi_thao && r.dat_giai && r.dat_giai !== 'khong_dat').length,
  }

  const nhanKy = `${ky.tuThang}/${ky.tuNam} – ${ky.denThang}/${ky.denNam}`
  const coQuyen = (r) => !chiXem && (laAdmin || r.nguoi_bao_cao_id === user.id)

  const moSua = (r) =>
    setForm({
      ...RONG,
      ...r,
      ngay_bao_cao: isoNgay(r.ngay_bao_cao),
      ngay_cong_nhan: r.ngay_cong_nhan ? isoNgay(r.ngay_cong_nhan) : '',
      tac_gia_chinh: r.tac_gia_chinh || '',
      nhom_tac_gia: r.nhom_tac_gia || '',
      cap_cong_nhan: r.cap_cong_nhan || '',
      xep_loai: r.xep_loai || '',
      dang_ky: Boolean(r.dang_ky),
      hoi_thao: Boolean(r.hoi_thao),
      dat_giai: r.dat_giai || '',
    })

  const xuatExcel = async () => {
    const XLSX = await import('xlsx')
    const ws = XLSX.utils.json_to_sheet(
      rows.map((r) => ({
        'Ngày báo cáo': ngay(r.ngay_bao_cao),
        'Đơn vị báo cáo': r.ten_don_vi || '',
        'Người báo cáo': r.nguoi_bao_cao || '',
        'Tên sáng kiến': r.ten_sang_kien || '',
        'Tác giả chính': r.tac_gia_chinh || '',
        'Nhóm tác giả tham gia': r.nhom_tac_gia || '',
        'Hình thức': hinhThuc(r),
        'Cấp công nhận': CAP_DE_TAI[r.cap_cong_nhan] || r.cap_cong_nhan || '',
        'Ngày công nhận': r.ngay_cong_nhan ? ngay(r.ngay_cong_nhan) : '',
        'Xếp loại': r.xep_loai || '',
        'Đạt giải hội thao': r.hoi_thao ? DAT_GIAI_HOI_THAO[r.dat_giai] || '' : '',
      })),
    )
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Sang kien cai tien')
    XLSX.writeFile(wb, `sang-kien-cai-tien-${ky.tuThang}-${ky.tuNam}-den-${ky.denThang}-${ky.denNam}.xlsx`)
  }

  // Thẻ mobile giữ: ngày báo cáo · đơn vị · xếp loại; các cột khác anMobile.
  const cols = [
    { key: 'ngay_bao_cao', nhan: 'Ngày báo cáo', width: '8%', render: (r) => ngay(r.ngay_bao_cao) },
    {
      key: 'ten_don_vi',
      nhan: 'Đơn vị báo cáo',
      width: '12%',
      timKiemThem: ['ma_don_vi'],
      render: (r) => (
        <>
          <b>{r.ten_don_vi}</b>
          <div className="small muted">{r.ma_don_vi}</div>
        </>
      ),
    },
    {
      key: 'nguoi_bao_cao',
      nhan: 'Người báo cáo',
      width: '10%',
      anMobile: true,
      render: (r) => r.nguoi_bao_cao || '—',
    },
    {
      key: 'ten_sang_kien',
      nhan: 'Tên sáng kiến',
      width: '20%',
      anMobile: true,
      render: (r) => <b>{r.ten_sang_kien}</b>,
    },
    {
      key: 'tac_gia_chinh',
      nhan: 'Tác giả chính',
      width: '10%',
      anMobile: true,
      render: (r) => r.tac_gia_chinh || '—',
    },
    {
      key: 'nhom_tac_gia',
      nhan: 'Nhóm tác giả tham gia',
      width: '12%',
      anMobile: true,
      render: (r) => <span className="small">{r.nhom_tac_gia || '—'}</span>,
    },
    {
      key: '_hinh_thuc',
      nhan: 'Hình thức',
      width: '9%',
      anMobile: true,
      sortable: false,
      render: (r) => <span className="small">{hinhThuc(r) || '—'}</span>,
    },
    {
      key: 'cap_cong_nhan',
      nhan: 'Cấp công nhận',
      width: '8%',
      anMobile: true,
      render: (r) => tenCap(r.cap_cong_nhan),
    },
    {
      key: 'ngay_cong_nhan',
      nhan: 'Ngày công nhận',
      width: '8%',
      anMobile: true,
      render: (r) => (r.ngay_cong_nhan ? ngay(r.ngay_cong_nhan) : '—'),
    },
    { key: 'xep_loai', nhan: 'Xếp loại', width: '6%', render: (r) => <XepLoai v={r.xep_loai} /> },
    {
      key: 'dat_giai',
      nhan: 'Đạt giải',
      width: '7%',
      anMobile: true,
      render: (r) => (r.hoi_thao ? tenGiai(r.dat_giai) : '—'),
    },
    ...(chiXem
      ? []
      : [
          {
            key: '_actions',
            nhan: '',
            sortable: false,
            timKiem: false,
            anMobile: true, // trên mobile thao tác nằm trong hộp xem chi tiết
            render: (r) =>
              coQuyen(r) ? (
                <div className="btn-row" style={{ justifyContent: 'flex-end' }}>
                  <button className="btn sm" onClick={() => moSua(r)}>
                    <PencilLine size={15} /> Sửa
                  </button>
                  <button className="btn sm danger" onClick={() => setXoa(r)}>
                    <Trash2 size={15} /> Xoá
                  </button>
                </div>
              ) : null,
          },
        ]),
  ]

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Báo cáo sáng kiến, cải tiến</h1>
          <p>
            {laDDTruong ? `Khoa: ${user.ten_don_vi}` : 'Toàn viện'} · Kỳ {nhanKy} · {tong.sang_kien}{' '}
            sáng kiến
          </p>
        </div>
        <span className="spacer" />
        <div className="btn-row">
          <button className="btn" onClick={xuatExcel} disabled={!rows.length}>
            <Download size={16} /> Xuất Excel
          </button>
          {!chiXem && (
            <button
              className="btn primary"
              onClick={() => setForm({ ...RONG, don_vi_id: donViKhoa || '' })}
            >
              <Plus size={16} /> Thêm sáng kiến
            </button>
          )}
        </div>
      </div>

      <div className="toolbar">
        <ChonKhoangKy value={ky} onChange={setKy} />
      </div>

      <div className="grid c4 luon-ngang mb">
        <Stat icon={Lightbulb} label="Sáng kiến trong kỳ" value={so(tong.sang_kien)} tone="brand" />
        <Stat icon={Award} label="Đã công nhận" value={so(tong.cong_nhan)} tone="info" />
        <Stat icon={Star} label="Xếp loại A" value={so(tong.loai_a)} tone="ok" />
        <Stat icon={Trophy} label="Đạt giải hội thao" value={so(tong.dat_giai)} tone="warn" />
      </div>

      <ErrorBox error={error} />
      <Card tight>
        {isLoading ? (
          <Loading />
        ) : (
          <DataTable
            cols={cols}
            rows={rows}
            onChonDong={setXem}
            emptyText="Chưa có sáng kiến nào trong khoảng thời gian này"
          />
        )}
      </Card>

      {xem && (
        <ChiTietSangKien
          sk={xem}
          onSua={coQuyen(xem) ? () => { setXem(null); moSua(xem) } : null}
          onXoa={coQuyen(xem) ? () => { setXem(null); setXoa(xem) } : null}
          onClose={() => setXem(null)}
        />
      )}

      {form && (
        <FormSangKien
          form={form}
          donVi={donVi}
          khoaCuaToi={laDDTruong ? donViKhoa : null}
          nguoiBaoCao={user.ho_ten}
          dangLuu={luuMut.isPending}
          onLuu={(f) => luuMut.mutate(f)}
          onClose={() => setForm(null)}
        />
      )}

      <XacNhan
        open={Boolean(xoa)}
        danger
        title="Xoá báo cáo sáng kiến"
        okText="Xoá"
        message={
          <>
            Xoá sáng kiến <b>{xoa?.ten_sang_kien}</b> của {xoa?.ten_don_vi}? Thao tác này không hoàn
            tác được.
          </>
        }
        onOk={() => xoaMut.mutate(xoa.id)}
        onCancel={() => setXoa(null)}
      />
    </>
  )
}

/* ─────────────── Xem chi tiết một sáng kiến ─────────────── */

function Dong({ nhan, children }) {
  return (
    <>
      <span className="bcn-nhan">{nhan}</span>
      <span className="bcn-gt">{children}</span>
    </>
  )
}

function ChiTietSangKien({ sk, onSua, onXoa, onClose }) {
  return (
    <Modal
      open
      title="Chi tiết sáng kiến"
      onClose={onClose}
      footer={
        <>
          {onXoa && (
            <button className="btn danger" onClick={onXoa}>
              <Trash2 size={16} /> Xoá
            </button>
          )}
          {onSua && (
            <button className="btn" onClick={onSua}>
              <PencilLine size={16} /> Sửa
            </button>
          )}
          <button className="btn primary" onClick={onClose}>
            <X size={16} /> Đóng
          </button>
        </>
      }
    >
      <div className="bcn-ct">
        <span className="bcn-muc">Thông tin báo cáo</span>
        <Dong nhan="Ngày báo cáo">{ngay(sk.ngay_bao_cao)}</Dong>
        <Dong nhan="Đơn vị báo cáo">
          {sk.ten_don_vi} {sk.ma_don_vi ? `(${sk.ma_don_vi})` : ''}
        </Dong>
        <Dong nhan="Người báo cáo">{sk.nguoi_bao_cao || '—'}</Dong>

        <span className="bcn-muc">Sáng kiến</span>
        <Dong nhan="Tên sáng kiến">{sk.ten_sang_kien}</Dong>
        <Dong nhan="Tác giả chính">{sk.tac_gia_chinh || '—'}</Dong>
        <Dong nhan="Nhóm tác giả tham gia">{sk.nhom_tac_gia || '—'}</Dong>
        <Dong nhan="Hình thức">{hinhThuc(sk) || '—'}</Dong>
        {Boolean(sk.dang_ky) && (
          <>
            <Dong nhan="Cấp công nhận">{tenCap(sk.cap_cong_nhan)}</Dong>
            <Dong nhan="Ngày công nhận">{sk.ngay_cong_nhan ? ngay(sk.ngay_cong_nhan) : '—'}</Dong>
            <Dong nhan="Xếp loại">
              <XepLoai v={sk.xep_loai} />
            </Dong>
          </>
        )}
        {Boolean(sk.hoi_thao) && <Dong nhan="Đạt giải">{tenGiai(sk.dat_giai)}</Dong>}
      </div>
    </Modal>
  )
}

/* ─────────────── Biểu mẫu nhập ─────────────── */

function FormSangKien({ form, donVi, khoaCuaToi, nguoiBaoCao, dangLuu, onLuu, onClose }) {
  const [f, setF] = useState(form)
  const dat = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const chuaChonHinhThuc = !f.dang_ky && !f.hoi_thao
  const thieu = !f.ten_sang_kien.trim() || !f.don_vi_id || chuaChonHinhThuc

  return (
    <Modal
      open
      wide
      title={f.id ? 'Sửa báo cáo sáng kiến' : 'Thêm sáng kiến, cải tiến'}
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose}>
            Huỷ
          </button>
          <button className="btn primary" disabled={thieu || dangLuu} onClick={() => onLuu(f)}>
            <Check size={16} /> {dangLuu ? 'Đang lưu…' : 'Lưu báo cáo'}
          </button>
        </>
      }
    >
      <div className="form-grid">
        <Field label="Ngày báo cáo" required>
          <NhapNgay value={f.ngay_bao_cao} onChange={(v) => setF({ ...f, ngay_bao_cao: v })} />
        </Field>

        <Field label="Người báo cáo" hint="Tự lấy theo tài khoản đăng nhập">
          <input className="input" value={nguoiBaoCao} disabled />
        </Field>

        <Field
          label="Đơn vị báo cáo"
          required
          hint={khoaCuaToi ? 'Khoá theo đơn vị của bạn' : undefined}
          full
        >
          <ChonTimKiem
            value={f.don_vi_id}
            onChange={(v) => setF({ ...f, don_vi_id: v })}
            disabled={Boolean(khoaCuaToi)}
            placeholder="— Chọn đơn vị —"
            options={[
              { value: '', label: '— Chọn đơn vị —' },
              ...donVi.map((d) => ({ value: d.id, label: tenDonVi(d) })),
            ]}
          />
        </Field>

        <Field label="Tên sáng kiến" required full>
          <textarea className="textarea" value={f.ten_sang_kien} onChange={dat('ten_sang_kien')} />
        </Field>

        <Field label="Tác giả chính">
          <ChonNhanSu
            donViId={f.don_vi_id}
            value={f.tac_gia_chinh}
            onChange={(v) => setF({ ...f, tac_gia_chinh: v })}
          />
        </Field>

        <Field label="Nhóm tác giả tham gia" hint="Chọn nhiều người">
          <ChonNhanSu
            nhieu
            donViId={f.don_vi_id}
            value={f.nhom_tac_gia}
            onChange={(v) => setF({ ...f, nhom_tac_gia: v })}
          />
        </Field>

        <Field
          label="Hình thức"
          required
          full
          hint={chuaChonHinhThuc ? 'Chọn ít nhất một hình thức' : 'Chọn được cả hai'}
        >
          <div className="btn-row">
            {[
              ['dang_ky', 'Đăng ký sáng kiến, cải tiến'],
              ['hoi_thao', 'Tham gia hội thao'],
            ].map(([k, nhan]) => (
              <label key={k} className="sk-hinh-thuc">
                <input type="checkbox" checked={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.checked })} />
                {nhan}
              </label>
            ))}
          </div>
        </Field>

        {f.dang_ky && (
        <>
        <Field label="Cấp công nhận">
          <ChonTimKiem
            value={f.cap_cong_nhan}
            onChange={(v) => setF({ ...f, cap_cong_nhan: v })}
            placeholder="— Chọn cấp —"
            options={[
              { value: '', label: '— Chưa công nhận —' },
              ...Object.entries(CAP_DE_TAI).map(([value, label]) => ({ value, label })),
            ]}
          />
        </Field>

        <Field label="Ngày công nhận">
          <NhapNgay value={f.ngay_cong_nhan} onChange={(v) => setF({ ...f, ngay_cong_nhan: v })} />
        </Field>

        <Field label="Xếp loại">
          <div className="btn-row" style={{ flexWrap: 'nowrap' }}>
            {XEP_LOAI.map((x) => (
              <button
                key={x}
                type="button"
                className={`btn sm${f.xep_loai === x ? ' primary' : ''}`}
                style={{ flex: 1 }}
                onClick={() => setF({ ...f, xep_loai: f.xep_loai === x ? '' : x })}
                aria-pressed={f.xep_loai === x}
              >
                {x}
              </button>
            ))}
          </div>
        </Field>
        </>
        )}

        {f.hoi_thao && (
          <Field label="Đạt giải">
            <ChonTimKiem
              value={f.dat_giai}
              onChange={(v) => setF({ ...f, dat_giai: v })}
              placeholder="— Chọn giải —"
              options={[
                { value: '', label: '— Chưa có kết quả —' },
                ...Object.entries(DAT_GIAI_HOI_THAO).map(([value, label]) => ({ value, label })),
              ]}
            />
          </Field>
        )}
      </div>
    </Modal>
  )
}
