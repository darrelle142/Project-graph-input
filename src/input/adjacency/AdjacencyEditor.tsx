// Cách nhập 2.4: mỗi đỉnh một dòng, thêm đỉnh kề bằng ô có gợi ý tên.
import { useId, useState } from 'react'
import { adjacency } from '../../core/analysis.ts'
import { formatNumber } from '../../core/formats/shared.ts'
import {
  addEdge,
  addNode,
  findNodeByLabel,
  labelProblem,
  removeEdge,
  removeNode,
  setWeighted,
  updateEdge,
} from '../../core/operations.ts'
import { GraphError, type Graph, type NodeId } from '../../core/types.ts'
import { useGraph, useGraphStoreApi } from '../../store/hooks.ts'
import { parseNeighborInput } from './parseNeighbors.ts'

function NeighborInput({ from, fromLabel, listId }: { from: NodeId; fromLabel: string; listId: string }) {
  const api = useGraphStoreApi()
  const graph = useGraph()
  const [value, setValue] = useState('')
  const [error, setError] = useState<string | null>(null)
  const parsed = parseNeighborInput(value)
  const newLabels = parsed.items.map((i) => i.label).filter((l) => !findNodeByLabel(graph, l))

  const submit = () => {
    if (parsed.error) return setError(parsed.error)
    if (parsed.items.length === 0) return
    try {
      api.getState().commit(
        (g) => {
          let out: Graph = g
          for (const item of parsed.items) {
            if (!findNodeByLabel(out, item.label)) out = addNode(out, { label: item.label })
            const to = findNodeByLabel(out, item.label)!.id
            if (item.weight !== undefined) out = setWeighted(out, true)
            out = addEdge(out, from, to, out.weighted ? { weight: item.weight ?? 1 } : {})
          }
          return out
        },
        'adjacency',
        { action: 'add-neighbors' },
      )
      setValue('')
      setError(null)
    } catch (err) {
      if (err instanceof GraphError) setError(err.message)
      else throw err
    }
  }

  return (
    <div className="neighbor-input">
      <input
        type="text"
        list={listId}
        value={value}
        aria-label={`Thêm đỉnh kề cho ${fromLabel}`}
        aria-invalid={error ? true : undefined}
        placeholder={graph.weighted ? 'Thêm đỉnh kề, ví dụ C 5' : 'Thêm đỉnh kề, ví dụ C'}
        onChange={(e) => {
          setValue(e.target.value)
          setError(null)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault()
            submit()
          }
        }}
      />
      {error ? (
        <p className="field-error" role="alert">
          {error}
        </p>
      ) : (
        !parsed.error &&
        newLabels.length > 0 && <p className="hint">Nhấn Enter để tạo đỉnh mới: {newLabels.join(', ')}</p>
      )}
    </div>
  )
}

export function AdjacencyEditor() {
  const graph = useGraph()
  const api = useGraphStoreApi()
  const listId = useId()
  const [newLabel, setNewLabel] = useState('')
  const [newError, setNewError] = useState<string | null>(null)
  const adj = adjacency(graph)
  const label = new Map(graph.nodes.map((n) => [n.id, n.label]))
  const arrow = graph.directed ? '→' : '–'

  const addNewNode = () => {
    const name = newLabel.trim()
    const problem = name ? labelProblem(name) : null
    if (problem) return setNewError(problem)
    if (name && findNodeByLabel(graph, name)) return setNewError(`Đỉnh "${name}" đã có`)
    api.getState().commit((g) => addNode(g, name ? { label: name } : {}), 'adjacency', { action: 'add-node' })
    setNewLabel('')
    setNewError(null)
  }

  return (
    <div className="adjacency-editor">
      <p className="hint">
        {graph.directed
          ? 'Mỗi dòng liệt kê các đỉnh mà đỉnh đó đi tới.'
          : 'Cạnh vô hướng hiện ở cả hai đỉnh.'}{' '}
        Gõ nhiều đỉnh cùng lúc bằng dấu phẩy: C 5, D 2.
      </p>
      <datalist id={listId}>
        {graph.nodes.map((n) => (
          <option key={n.id} value={n.label} />
        ))}
      </datalist>
      <ul className="adjacency-list">
        {graph.nodes.map((node) => (
          <li key={node.id}>
            <div className="adjacency-head">
              <strong>{node.label}</strong>
              <button
                type="button"
                className="row-remove"
                aria-label={`Xóa đỉnh ${node.label}`}
                onClick={() =>
                  api.getState().commit((g) => removeNode(g, node.id), 'adjacency', { action: 'remove-node' })
                }
              >
                ×
              </button>
            </div>
            <ul className="chips">
              {adj.get(node.id)!.map(({ to, edge }) => (
                <li key={edge.id} className="chip">
                  <span>{label.get(to)}</span>
                  {graph.weighted && (
                    <input
                      key={formatNumber(edge.weight ?? 1)}
                      type="text"
                      inputMode="decimal"
                      className="chip-weight"
                      aria-label={`Trọng số cạnh ${node.label}${arrow}${label.get(to)}`}
                      defaultValue={formatNumber(edge.weight ?? 1)}
                      onFocus={(e) => e.target.select()}
                      onBlur={(e) => {
                        const w = Number(e.target.value.replace(',', '.'))
                        if (e.target.value.trim() === '' || !Number.isFinite(w)) {
                          e.target.value = formatNumber(edge.weight ?? 1)
                          return
                        }
                        if (w !== (edge.weight ?? 1)) {
                          api.getState().commit((g) => updateEdge(g, edge.id, { weight: w }), 'adjacency', {
                            action: 'edit-weight',
                          })
                        }
                      }}
                      onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
                    />
                  )}
                  <button
                    type="button"
                    aria-label={`Xóa cạnh ${node.label}${arrow}${label.get(to)}`}
                    onClick={() =>
                      api
                        .getState()
                        .commit((g) => removeEdge(g, edge.id), 'adjacency', { action: 'remove-edge' })
                    }
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
            <NeighborInput from={node.id} fromLabel={node.label} listId={listId} />
          </li>
        ))}
      </ul>
      <div className="add-node-row">
        <input
          type="text"
          value={newLabel}
          aria-label="Tên đỉnh mới"
          aria-invalid={newError ? true : undefined}
          placeholder="Tên đỉnh mới (để trống: tự đặt)"
          onChange={(e) => {
            setNewLabel(e.target.value)
            setNewError(null)
          }}
          onKeyDown={(e) => e.key === 'Enter' && addNewNode()}
        />
        <button type="button" className="secondary" onClick={addNewNode}>
          Thêm đỉnh
        </button>
      </div>
      {newError && (
        <p className="field-error" role="alert">
          {newError}
        </p>
      )}
    </div>
  )
}
