// Cửa sổ của thuật toán đang chọn: nhập tham số (form sinh từ schema trong registry), kiểm tra điều kiện, chạy, các tab dữ liệu.
import { useState } from 'react'
import { algorithmInfo, resolveParams, type ParamSpec } from '../algorithms/registry.ts'
import { runWithCache, type RunSource } from '../api/client.ts'
import { runKeySource } from '../api/wire.ts'
import type { Graph } from '../core/types.ts'
import { canRun } from '../core/validation.ts'
import { stepEnds } from '../player/steps.ts'
import { useGraph, useGraphStore, useGraphStoreApi } from '../store/hooks.ts'
import { AlgorithmTabs } from './AlgorithmTabs.tsx'
import { ResizeHandle, type WindowSize } from './ResizeHandle.tsx'
import { ResultSummary } from './ResultSummary.tsx'

function ParamField({ spec, graph, value }: { spec: ParamSpec; graph: Graph; value: string | undefined }) {
  const api = useGraphStoreApi()
  const picking = useGraphStore((s) => s.picking)
  const fieldId = `param-${spec.key}`

  if (spec.kind === 'choice') {
    return (
      <label className="field" htmlFor={fieldId}>
        {spec.label}
        <select
          id={fieldId}
          value={value ?? ''}
          onChange={(e) => api.getState().setParam(spec.key, e.target.value)}
        >
          {spec.options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </label>
    )
  }

  const active = picking === spec.key
  return (
    <div className="field">
      <label htmlFor={fieldId}>
        {spec.label}
        {spec.optional && <span className="field-optional"> (không bắt buộc)</span>}
      </label>
      <div className="row">
        <select
          id={fieldId}
          value={value ?? ''}
          onChange={(e) => api.getState().setParam(spec.key, e.target.value || undefined)}
        >
          {(spec.optional || value === undefined) && <option value="">Chưa chọn</option>}
          {graph.nodes.map((n) => (
            <option key={n.id} value={n.id}>
              {n.label}
            </option>
          ))}
        </select>
        <button
          type="button"
          className="secondary"
          aria-pressed={active}
          disabled={graph.nodes.length === 0}
          onClick={() => api.getState().setPicking(active ? null : spec.key)}
        >
          {active ? 'Đang chờ bấm đỉnh' : 'Chọn trên canvas'}
        </button>
      </div>
    </div>
  )
}

const SOURCE_LABEL: Record<RunSource, string> = {
  'browser-cache': 'Lấy từ cache trình duyệt',
  'server-cache': 'Lấy từ cache server',
  server: 'Server vừa chạy, đã lưu cache',
  local: 'Chạy trong trình duyệt (không có server)',
}

function SourceBadge({ source, ms }: { source: RunSource; ms: number }) {
  return (
    <p className={`source-badge source-badge--${source}`}>
      {SOURCE_LABEL[source]} · {ms.toLocaleString('vi-VN')} ms
    </p>
  )
}

export function AlgorithmWindow({ onResize }: { onResize: (size: Partial<WindowSize>) => void }) {
  const api = useGraphStoreApi()
  const graph = useGraph()
  const key = useGraphStore((s) => s.algorithm)
  const stored = useGraphStore((s) => s.params[s.algorithm])
  const run = useGraphStore((s) => s.run)
  const playing = useGraphStore((s) => s.player !== null)
  const [status, setStatus] = useState<{ loading: boolean; error?: string }>({ loading: false })

  const info = algorithmInfo(key)
  const values = resolveParams(info, graph, stored)
  const issues = info.validate(graph, values)
  const blocked = !canRun(issues)

  const start = async () => {
    setStatus({ loading: true })
    try {
      const { execution, source, ms } = await runWithCache(graph, key, values)
      api.getState().setRun({ key, params: values, graph, ...execution, source, ms })
      setStatus({ loading: false })
    } catch (err) {
      setStatus({ loading: false, error: err instanceof Error ? err.message : String(err) })
    }
  }

  const shown = run && run.key === key ? run : null
  // Kéo đỉnh không làm kết quả cũ đi: chỉ so phần đồ thị mà thuật toán đọc.
  const stale =
    shown !== null && runKeySource(shown.graph, key, shown.params) !== runKeySource(graph, key, values)

  return (
    <aside className="panel algo-window" aria-labelledby="algo-heading">
      <ResizeHandle axis="x" onResize={onResize} />
      <ResizeHandle axis="y" onResize={onResize} />
      <ResizeHandle axis="xy" onResize={onResize} />
      <header className="algo-window-head">
        <h2 id="algo-heading">{info.name}</h2>
        <button
          type="button"
          className="icon-button"
          aria-label="Đóng cửa sổ thuật toán"
          onClick={api.getState().closeAlgorithm}
        >
          ✕
        </button>
      </header>
      <div className="algo-window-body">
        <form
          className="algo-form"
          aria-label={`Tham số cho ${info.name}`}
          onSubmit={(e) => {
            e.preventDefault()
            if (!blocked) void start()
          }}
        >
          {info.params.map((spec) => (
            <ParamField key={spec.key} spec={spec} graph={graph} value={values[spec.key]} />
          ))}

          {issues.length > 0 && (
            <ul className="issue-list" aria-label="Điều kiện chạy">
              {issues.map((i, k) => (
                <li key={k} className={`issue issue--${i.severity}`}>
                  {i.message}
                  {i.hint && <span className="issue-hint">{i.hint}</span>}
                </li>
              ))}
            </ul>
          )}

          <button type="submit" className="primary" disabled={blocked || status.loading}>
            {status.loading ? 'Đang chạy...' : `Chạy ${info.name}`}
          </button>
          {status.error && (
            <p className="field-error" role="alert">
              {status.error}
            </p>
          )}
        </form>

        {shown && (
          <section className="algo-result" aria-label="Kết quả" aria-live="polite">
            {stale && (
              <p className="notice">Đồ thị hoặc tham số đã đổi sau lần chạy này. Bấm chạy lại để cập nhật.</p>
            )}
            {shown.source && <SourceBadge source={shown.source} ms={shown.ms ?? 0} />}
            {!stale && !playing && (
              <button type="button" className="secondary play-button" onClick={api.getState().openPlayer}>
                ▶ Xem từng bước ({stepEnds(shown.events).length - 1} bước)
              </button>
            )}
            {!playing && <ResultSummary run={shown} />}
          </section>
        )}

        <AlgorithmTabs kind={info.kind(graph, values)} run={shown} />
      </div>
    </aside>
  )
}
