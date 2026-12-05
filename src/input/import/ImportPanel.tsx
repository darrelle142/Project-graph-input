// Cách nhập 2.5: kéo thả file hoặc dán, tự nhận diện định dạng. Kèm xuất file.
import { useMemo, useState, type DragEvent } from 'react'
import { graphSummary } from '../../core/analysis.ts'
import { detectFormat, FORMATS, type GraphFormat } from '../../core/formats/registry.ts'
import { hasErrors } from '../../core/formats/shared.ts'
import { downloadText } from '../../lib/download.ts'
import { useGraphStoreApi } from '../../store/hooks.ts'

const MAX_BYTES = 2 * 1024 * 1024
const FORMAT_IDS = Object.keys(FORMATS) as GraphFormat[]
const ACCEPT = [...new Set(FORMAT_IDS.flatMap((f) => FORMATS[f].extensions))].join(',')

/** File xuất ra dùng để làm gì: hiện ngay dưới ô chọn định dạng. */
const EXPORT_HELP: Record<GraphFormat, string> = {
  'edge-list': 'File văn bản, mở bằng Notepad hay VS Code. Dán lại vào tab Văn bản hoặc Import để nhập lại.',
  competitive:
    'File .in là văn bản thường theo kiểu đề thi: dòng đầu "n m", mỗi dòng sau "u v [w]", đỉnh đánh số từ 1 theo thứ tự trong app. Mở bằng Notepad để xem, hoặc làm input cho chương trình C++/Python: ./a.out < do-thi.in. File này không ghi hướng; đọc như đồ thị có hướng hay vô hướng là do code của bạn quyết định.',
  matrix:
    'Bảng n×n ngăn cách bằng dấu cách, dòng và cột đầu là tên đỉnh. Cạnh trùng chỉ giữ được một cạnh mỗi ô.',
  'adjacency-list': 'Mỗi dòng một đỉnh và các đỉnh kề của nó, kèm trọng số trong ngoặc.',
  json: 'Giữ đầy đủ nhất: tên, tọa độ, trọng số, khả năng thông qua. Dùng để lưu bài và mở lại đúng như cũ.',
  dot: 'Vẽ ra ảnh bằng Graphviz: dot -Tpng do-thi.dot -o do-thi.png, hoặc dán vào trang Graphviz Online.',
}

function ExportSection() {
  const api = useGraphStoreApi()
  const [format, setFormat] = useState<GraphFormat>('json')
  const [copied, setCopied] = useState(false)
  const text = () => FORMATS[format].serialize(api.getState().history.present)

  return (
    <section className="export" aria-labelledby="export-heading">
      <h3 id="export-heading">Xuất đồ thị hiện tại</h3>
      <div className="row">
        <select
          aria-label="Định dạng xuất"
          value={format}
          onChange={(e) => setFormat(e.target.value as GraphFormat)}
        >
          {FORMAT_IDS.map((f) => (
            <option key={f} value={f}>
              {FORMATS[f].name}
            </option>
          ))}
        </select>
        <button
          type="button"
          className="secondary"
          onClick={() => {
            downloadText(`do-thi${FORMATS[format].extensions[0]}`, text())
            api.getState().report('import', 'export-file', format)
          }}
        >
          Tải file
        </button>
        <button
          type="button"
          className="secondary"
          onClick={async () => {
            await navigator.clipboard?.writeText(text())
            setCopied(true)
            setTimeout(() => setCopied(false), 1500)
          }}
        >
          {copied ? 'Đã sao chép' : 'Sao chép'}
        </button>
      </div>
      <p className="hint">{EXPORT_HELP[format]}</p>
    </section>
  )
}

export function ImportPanel() {
  const api = useGraphStoreApi()
  const [text, setText] = useState('')
  const [choice, setChoice] = useState<'auto' | GraphFormat>('auto')
  const [fileName, setFileName] = useState<string | null>(null)
  const [fileError, setFileError] = useState<string | null>(null)
  const [dragging, setDragging] = useState(false)

  const format = choice === 'auto' ? detectFormat(text) : choice
  const result = useMemo(() => (text.trim() ? FORMATS[format].parse(text) : null), [text, format])
  const errors = result ? result.issues.filter((i) => i.severity === 'error') : []
  const usable = result !== null && !hasErrors(result) && result.graph.nodes.length > 0

  const readFile = async (file: File | undefined) => {
    if (!file) return
    if (file.size > MAX_BYTES) return setFileError(`File ${file.name} lớn hơn 2 MB`)
    setFileError(null)
    setFileName(file.name)
    setText(await file.text())
    api.getState().report('import', 'read-file', file.name)
  }

  const onDrop = (e: DragEvent) => {
    e.preventDefault()
    setDragging(false)
    void readFile(e.dataTransfer.files[0])
  }

  return (
    <div className="import-panel">
      <label
        className={dragging ? 'dropzone is-dragging' : 'dropzone'}
        onDragOver={(e) => {
          e.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
      >
        <input
          type="file"
          accept={ACCEPT}
          className="visually-hidden"
          onChange={(e) => readFile(e.target.files?.[0])}
        />
        <strong>Kéo file vào đây</strong> hoặc bấm để chọn file
        <span className="hint">.txt .json .dot .csv .in và các định dạng văn bản khác</span>
      </label>
      {fileError && (
        <p className="field-error" role="alert">
          {fileError}
        </p>
      )}

      <label className="field">
        Hoặc dán nội dung
        <textarea
          rows={7}
          spellCheck={false}
          value={text}
          placeholder={FORMATS['edge-list'].example}
          onChange={(e) => {
            setText(e.target.value)
            setFileName(null)
          }}
        />
      </label>

      <label className="field">
        Định dạng
        <select value={choice} onChange={(e) => setChoice(e.target.value as 'auto' | GraphFormat)}>
          <option value="auto">Tự nhận diện{text.trim() ? ` (${FORMATS[format].name})` : ''}</option>
          {FORMAT_IDS.map((f) => (
            <option key={f} value={f}>
              {FORMATS[f].name}
            </option>
          ))}
        </select>
      </label>

      {result && (
        <div className="import-preview" aria-live="polite">
          <p>
            {fileName ? `${fileName}: ` : ''}
            {graphSummary(result.graph)}
          </p>
          {result.issues.length > 0 && (
            <ul className="issue-list">
              {result.issues.slice(0, 6).map((i, k) => (
                <li key={k} className={`issue issue--${i.severity}`}>
                  Dòng {i.line}, cột {i.column}: {i.message}
                  {i.hint && <span className="issue-hint">{i.hint}</span>}
                </li>
              ))}
            </ul>
          )}
          <button
            type="button"
            className="primary"
            disabled={!usable}
            onClick={() =>
              api
                .getState()
                .commit(result.graph, 'import', { keepPositions: false, action: `import:${format}` })
            }
          >
            Thay bằng đồ thị này
          </button>
          {errors.length > 0 && <p className="hint">Sửa {errors.length} lỗi ở trên để dùng được đồ thị.</p>}
        </div>
      )}

      <ExportSection />
    </div>
  )
}
