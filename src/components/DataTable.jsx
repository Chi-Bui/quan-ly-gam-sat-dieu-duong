// src/components/DataTable.jsx — bảng có sắp xếp + tìm kiếm không dấu + phân trang.
// cols: [{ key, nhan, num?, width?, render?(row), sortable? (mặc định true), timKiem? }]
// Mặc định 10 dòng/trang. Màn hình hẹp (≤860px) tự chuyển sang dạng thẻ:
// thẻ gọn 3 dòng (tiêu đề + 2 ô đầu), chạm vào thẻ mới mở phần còn lại và
// cụm nút thao tác. Vẫn dùng chung markup bảng — lớp .dt-* + data-nhan trong
// app.css lo phần hiển thị, nên các trang không phải dựng giao diện riêng.
// col.anMobile = true để bỏ hẳn một cột trên mobile (vd: cột ảnh đại diện).
// col.anDesktop = true thì ngược lại: bảng desktop không hiện, thẻ mobile vẫn có.
// onChonDong: có thì trên MOBILE chạm vào thẻ gọi thẳng hàm này (mở hộp xem chi
// tiết) thay vì sổ phần còn lại ra tại chỗ. Desktop không đổi vì bảng đã đủ cột.
import { useMemo, useState, useEffect } from 'react'
import { ChevronUp, ChevronDown, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react'
import { boDau } from '../lib/format'
import { Empty } from './ui'

/**
 * Đang ở bề ngang dạng thẻ hay không — CÙNG mốc 860px với app.css.
 * Đọc ngay lúc chạm chứ không giữ trong state: giữ state thì phải nghe sự kiện
 * đổi bề ngang, mà chỉ cần một lần lỡ sự kiện là JS và CSS lệch nhau.
 */
const dangLaThe = () => window.matchMedia('(max-width: 860px)').matches

export default function DataTable({
  cols, rows, tuKhoa = '', emptyText, rowClass, soDong = 10, onChonDong, rowKey,
}) {
  const [sort, setSort] = useState({ key: null, desc: false })
  const [trang, setTrang] = useState(1)
  const [moRong, setMoRong] = useState(() => new Set()) // id các thẻ đang mở trên mobile

  // Vai trò của từng cột khi thu về dạng thẻ: tiêu đề · 2 ô tóm tắt · phần chi tiết.
  const lopMobile = useMemo(() => {
    const m = {}
    // Mặc định cột có nhãn đầu tiên làm tiêu đề thẻ; col.mobileTieuDe chỉ định cột khác.
    const cotTieuDe = cols.find((c) => c.mobileTieuDe && !c.anMobile)
    let i = cotTieuDe ? 1 : 0 // 0 = tiêu đề, 1-2 = tóm tắt
    for (const c of cols) {
      if (c.anMobile) {
        m[c.key] = 'dt-an'
      } else if (!c.nhan || c.key === '_actions') {
        m[c.key] = 'dt-chitiet'
      } else if (c === cotTieuDe) {
        m[c.key] = 'dt-tieude'
      } else {
        m[c.key] = i === 0 ? 'dt-tieude' : i <= 2 ? 'dt-tomtat' : 'dt-chitiet'
        i += 1
      }
    }
    return m
  }, [cols])

  const daLoc = useMemo(() => {
    const q = boDau(tuKhoa.trim())
    if (!q) return rows
    const keys = cols
      .filter((c) => c.timKiem !== false)
      .flatMap((c) => [c.key, ...(c.timKiemThem || [])]) // cột gộp: tìm cả trường phụ
    return rows.filter((r) => keys.some((k) => boDau(String(r[k] ?? '')).includes(q)))
  }, [rows, tuKhoa, cols])

  const daSap = useMemo(() => {
    if (!sort.key) return daLoc
    const col = cols.find((c) => c.key === sort.key)
    const arr = [...daLoc]
    arr.sort((a, b) => {
      const x = a[sort.key]
      const y = b[sort.key]
      if (x === y) return 0
      if (x === null || x === undefined || x === '') return 1
      if (y === null || y === undefined || y === '') return -1
      const r = col?.num
        ? Number(x) - Number(y)
        : String(x).localeCompare(String(y), 'vi', { numeric: true })
      return sort.desc ? -r : r
    })
    return arr
  }, [daLoc, sort, cols])

  const tongTrang = Math.max(1, Math.ceil(daSap.length / soDong))
  const trangHL = Math.min(trang, tongTrang)
  const tu = (trangHL - 1) * soDong
  const trangHienTai = daSap.slice(tu, tu + soDong)

  // Lọc/sắp xếp lại thì quay về trang đầu, tránh đứng ở trang trống.
  useEffect(() => {
    setTrang(1)
    setMoRong(new Set())
  }, [tuKhoa, sort, rows])

  // Chạm vào thẻ để mở/đóng chi tiết. Bỏ qua khi chạm đúng nút, link hay ô nhập.
  const chamDong = (e, id, row) => {
    if (e.target.closest('button, a, input, select, textarea, label, .combo')) return
    if (onChonDong && dangLaThe()) {
      onChonDong(row)
      return
    }
    setMoRong((s) => {
      const t = new Set(s)
      t.has(id) ? t.delete(id) : t.add(id)
      return t
    })
  }

  const doiSort = (key) =>
    setSort((s) => (s.key === key ? { key, desc: !s.desc } : { key, desc: false }))

  if (!rows.length) return <Empty text={emptyText} />

  return (
    <>
      <div className="table-wrap">
        {/* dt-mo-chi-tiet chỉ đổi hướng mũi tên trên thẻ; luật CSS nằm trong
            @media hẹp nên gắn sẵn ở mọi bề ngang cũng không ảnh hưởng desktop. */}
        <table className={`tbl dt${onChonDong ? ' dt-mo-chi-tiet' : ''}`}>
          <thead>
            <tr>
              {cols.map((c) => (
                <th
                  key={c.key}
                  className={`${c.num ? 'num' : ''} ${c.sortable === false ? '' : 'sortable'}${
                    c.anDesktop ? ' dt-an-desktop' : ''
                  }`}
                  style={c.width ? { width: c.width } : undefined}
                  onClick={() => c.sortable !== false && doiSort(c.key)}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                    {c.nhan}
                    {sort.key === c.key &&
                      (sort.desc ? <ChevronDown size={13} /> : <ChevronUp size={13} />)}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {trangHienTai.map((r, i) => {
              const id = rowKey ? rowKey(r) : (r.id ?? tu + i)
              return (
              <tr
                key={id}
                className={`${rowClass?.(r) || ''}${moRong.has(id) ? ' mo' : ''}`}
                onClick={(e) => chamDong(e, id, r)}
              >
                {cols.map((c) => (
                  <td
                    key={c.key}
                    data-nhan={typeof c.nhan === 'string' ? c.nhan : ''}
                    className={`${c.num ? 'num' : c.key === '_actions' ? 'actions' : ''} ${
                      lopMobile[c.key]
                    }${c.anDesktop ? ' dt-an-desktop' : ''}`}
                  >
                    {c.render ? c.render(r) : (r[c.key] ?? '—')}
                  </td>
                ))}
              </tr>
              )
            })}
          </tbody>
        </table>
        {!daSap.length && <Empty text="Không có dòng nào khớp từ khoá" />}
      </div>

      {daSap.length > 0 && (
        <div className="pager">
          <span className="pager-info">
            {tu + 1}–{Math.min(tu + soDong, daSap.length)} / {daSap.length} dòng
          </span>
          <span className="spacer" />
          {tongTrang > 1 && (
            <>
              <button
                className="btn sm ghost icon"
                disabled={trangHL === 1}
                onClick={() => setTrang(1)}
                title="Trang đầu"
              >
                <ChevronsLeft size={15} />
              </button>
              <button
                className="btn sm ghost icon"
                disabled={trangHL === 1}
                onClick={() => setTrang(trangHL - 1)}
                title="Trang trước"
              >
                <ChevronLeft size={15} />
              </button>
              <span className="pager-so">
                Trang {trangHL}/{tongTrang}
              </span>
              <button
                className="btn sm ghost icon"
                disabled={trangHL === tongTrang}
                onClick={() => setTrang(trangHL + 1)}
                title="Trang sau"
              >
                <ChevronRight size={15} />
              </button>
              <button
                className="btn sm ghost icon"
                disabled={trangHL === tongTrang}
                onClick={() => setTrang(tongTrang)}
                title="Trang cuối"
              >
                <ChevronsRight size={15} />
              </button>
            </>
          )}
        </div>
      )}
    </>
  )
}
