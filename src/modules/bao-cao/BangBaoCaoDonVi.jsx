// src/modules/bao-cao/BangBaoCaoDonVi.jsx
// Khung dùng chung cho các báo cáo "mỗi dòng một mục" của đơn vị (Báo cáo khoa
// học, Bài báo…): cùng khuôn với NghienCuuKhoaHoc / SangKien — lọc theo khoảng
// kỳ của ngày báo cáo, thẻ thống kê, bảng, xem chi tiết (mobile), biểu mẫu,
// xuất Excel. Ba cột Ngày báo cáo / Đơn vị báo cáo / Người báo cáo có sẵn;
// trang cụ thể chỉ khai các trường nội dung.
//
// cauHinh = {
//   rpc:      hậu tố tên RPC, vd 'bao_cao_khoa_hoc' → ds_/luu_/xoa_bao_cao_khoa_hoc
//   tieuDe:   tiêu đề trang;  donVi: tên một mục ('báo cáo', 'bài báo')
//   tepExcel: tiền tố tên file Excel
//   truong:   [{ key, nhan, kieu: 'text'|'textarea'|'ngay'|'chon'|'link'|'nhan_su'|'nhan_su_nhieu',
//               batBuoc, full, chinh, options: {value: label}, goiY, width }]
//             trường có `chinh` là tên mục (in đậm, dùng trong hộp xác nhận xoá)
//   the:      [{ icon, label, tone, dem: (rows) => số }] — thẻ thống kê
// }
// ĐD trưởng chỉ thấy và chỉ ghi được khoa mình (server chốt lại trong RPC).
import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus, PencilLine, Trash2, Download, Check, X, ExternalLink } from 'lucide-react'
import { rpc } from '../../lib/api'
import { useAuth } from '../../auth/AuthContext'
import { useDonVi } from '../../lib/hooks'
import { Card, Field, Loading, ErrorBox, ChonKhoangKy, Stat } from '../../components/ui'
import DataTable from '../../components/DataTable'
import Modal, { XacNhan } from '../../components/Modal'
import ChonTimKiem from '../../components/ChonTimKiem'
import ChonNhanSu from '../../components/ChonNhanSu'
import NhapNgay from '../../components/NhapNgay'
import { useToast } from '../../components/ToastContext'
import { ngay, isoNgay, so, kyHienTai } from '../../lib/format'
import { tenDonVi } from '../../lib/constants'

/** Mặc định: từ đầu năm nay đến tháng hiện tại. */
const khoangMacDinh = () => {
  const k = kyHienTai()
  return { tuThang: 1, tuNam: k.nam, denThang: k.thang, denNam: k.nam }
}

/** Giá trị hiển thị (chữ) của một trường — dùng cho Excel. */
const chu = (t, v) => {
  if (!v) return ''
  if (t.kieu === 'ngay') return ngay(v)
  if (t.kieu === 'chon') return t.options[v] || v
  return v
}

/** Giá trị hiển thị trên bảng / hộp chi tiết. */
function GiaTri({ t, v }) {
  if (!v) return '—'
  if (t.kieu === 'link') {
    return (
      <a href={v} target="_blank" rel="noreferrer" className="nowrap" onClick={(e) => e.stopPropagation()}>
        <ExternalLink size={13} /> Mở link
      </a>
    )
  }
  if (t.chinh) return <b>{v}</b>
  return chu(t, v)
}

