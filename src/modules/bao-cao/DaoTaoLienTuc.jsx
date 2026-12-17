// src/modules/bao-cao/DaoTaoLienTuc.jsx
// 5d — Báo cáo đào tạo liên tục của đơn vị.
// Mỗi dòng là một lượt đào tạo đã tổ chức; lọc theo kỳ tháng/năm như các màn khác.
// ĐD trưởng chỉ thấy và chỉ ghi được khoa mình (server chốt lại trong RPC),
// Phòng ĐD / admin nhập cho mọi khoa, lãnh đạo chỉ xem.
// Mỗi lượt kèm người báo cáo / hướng dẫn (giảng viên), tối đa 10 ảnh minh chứng
// (kho R2 ảnh minh chứng, nén ở máy) và một file bài giảng (kho văn bản).
// "Người nhập" là tài khoản đã lập bản ghi — khác người báo cáo / hướng dẫn.
import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  Plus, PencilLine, Trash2, Download, Check, GraduationCap, Users, Clock, Paperclip, Upload, X,
} from 'lucide-react'
import { rpc, taiTepLen } from '../../lib/api'
import AnhMinhChung from '../giam-sat/AnhMinhChung'
import { useAuth } from '../../auth/AuthContext'
import { useDonVi } from '../../lib/hooks'
import { Card, Field, Badge, Loading, ErrorBox, ChonKy, Stat } from '../../components/ui'
import DataTable from '../../components/DataTable'
import Modal, { XacNhan } from '../../components/Modal'
import ChonTimKiem from '../../components/ChonTimKiem'
import NhapNgay from '../../components/NhapNgay'
import { useToast } from '../../components/ToastContext'
import { ngay, isoNgay, so, diem, kyHienTai } from '../../lib/format'
import { HINH_THUC_DAO_TAO, tenDonVi } from '../../lib/constants'

const n0 = (v) => Number(v) || 0
const RONG = {
  id: null,
  ngay_bao_cao: isoNgay(),
  don_vi_id: '',
  noi_dung: '',
  hinh_thuc: 'tap_huan',
  so_nguoi: 0,
  gio_tin_chi: 0,
  nguoi_huong_dan: '',
  anh_minh_chung: [],
  file_bai_giang: null,
  ten_file_bai_giang: null,
}

const SO_ANH_DTLT = 10
/** File bài giảng: PDF, Word, PowerPoint (khớp danh sách kiểu của worker/lib/tep.js). */
const NHAN_FILE_BG = '.pdf,.doc,.docx,.ppt,.pptx'

