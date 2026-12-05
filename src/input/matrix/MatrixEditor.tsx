// Cách nhập 2.3: bảng ma trận kề. Vô hướng thì ô [i][j] và [j][i] là cùng một cạnh.
import { useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { formatNumber, NO_EDGE } from '../../core/formats/shared.ts'
import { addEdge, addNode, removeEdge, removeNode, updateEdge } from '../../core/operations.ts'
import type { EdgeId } from '../../core/types.ts'
import { useGraph, useGraphStoreApi } from '../../store/hooks.ts'

const LARGE = 20

export function MatrixEditor() {
  const graph = useGraph()
  const api = useGraphStoreApi()
  const tableRef = useRef<HTMLTableElement>(null)
  const [error, setError] = useState<{ cell: string; message: string } | null>(null)
  const n = graph.nodes.length

  const cells = useMemo(() => {
    const index = new Map(graph.nodes.map((node, i) => [node.id, i]))
    const map = new Map<string, EdgeId[]>()
    const push = (i: number, j: number, id: EdgeId) => {
      const key = `${i},${j}`
      map.set(key, [...(map.get(key) ?? []), id])
    }
    for (const e of graph.edges) {
      const i = index.get(e.from)!
      const j = index.get(e.to)!
      push(i, j, e.id)
      if (!graph.directed && i !== j) push(j, i, e.id)
    }
    return map
  }, [graph])
  const weightOf = new Map(graph.edges.map((e) => [e.id, e.weight ?? 1]))
  // Ma trận kề chỉ có một ô cho mỗi cặp đỉnh nên không biểu diễn được cạnh trùng.
  const multiCount = [...cells.entries()].filter(([key, ids]) => {
    const [i, j] = key.split(',').map(Number)
    return ids.length > 1 && (graph.directed || i <= j)
  }).length

  const setCell = (i: number, j: number, raw: string) => {
    const key = `${i},${j}`
    const v = raw.trim().replace(',', '.')
    const value = v === '' || NO_EDGE.has(v) ? null : Number(v)
    if (value !== null && !Number.isFinite(value)) {
      setError({ cell: key, message: `"${raw}" không phải là số. Nhập trọng số, hoặc 0 nếu không có cạnh.` })
      return
    }
    setError(null)
    const existing = cells.get(key) ?? []
    const from = graph.nodes[i].id
    const to = graph.nodes[j].id
    api.getState().commit(
      (g) => {
        if (value === null) return existing.reduce((acc, id) => removeEdge(acc, id), g)
        if (existing.length > 0) return g.weighted ? updateEdge(g, existing[0], { weight: value }) : g
        return addEdge(g, from, to, g.weighted ? { weight: value } : {})
      },
      'matrix',
      { action: value === null ? 'clear-cell' : 'set-cell' },
    )
  }

  const focusCell = (i: number, j: number) => {
    if (i < 0 || j < 0 || i >= n || j >= n) return
    tableRef.current?.querySelector<HTMLElement>(`[data-cell="${i},${j}"]`)?.focus()
  }

  const onKeyDown = (e: KeyboardEvent<HTMLElement>, i: number, j: number) => {
    const input = e.currentTarget instanceof HTMLInputElement ? e.currentTarget : null
    // Vừa focus thì cả ô được bôi đen: mũi tên trái/phải chuyển ô luôn.
    const len = input?.value.length ?? 0
    const allSelected = !!input && input.selectionStart === 0 && input.selectionEnd === len
    const atStart = !input || allSelected || (input.selectionStart === 0 && input.selectionEnd === 0)
    const atEnd = !input || allSelected || input.selectionStart === len
    const moves: Record<string, [number, number, boolean]> = {
      ArrowUp: [i - 1, j, true],
      ArrowDown: [i + 1, j, true],
      Enter: [i + 1, j, !!input],
      ArrowLeft: [i, j - 1, atStart],
      ArrowRight: [i, j + 1, atEnd],
    }
    const move = moves[e.key]
    if (!move || !move[2]) return
    e.preventDefault()
    focusCell(move[0], move[1])
  }

  if (n === 0) {
    return (
      <div className="matrix-editor">
        <p className="hint">Chưa có đỉnh. Thêm đỉnh đầu tiên để bắt đầu điền ma trận.</p>
        <button
          type="button"
          className="primary"
          onClick={() => api.getState().commit((g) => addNode(g), 'matrix')}
        >
          Thêm đỉnh
        </button>
      </div>
    )
  }

  return (
    <div className="matrix-editor">
      <p className="hint">
        {graph.weighted
          ? 'Gõ trọng số vào ô, để trống hoặc 0 nếu không có cạnh. Dùng phím mũi tên để di chuyển.'
          : 'Bấm vào ô (hoặc nhấn Space) để bật/tắt cạnh. Dùng phím mũi tên để di chuyển.'}
        {!graph.directed && ' Đồ thị vô hướng nên ô đối xứng qua đường chéo tự đổi theo.'}
      </p>
      {multiCount > 0 && (
        <p className="notice">
          Có {multiCount} cặp đỉnh nối bằng nhiều cạnh trùng (ô tô hồng, góc ghi ×số cạnh). Ma trận kề chỉ có
          một ô cho mỗi cặp nên ô chỉ hiện và sửa cạnh đầu tiên. Muốn sửa từng cạnh, dùng Danh sách kề hoặc
          Văn bản.
        </p>
      )}
      {n > LARGE && (
        <p className="notice">
          Ma trận có {n * n} ô. Với đồ thị lớn, nhập bằng văn bản hoặc danh sách kề sẽ nhanh hơn.
        </p>
      )}
      <div className="matrix-scroll">
        <table ref={tableRef} className="matrix">
          <thead>
            <tr>
              <th scope="col">
                <span className="visually-hidden">Từ \ tới</span>
              </th>
              {graph.nodes.map((node) => (
                <th key={node.id} scope="col">
                  {node.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {graph.nodes.map((row, i) => (
              <tr key={row.id}>
                <th scope="row">
                  <span>{row.label}</span>
                  <button
                    type="button"
                    className="row-remove"
                    aria-label={`Xóa đỉnh ${row.label}`}
                    onClick={() =>
                      api.getState().commit((g) => removeNode(g, row.id), 'matrix', { action: 'remove-node' })
                    }
                  >
                    ×
                  </button>
                </th>
                {graph.nodes.map((col, j) => {
                  const key = `${i},${j}`
                  const ids = cells.get(key) ?? []
                  const multi = ids.length > 1
                  const label = `Cạnh ${row.label} tới ${col.label}${multi ? `, ${ids.length} cạnh trùng` : ''}`
                  const cls =
                    [i === j && 'is-diagonal', multi && 'is-multi'].filter(Boolean).join(' ') || undefined
                  if (!graph.weighted) {
                    return (
                      <td key={col.id} className={cls}>
                        <button
                          type="button"
                          data-cell={key}
                          aria-label={label}
                          aria-pressed={ids.length > 0}
                          onClick={() => setCell(i, j, ids.length > 0 ? '' : '1')}
                          onKeyDown={(e) => onKeyDown(e, i, j)}
                        >
                          {ids.length > 0 ? ids.length : 0}
                        </button>
                      </td>
                    )
                  }
                  const shown = ids.length > 0 ? formatNumber(weightOf.get(ids[0])!) : ''
                  return (
                    <td key={col.id} className={cls}>
                      <input
                        key={`${shown}|${ids.length}`}
                        type="text"
                        inputMode="decimal"
                        data-cell={key}
                        aria-label={label}
                        aria-invalid={error?.cell === key ? true : undefined}
                        title={
                          multi
                            ? `${ids.length} cạnh trùng, trọng số: ${ids.map((id) => formatNumber(weightOf.get(id)!)).join(', ')}. Ô này chỉ sửa cạnh đầu tiên.`
                            : undefined
                        }
                        defaultValue={shown}
                        placeholder="·"
                        onFocus={(e) => e.target.select()}
                        onBlur={(e) => {
                          if (e.target.value.trim() !== shown) setCell(i, j, e.target.value)
                        }}
                        onKeyDown={(e) => onKeyDown(e, i, j)}
                      />
                      {multi && (
                        <span className="cell-multi" aria-hidden="true">
                          ×{ids.length}
                        </span>
                      )}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {error && (
        <p className="field-error" role="alert">
          {error.message}
        </p>
      )}
      <button
        type="button"
        className="secondary"
        onClick={() => api.getState().commit((g) => addNode(g), 'matrix', { action: 'add-node' })}
      >
        Thêm đỉnh
      </button>
    </div>
  )
}