export default function BangBaoCaoDonVi({ cauHinh }) {
  const { rpc: ten, tieuDe, donVi: tenMuc, tepExcel, truong, the = [] } = cauHinh
  const { user, laDDTruong, laAdmin, chiXem, donViKhoa } = useAuth()
  const qc = useQueryClient()
  const toast = useToast()

  const rong = {
    id: null,
    ngay_bao_cao: isoNgay(),
    don_vi_id: '',
    ...Object.fromEntries(truong.map((t) => [t.key, ''])),
  }
  const chinh = truong.find((t) => t.chinh) || truong[0]

  const [ky, setKy] = useState(khoangMacDinh)
  const [form, setForm] = useState(null)
  const [xoa, setXoa] = useState(null)
  const [xem, setXem] = useState(null)

  const { data: donVi = [] } = useDonVi()

  const { data: rows = [], isPending: isLoading, error } = useQuery({
    queryKey: [ten, user.id, ky.tuThang, ky.tuNam, ky.denThang, ky.denNam],
    queryFn: () =>
      rpc(`ds_${ten}`, {
        p_actor_id: user.id,
        p_tu_thang: ky.tuThang,
        p_tu_nam: ky.tuNam,
        p_den_thang: ky.denThang,
        p_den_nam: ky.denNam,
      }),
  })

  const luuMut = useMutation({
    mutationFn: (f) =>
      rpc(`luu_${ten}`, {
        p_actor_id: user.id,
        p_id: f.id || null,
        p_data: {
          ngay_bao_cao: f.ngay_bao_cao,
          don_vi_id: f.don_vi_id ? String(f.don_vi_id) : '',
          ...Object.fromEntries(truong.map((t) => [t.key, f[t.key] || ''])),
        },
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [ten] })
      qc.invalidateQueries({ queryKey: ['dem_bao_cao'] })
      toast.ok(`Đã lưu ${tenMuc}`)
      setForm(null)
    },
    onError: (e) => toast.loi(e),
  })

  const xoaMut = useMutation({
    mutationFn: (id) => rpc(`xoa_${ten}`, { p_actor_id: user.id, p_id: id }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [ten] })
      qc.invalidateQueries({ queryKey: ['dem_bao_cao'] })
      toast.ok(`Đã xoá ${tenMuc}`)
      setXoa(null)
    },
    onError: (e) => toast.loi(e),
  })

  const nhanKy = `${ky.tuThang}/${ky.tuNam} – ${ky.denThang}/${ky.denNam}`
  const coQuyen = (r) => !chiXem && (laAdmin || r.nguoi_bao_cao_id === user.id)

  const moSua = (r) =>
    setForm({
      ...rong,
      ...Object.fromEntries(
        Object.entries(r).map(([k, v]) => [k, v ?? '']),
      ),
      ngay_bao_cao: isoNgay(r.ngay_bao_cao),
      ...Object.fromEntries(
        truong.filter((t) => t.kieu === 'ngay').map((t) => [t.key, r[t.key] ? isoNgay(r[t.key]) : '']),
      ),
    })

  const xuatExcel = async () => {
    const XLSX = await import('xlsx')
    const ws = XLSX.utils.json_to_sheet(
      rows.map((r) => ({
        'Ngày báo cáo': ngay(r.ngay_bao_cao),
        'Đơn vị báo cáo': r.ten_don_vi || '',
        'Người báo cáo': r.nguoi_bao_cao || '',
        ...Object.fromEntries(truong.map((t) => [t.nhan, chu(t, r[t.key])])),
      })),
    )
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, tieuDe.slice(0, 31))
    XLSX.writeFile(wb, `${tepExcel}-${ky.tuThang}-${ky.tuNam}-den-${ky.denThang}-${ky.denNam}.xlsx`)
  }

  // Thẻ mobile chỉ giữ ngày báo cáo · đơn vị · tên mục; còn lại anMobile.
  const cols = [
    { key: 'ngay_bao_cao', nhan: 'Ngày báo cáo', width: '9%', render: (r) => ngay(r.ngay_bao_cao) },
    {
      key: 'ten_don_vi',
      nhan: 'Đơn vị báo cáo',
      width: '13%',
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
      width: '11%',
      anMobile: true,
      render: (r) => r.nguoi_bao_cao || '—',
    },
    ...truong.map((t) => ({
      key: t.key,
      nhan: t.nhan,
      width: t.width,
      anMobile: !t.chinh,
      render: (r) => <GiaTri t={t} v={r[t.key]} />,
    })),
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
          <h1>{tieuDe}</h1>
          <p>
            {laDDTruong ? `Khoa: ${user.ten_don_vi}` : 'Toàn viện'} · Kỳ {nhanKy} · {rows.length}{' '}
            {tenMuc}
          </p>
        </div>
        <span className="spacer" />
        <div className="btn-row">
          <button className="btn" onClick={xuatExcel} disabled={!rows.length}>
            <Download size={16} /> Xuất Excel
          </button>
          {!chiXem && (
            <button className="btn primary" onClick={() => setForm({ ...rong, don_vi_id: donViKhoa || '' })}>
              <Plus size={16} /> Thêm {tenMuc}
            </button>
          )}
        </div>
      </div>

      <div className="toolbar">
        <ChonKhoangKy value={ky} onChange={setKy} />
      </div>

      {the.length > 0 && (
        <div className="grid c3 luon-ngang mb">
          {the.map((t) => (
            <Stat key={t.label} icon={t.icon} label={t.label} value={so(t.dem(rows))} tone={t.tone} />
          ))}
        </div>
      )}

      <ErrorBox error={error} />
      <Card tight>
        {isLoading ? (
          <Loading />
        ) : (
          <DataTable
            cols={cols}
            rows={rows}
            onChonDong={setXem}
            emptyText={`Chưa có ${tenMuc} nào trong khoảng thời gian này`}
          />
        )}
      </Card>

      {xem && (
        <ChiTiet
          r={xem}
          truong={truong}
          tenMuc={tenMuc}
          onSua={coQuyen(xem) ? () => { setXem(null); moSua(xem) } : null}
          onXoa={coQuyen(xem) ? () => { setXem(null); setXoa(xem) } : null}
          onClose={() => setXem(null)}
        />
      )}

      {form && (
        <BieuMau
          form={form}
          truong={truong}
          tenMuc={tenMuc}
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
        title={`Xoá ${tenMuc}`}
        okText="Xoá"
        message={
          <>
            Xoá {tenMuc} <b>{xoa?.[chinh.key]}</b> của {xoa?.ten_don_vi}? Thao tác này không hoàn tác
            được.
          </>
        }
        onOk={() => xoaMut.mutate(xoa.id)}
        onCancel={() => setXoa(null)}
      />
    </>
  )
}

/* ─────────────── Xem chi tiết ─────────────── */

function Dong({ nhan, children }) {
  return (
    <>
      <span className="bcn-nhan">{nhan}</span>
      <span className="bcn-gt">{children}</span>
    </>
  )
}

function ChiTiet({ r, truong, tenMuc, onSua, onXoa, onClose }) {
  return (
    <Modal
      open
      title={`Chi tiết ${tenMuc}`}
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
        <Dong nhan="Ngày báo cáo">{ngay(r.ngay_bao_cao)}</Dong>
        <Dong nhan="Đơn vị báo cáo">
          {r.ten_don_vi} {r.ma_don_vi ? `(${r.ma_don_vi})` : ''}
        </Dong>
        <Dong nhan="Người báo cáo">{r.nguoi_bao_cao || '—'}</Dong>

        <span className="bcn-muc">Nội dung</span>
        {truong.map((t) => (
          <Dong key={t.key} nhan={t.nhan}>
            <GiaTri t={t} v={r[t.key]} />
          </Dong>
        ))}
      </div>
    </Modal>
  )
}

/* ─────────────── Biểu mẫu nhập ─────────────── */

function BieuMau({ form, truong, tenMuc, donVi, khoaCuaToi, nguoiBaoCao, dangLuu, onLuu, onClose }) {
  const [f, setF] = useState(form)
  const dat = (k, v) => setF({ ...f, [k]: v })
  const thieu = !f.don_vi_id || truong.some((t) => t.batBuoc && !String(f[t.key] || '').trim())

  const o = (t) => {
    if (t.kieu === 'textarea') {
      return <textarea className="textarea" value={f[t.key]} onChange={(e) => dat(t.key, e.target.value)} />
    }
    if (t.kieu === 'ngay') return <NhapNgay value={f[t.key]} onChange={(v) => dat(t.key, v)} />
    if (t.kieu === 'nhan_su' || t.kieu === 'nhan_su_nhieu') {
      return (
        <ChonNhanSu
          donViId={f.don_vi_id}
          nhieu={t.kieu === 'nhan_su_nhieu'}
          value={f[t.key]}
          onChange={(v) => dat(t.key, v)}
        />
      )
    }
    if (t.kieu === 'chon') {
      return (
        <ChonTimKiem
          value={f[t.key]}
          onChange={(v) => dat(t.key, v)}
          placeholder="— Chọn —"
          options={[
            { value: '', label: '— Chưa chọn —' },
            ...Object.entries(t.options).map(([value, label]) => ({ value, label })),
          ]}
        />
      )
    }
    return (
      <input
        className="input"
        type={t.kieu === 'link' ? 'url' : 'text'}
        placeholder={t.kieu === 'link' ? 'https://…' : undefined}
        value={f[t.key]}
        onChange={(e) => dat(t.key, e.target.value)}
      />
    )
  }

  return (
    <Modal
      open
      wide
      title={f.id ? `Sửa ${tenMuc}` : `Thêm ${tenMuc}`}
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
          <NhapNgay value={f.ngay_bao_cao} onChange={(v) => dat('ngay_bao_cao', v)} />
        </Field>

        <Field label="Người báo cáo" hint="Tự lấy theo tài khoản đăng nhập">
          <input className="input" value={nguoiBaoCao} disabled />
        </Field>

        <Field label="Đơn vị báo cáo" required hint={khoaCuaToi ? 'Khoá theo đơn vị của bạn' : undefined} full>
          <ChonTimKiem
            value={f.don_vi_id}
            onChange={(v) => dat('don_vi_id', v)}
            disabled={Boolean(khoaCuaToi)}
            placeholder="— Chọn đơn vị —"
            options={[
              { value: '', label: '— Chọn đơn vị —' },
              ...donVi.map((d) => ({ value: d.id, label: tenDonVi(d) })),
            ]}
          />
        </Field>

        {truong.map((t) => (
          <Field key={t.key} label={t.nhan} required={t.batBuoc} full={t.full} hint={t.goiY}>
            {o(t)}
          </Field>
        ))}
      </div>
    </Modal>
  )
}