export default function DaoTaoLienTuc() {
  const { user, laDDTruong, laAdmin, chiXem, donViKhoa } = useAuth()
  const qc = useQueryClient()
  const toast = useToast()

  const [ky, setKy] = useState(kyHienTai)
  const [form, setForm] = useState(null)
  const [xoa, setXoa] = useState(null)

  const { data: donVi = [] } = useDonVi()

  const { data: rows = [], isPending: isLoading, error } = useQuery({
    queryKey: ['bao_cao_dtlt', user.id, ky.thang, ky.nam],
    queryFn: () => rpc('ds_bao_cao_dtlt', { p_actor_id: user.id, p_thang: ky.thang, p_nam: ky.nam }),
  })

  const luuMut = useMutation({
    mutationFn: (f) =>
      rpc('luu_bao_cao_dtlt', {
        p_actor_id: user.id,
        p_id: f.id || null,
        p_data: {
          ngay_bao_cao: f.ngay_bao_cao,
          don_vi_id: f.don_vi_id ? String(f.don_vi_id) : '',
          noi_dung: f.noi_dung,
          hinh_thuc: f.hinh_thuc || '',
          so_nguoi: n0(f.so_nguoi),
          gio_tin_chi: n0(f.gio_tin_chi),
          nguoi_huong_dan: f.nguoi_huong_dan || '',
          anh_minh_chung: f.anh_minh_chung || [],
          file_bai_giang: f.file_bai_giang || null,
          ten_file_bai_giang: f.ten_file_bai_giang || null,
        },
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['bao_cao_dtlt'] })
      qc.invalidateQueries({ queryKey: ['dem_bao_cao'] })
      toast.ok('Đã lưu báo cáo đào tạo liên tục')
      setForm(null)
    },
    onError: (e) => toast.loi(e),
  })

  const xoaMut = useMutation({
    mutationFn: (id) => rpc('xoa_bao_cao_dtlt', { p_actor_id: user.id, p_id: id }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['bao_cao_dtlt'] })
      qc.invalidateQueries({ queryKey: ['dem_bao_cao'] })
      toast.ok('Đã xoá báo cáo')
      setXoa(null)
    },
    onError: (e) => toast.loi(e),
  })

  const tong = rows.reduce(
    (s, r) => ({ luot: s.luot + 1, nguoi: s.nguoi + n0(r.so_nguoi), gio: s.gio + n0(r.gio_tin_chi) }),
    { luot: 0, nguoi: 0, gio: 0 },
  )

  const xuatExcel = async () => {
    const XLSX = await import('xlsx')
    const ws = XLSX.utils.json_to_sheet(
      rows.map((r) => ({
        'Ngày báo cáo': ngay(r.ngay_bao_cao),
        'Người báo cáo/hướng dẫn': r.nguoi_huong_dan || '',
        'Người nhập': r.nguoi_bao_cao || '',
        'Đơn vị/khoa': r.ten_don_vi || '',
        'Nội dung đào tạo': r.noi_dung || '',
        'Hình thức đào tạo': HINH_THUC_DAO_TAO[r.hinh_thuc] || r.hinh_thuc || '',
        'Số người tham gia': n0(r.so_nguoi),
        'Tương đương giờ tín chỉ': n0(r.gio_tin_chi),
        'Số ảnh minh chứng': (r.anh_minh_chung || []).length,
        'File bài giảng': r.ten_file_bai_giang || (r.file_bai_giang ? 'Có' : ''),
      })),
    )
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Dao tao lien tuc')
    XLSX.writeFile(wb, `dao-tao-lien-tuc-${ky.thang}-${ky.nam}.xlsx`)
  }

  const cols = [
    {
      key: 'ngay_bao_cao',
      nhan: 'Ngày báo cáo',
      width: '10%',
      render: (r) => ngay(r.ngay_bao_cao),
    },
    {
      key: 'nguoi_huong_dan',
      nhan: 'Người báo cáo/hướng dẫn',
      width: '13%',
      timKiemThem: ['nguoi_bao_cao'],
      render: (r) => (
        <>
          {r.nguoi_huong_dan || '—'}
          <div className="small muted">Nhập: {r.nguoi_bao_cao || '—'}</div>
        </>
      ),
    },
    {
      key: 'ten_don_vi',
      nhan: 'Đơn vị/khoa',
      width: '15%',
      timKiemThem: ['ma_don_vi'],
      render: (r) => (
        <>
          <b>{r.ten_don_vi}</b>
          <div className="small muted">{r.ma_don_vi}</div>
        </>
      ),
    },
    {
      key: 'noi_dung',
      nhan: 'Nội dung đào tạo',
      width: '26%',
      mobileTieuDe: true,
      render: (r) => <b>{r.noi_dung}</b>,
    },
    {
      key: 'hinh_thuc',
      nhan: 'Hình thức đào tạo',
      width: '14%',
      render: (r) => <Badge tone="info">{HINH_THUC_DAO_TAO[r.hinh_thuc] || r.hinh_thuc || '—'}</Badge>,
    },
    { key: 'so_nguoi', nhan: 'Số người tham gia', num: true, width: '9%', render: (r) => so(r.so_nguoi) },
    {
      key: 'gio_tin_chi',
      nhan: 'Tương đương giờ tín chỉ',
      num: true,
      width: '9%',
      render: (r) => diem(r.gio_tin_chi),
    },
    {
      key: '_minh_chung',
      nhan: 'Minh chứng',
      sortable: false,
      timKiem: false,
      render: (r) => <MinhChungGon r={r} />,
    },
    ...(chiXem
      ? []
      : [
          {
            key: '_actions',
            nhan: '',
            sortable: false,
            timKiem: false,
            render: (r) =>
              // Chỉ người tạo báo cáo hoặc admin mới sửa/xoá được.
              laAdmin || r.nguoi_bao_cao_id === user.id ? (
                <div className="btn-row" style={{ justifyContent: 'flex-end' }}>
                  <button
                    className="btn sm"
                    onClick={() => setForm({
                      ...RONG, ...r,
                      ngay_bao_cao: isoNgay(r.ngay_bao_cao),
                      nguoi_huong_dan: r.nguoi_huong_dan || '',
                      anh_minh_chung: r.anh_minh_chung || [],
                    })}
                  >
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
          <h1>Báo cáo đào tạo liên tục</h1>
          <p>
            {laDDTruong ? `Khoa: ${user.ten_don_vi}` : 'Toàn viện'} · Kỳ tháng {ky.thang}/{ky.nam} ·{' '}
            {tong.luot} lượt đào tạo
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
              <Plus size={16} /> Thêm báo cáo
            </button>
          )}
        </div>
      </div>

      <div className="toolbar">
        <ChonKy thang={ky.thang} nam={ky.nam} onChange={setKy} />
      </div>

      <div className="grid c3 mb">
        <Stat icon={GraduationCap} label="Lượt đào tạo trong kỳ" value={so(tong.luot)} tone="brand" />
        <Stat icon={Users} label="Lượt người tham gia" value={so(tong.nguoi)} tone="info" />
        <Stat icon={Clock} label="Tổng giờ tín chỉ" value={diem(tong.gio)} tone="ok" />
      </div>

      <ErrorBox error={error} />
      <Card tight>
        {isLoading ? (
          <Loading />
        ) : (
          <DataTable cols={cols} rows={rows} emptyText="Chưa có báo cáo đào tạo nào trong kỳ này" />
        )}
      </Card>

      {form && (
        <FormDaoTao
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
        title="Xoá báo cáo đào tạo"
        okText="Xoá"
        message={
          <>
            Xoá báo cáo <b>{xoa?.noi_dung}</b> của {xoa?.ten_don_vi}? Thao tác này không hoàn tác
            được.
          </>
        }
        onOk={() => xoaMut.mutate(xoa.id)}
        onCancel={() => setXoa(null)}
      />
    </>
  )
}

/* ─────────────── Biểu mẫu nhập ─────────────── */

function FormDaoTao({ form, donVi, khoaCuaToi, nguoiBaoCao, dangLuu, onLuu, onClose }) {
  const toast = useToast()
  const [f, setF] = useState(form)
  const [dangTaiAnh, setDangTaiAnh] = useState(false)
  const [dangTaiFile, setDangTaiFile] = useState(false)
  const dat = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const thieu = !f.noi_dung.trim() || !f.don_vi_id
  const dangTai = dangTaiAnh || dangTaiFile

  const chonFileBaiGiang = async (file) => {
    setDangTaiFile(true)
    try {
      const url = await taiTepLen(file, 'bai-giang/')
      setF((p) => ({ ...p, file_bai_giang: url, ten_file_bai_giang: file.name }))
    } catch (e) {
      toast.loi(e)
    } finally {
      setDangTaiFile(false)
    }
  }

  return (
    <Modal
      open
      wide
      title={f.id ? 'Sửa báo cáo đào tạo liên tục' : 'Thêm báo cáo đào tạo liên tục'}
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose}>
            Huỷ
          </button>
          <button className="btn primary" disabled={thieu || dangLuu || dangTai} onClick={() => onLuu(f)}>
            <Check size={16} /> {dangLuu ? 'Đang lưu…' : dangTai ? 'Đang tải tệp…' : 'Lưu báo cáo'}
          </button>
        </>
      }
    >
      <div className="form-grid">
        <Field label="Ngày báo cáo" required>
          <NhapNgay value={f.ngay_bao_cao} onChange={(v) => setF({ ...f, ngay_bao_cao: v })} />
        </Field>

        <Field label="Người nhập" hint="Tự lấy theo tài khoản đăng nhập">
          <input className="input" value={f.id ? (form.nguoi_bao_cao || nguoiBaoCao) : nguoiBaoCao} disabled />
        </Field>

        <Field
          label="Đơn vị/khoa"
          required
          hint={khoaCuaToi ? 'Khoá theo đơn vị của bạn' : 'Chọn khoa đã tổ chức đào tạo'}
        >
          <ChonTimKiem
            value={f.don_vi_id}
            onChange={(v) => setF({ ...f, don_vi_id: v })}
            disabled={Boolean(khoaCuaToi)}
            placeholder="— Chọn khoa —"
            options={[
              { value: '', label: '— Chọn khoa —' },
              ...donVi.map((d) => ({ value: d.id, label: tenDonVi(d) })),
            ]}
          />
        </Field>

        <Field label="Hình thức đào tạo" required>
          <ChonTimKiem
            value={f.hinh_thuc}
            onChange={(v) => setF({ ...f, hinh_thuc: v })}
            options={Object.entries(HINH_THUC_DAO_TAO).map(([value, label]) => ({ value, label }))}
          />
        </Field>

        <Field label="Người báo cáo / hướng dẫn" full hint="Giảng viên, người trình bày hoặc hướng dẫn thực hành">
          <input
            className="input"
            value={f.nguoi_huong_dan || ''}
            placeholder="VD: ĐD Nguyễn Văn A, CN Trần Thị B"
            onChange={dat('nguoi_huong_dan')}
          />
        </Field>

        <Field label="Nội dung đào tạo" required full>
          <textarea
            className="textarea"
            value={f.noi_dung}
            placeholder="Tên lớp / chuyên đề đã tổ chức"
            onChange={dat('noi_dung')}
          />
        </Field>

        <Field label="Số người tham gia">
          <input type="number" min="0" className="input" value={f.so_nguoi ?? 0} onChange={dat('so_nguoi')} />
        </Field>

        <Field label="Tương đương giờ tín chỉ" hint="Quy đổi theo Thông tư 22/2013/TT-BYT">
          <input
            type="number"
            min="0"
            step="0.5"
            className="input"
            value={f.gio_tin_chi ?? 0}
            onChange={dat('gio_tin_chi')}
          />
        </Field>

        <Field
          label={`Hình ảnh minh chứng (${(f.anh_minh_chung || []).length}/${SO_ANH_DTLT})`}
          full
          hint="Chụp bằng camera hoặc chọn nhiều ảnh có sẵn; ảnh được nén trước khi tải lên"
        >
          <div className="dtlt-mc">
            <AnhMinhChung
              anh={f.anh_minh_chung || []}
              nhan="đào tạo"
              toiDa={SO_ANH_DTLT}
              onBusy={setDangTaiAnh}
              onChange={(capNhat) => setF((p) => ({ ...p, anh_minh_chung: capNhat(p.anh_minh_chung || []) }))}
            />
          </div>
        </Field>

        <Field label="File bài giảng (nếu có)" full hint="PDF, Word hoặc PowerPoint, tối đa 20 MB">
          {f.file_bai_giang ? (
            <div className="btn-row" style={{ alignItems: 'center' }}>
              <a className="btn sm" href={f.file_bai_giang} target="_blank" rel="noreferrer">
                <Paperclip size={14} /> {f.ten_file_bai_giang || 'Bài giảng'}
              </a>
              <button
                type="button"
                className="btn sm"
                title="Bỏ file bài giảng"
                onClick={() => setF((p) => ({ ...p, file_bai_giang: null, ten_file_bai_giang: null }))}
              >
                <X size={14} /> Bỏ file
              </button>
            </div>
          ) : (
            <label className={`btn sm${dangTaiFile ? ' disabled' : ''}`} style={{ width: 'fit-content' }}>
              <Upload size={14} /> {dangTaiFile ? 'Đang tải lên…' : 'Chọn file bài giảng'}
              <input
                type="file"
                accept={NHAN_FILE_BG}
                hidden
                disabled={dangTaiFile}
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  e.target.value = ''
                  if (file) chonFileBaiGiang(file)
                }}
              />
            </label>
          )}
        </Field>
      </div>
    </Modal>
  )
}

/** Ô minh chứng trong bảng: ảnh thu nhỏ đầu tiên + số ảnh, kèm link bài giảng. */
function MinhChungGon({ r }) {
  const anh = r.anh_minh_chung || []
  if (!anh.length && !r.file_bai_giang) return <span className="muted">—</span>
  return (
    <div className="dtlt-mc-gon">
      {anh.length > 0 && (
        <a href={anh[0]} target="_blank" rel="noreferrer" title={`${anh.length} ảnh minh chứng — mở ảnh đầu`}>
          <img src={anh[0]} alt="Minh chứng đào tạo" loading="lazy" />
          {anh.length > 1 && <span className="dtlt-mc-dem">+{anh.length - 1}</span>}
        </a>
      )}
      {r.file_bai_giang && (
        <a className="small" href={r.file_bai_giang} target="_blank" rel="noreferrer" title={r.ten_file_bai_giang || 'Bài giảng'}>
          <Paperclip size={13} /> Bài giảng
        </a>
      )}
    </div>
  )
}
