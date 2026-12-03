// Cách nhập 2.2: gõ văn bản, hình vẽ cập nhật ngay, lỗi gạch đỏ theo dòng.
// Tải lười (React.lazy) vì CodeMirror khá nặng.
import { lintGutter, setDiagnostics } from '@codemirror/lint'
import { Annotation, EditorState } from '@codemirror/state'
import { EditorView, lineNumbers } from '@codemirror/view'
import { minimalSetup } from 'codemirror'
import { useEffect, useRef, useState } from 'react'
import { FORMATS } from '../../core/formats/registry.ts'
import { hasErrors, type ParseIssue } from '../../core/formats/shared.ts'
import { useGraphStore, useGraphStoreApi } from '../../store/hooks.ts'
import { issueToDiagnostic } from './diagnostics.ts'

type TextFormat = 'edge-list' | 'competitive' | 'dot' | 'json'

const TEXT_FORMATS: { id: TextFormat; help: string }[] = [
  {
    id: 'edge-list',
    help: 'Mỗi dòng một cạnh: A B 5. Viết A -> B cho cạnh có hướng. Dòng chỉ có A là đỉnh đứng riêng. Dấu # để ghi chú.',
  },
  {
    id: 'competitive',
    help: 'Dòng đầu: số đỉnh và số cạnh. Mỗi dòng sau: u v [w], đỉnh đánh số từ 1. Thêm dòng # directed nếu có hướng.',
  },
  { id: 'dot', help: 'Ngôn ngữ của Graphviz, ví dụ: digraph { A -> B [weight=5] }' },
  { id: 'json', help: 'Định dạng đầy đủ của app, giữ cả tọa độ và khả năng thông qua.' },
]

/** Đánh dấu thay đổi đến từ store, để không parse ngược lại. */
const External = Annotation.define<boolean>()
const DEBOUNCE_MS = 250

const theme = EditorView.theme({
  '&': {
    fontSize: '14px',
    border: '1px solid var(--grid)',
    borderRadius: '6px',
    background: 'var(--surface)',
    color: 'var(--graphite)',
  },
  '&.cm-focused': { outline: '2px solid var(--ink)', outlineOffset: '-1px' },
  '.cm-scroller': { minHeight: '15rem', maxHeight: '52vh', fontFamily: 'var(--font-code)' },
  '.cm-content': { caretColor: 'var(--graphite)' },
  '.cm-gutters': { background: 'var(--paper)', color: 'var(--graphite-soft)', border: 'none' },
  '.cm-lintRange-error': { backgroundImage: 'none', textDecoration: 'underline wavy var(--hl-pink)' },
  '.cm-lintRange-warning': { backgroundImage: 'none', textDecoration: 'underline wavy var(--hl-yellow)' },
})

export default function TextEditor() {
  const api = useGraphStoreApi()
  const revision = useGraphStore((s) => s.lastEdit.revision)
  const [format, setFormat] = useState<TextFormat>('edge-list')
  const [issueState, setIssueState] = useState<{ issues: ParseIssue[]; revision: number } | null>(null)

  const hostRef = useRef<HTMLDivElement>(null)
  const viewRef = useRef<EditorView | null>(null)
  const shownFormat = useRef<TextFormat | null>(null)
  /** Revision do chính editor tạo ra: không cần ghi đè văn bản người dùng đang gõ. */
  const ownRevision = useRef(-1)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  useEffect(() => {
    const run = (text: string) => {
      const fmt = shownFormat.current ?? 'edge-list'
      const result = FORMATS[fmt].parse(text)
      const view = viewRef.current
      if (view)
        view.dispatch(
          setDiagnostics(
            view.state,
            result.issues.map((i) => issueToDiagnostic(view.state.doc, i)),
          ),
        )
      const errors = hasErrors(result)
      const store = api.getState()
      // JSON/DOT sai cú pháp thì gần như không đọc được gì: giữ nguyên đồ thị cho đến khi sửa xong.
      if (!(errors && (fmt === 'json' || fmt === 'dot'))) {
        store.commit(result.graph, 'text', { coalesce: true, action: `text-edit:${fmt}` })
      }
      if (errors) {
        const detail = result.issues
          .filter((i) => i.severity === 'error')
          .map((i) => `${i.line}:${i.column} ${i.message}`)
          .join(' | ')
        store.report('text', 'parse-error', detail)
      }
      ownRevision.current = api.getState().lastEdit.revision
      setIssueState({ issues: result.issues, revision: ownRevision.current })
    }

    const view = new EditorView({
      parent: hostRef.current!,
      state: EditorState.create({
        doc: '',
        extensions: [
          minimalSetup,
          lineNumbers(),
          lintGutter(),
          EditorView.lineWrapping,
          theme,
          EditorView.contentAttributes.of({ 'aria-label': 'Nhập đồ thị bằng văn bản' }),
          EditorView.updateListener.of((u) => {
            if (!u.docChanged || u.transactions.some((t) => t.annotation(External))) return
            clearTimeout(timer.current)
            timer.current = setTimeout(() => run(u.state.doc.toString()), DEBOUNCE_MS)
          }),
        ],
      }),
    })
    viewRef.current = view
    return () => {
      clearTimeout(timer.current)
      view.destroy()
      viewRef.current = null
    }
  }, [api])

  // Đồ thị đổi từ nơi khác (canvas, ma trận, undo...) hoặc đổi định dạng: viết lại văn bản.
  useEffect(() => {
    const view = viewRef.current
    if (!view) return
    if (revision === ownRevision.current && shownFormat.current === format) return
    clearTimeout(timer.current)
    shownFormat.current = format
    ownRevision.current = revision
    const text = FORMATS[format].serialize(api.getState().history.present)
    view.dispatch({
      changes: { from: 0, to: view.state.doc.length, insert: text },
      annotations: External.of(true),
    })
    view.dispatch(setDiagnostics(view.state, []))
  }, [revision, format, api])

  const jumpTo = (issue: ParseIssue) => {
    const view = viewRef.current
    if (!view) return
    const d = issueToDiagnostic(view.state.doc, issue)
    view.dispatch({ selection: { anchor: d.from, head: d.to }, scrollIntoView: true })
    view.focus()
  }

  const issues = issueState && issueState.revision === revision ? issueState.issues : []
  const help = TEXT_FORMATS.find((f) => f.id === format)!.help

  return (
    <div className="text-editor">
      <label className="field">
        Định dạng
        <select
          value={format}
          onChange={(e) => {
            setFormat(e.target.value as TextFormat)
            setIssueState(null)
          }}
        >
          {TEXT_FORMATS.map((f) => (
            <option key={f.id} value={f.id}>
              {FORMATS[f.id].name}
            </option>
          ))}
        </select>
      </label>
      <p className="hint">{help}</p>
      <div ref={hostRef} className="text-editor-host" />
      {issues.length > 0 && (
        <ul className="issue-list" aria-label="Lỗi trong văn bản">
          {issues.slice(0, 8).map((i, k) => (
            <li key={k} className={`issue issue--${i.severity}`}>
              <button type="button" onClick={() => jumpTo(i)}>
                Dòng {i.line}, cột {i.column}: {i.message}
              </button>
              {i.hint && <span className="issue-hint">{i.hint}</span>}
            </li>
          ))}
          {issues.length > 8 && <li className="hint">và {issues.length - 8} lỗi khác</li>}
        </ul>
      )}
    </div>
  )
}
