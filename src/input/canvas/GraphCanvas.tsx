// Cách nhập 2.1: vẽ trực tiếp trên canvas.
import { useEffect, useId, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { algorithmInfo, resolveParams } from '../../algorithms/registry.ts'
import { analyzeGraph } from '../../core/analysis.ts'
import { formatNumber } from '../../core/formats/shared.ts'
import {
  addEdge,
  addNode,
  findNode,
  labelProblem,
  moveNode,
  nextEdgeId,
  setWeighted,
  updateEdge,
  updateNode,
} from '../../core/operations.ts'
import { GraphError, type EdgeId, type Graph, type NodeId } from '../../core/types.ts'
import { useGraph, useGraphStore, useGraphStoreApi } from '../../store/hooks.ts'
import { edgeCurvatures, edgeGeometry, loopGeometry, NODE_RADIUS, type Point } from '../../viz/geometry.ts'
import { CanvasToolbar } from './CanvasToolbar.tsx'

type Drag =
  | {
      kind: 'move'
      id: NodeId
      offX: number
      offY: number
      x: number
      y: number
      sx: number
      sy: number
      moved: boolean
    }
  | { kind: 'edge'; from: NodeId; x: number; y: number }
  | { kind: 'pan'; sx: number; sy: number; vx: number; vy: number; moved: boolean }

interface Editing {
  kind: 'node' | 'edge'
  id: string
  value: string
  error?: string
}

interface View {
  x: number
  y: number
  k: number
}

const AUTO_FIT = new Set(['storage', 'import', 'generator'])
const r1 = (v: number) => Math.round(v * 10) / 10

function fitView(g: Graph, w: number, h: number): View {
  if (g.nodes.length === 0 || w === 0 || h === 0) return { x: 0, y: 0, k: 1 }
  const xs = g.nodes.map((n) => n.x ?? 0)
  const ys = g.nodes.map((n) => n.y ?? 0)
  const pad = 70
  const minX = Math.min(...xs) - pad
  const minY = Math.min(...ys) - pad
  const k = Math.min(1.6, w / (Math.max(...xs) + pad - minX), h / (Math.max(...ys) + pad - minY))
  const cx = (minX + Math.max(...xs) + pad) / 2
  const cy = (minY + Math.max(...ys) + pad) / 2
  return { x: w / 2 - cx * k, y: h / 2 - cy * k, k }
}

export function GraphCanvas() {
  const graph = useGraph()
  const selection = useGraphStore((s) => s.selection)
  const tool = useGraphStore((s) => s.tool)
  const lastEdit = useGraphStore((s) => s.lastEdit)
  const picking = useGraphStore((s) => s.picking)
  const algorithm = useGraphStore((s) => s.algorithm)
  const algoParams = useGraphStore((s) => s.params[s.algorithm])
  const api = useGraphStoreApi()
  const markerId = useId()

  const svgRef = useRef<SVGSVGElement>(null)
  const [size, setSize] = useState({ w: 0, h: 0 })
  const [view, setView] = useState<View>({ x: 0, y: 0, k: 1 })
  const [drag, setDrag] = useState<Drag | null>(null)
  const [pendingFrom, setPendingFrom] = useState<NodeId | null>(null)
  const [editing, setEditing] = useState<Editing | null>(null)
  const pending = tool === 'connect' ? pendingFrom : null

  useEffect(() => {
    const el = svgRef.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(([entry]) =>
      setSize({ w: entry.contentRect.width, h: entry.contentRect.height }),
    )
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // Vừa khung khi mở trang, khi đổi kích thước, khi import hoặc sinh đồ thị mới.
  // Điều chỉnh state ngay khi render (không dùng effect) khi khóa thay đổi.
  const fitKey = `${AUTO_FIT.has(lastEdit.source) ? lastEdit.revision : -1}:${size.w}x${size.h}`
  const [fittedKey, setFittedKey] = useState('')
  if (fittedKey !== fitKey) {
    setFittedKey(fitKey)
    setView(fitView(graph, size.w, size.h))
  }

  // Lăn chuột để phóng to/thu nhỏ quanh con trỏ. React gắn wheel ở chế độ passive nên phải tự gắn.
  useEffect(() => {
    const el = svgRef.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const rect = el.getBoundingClientRect()
      const px = e.clientX - rect.left
      const py = e.clientY - rect.top
      setView((v) => {
        const k = Math.max(0.2, Math.min(4, v.k * Math.exp(-e.deltaY * 0.0015)))
        return { k, x: px - ((px - v.x) * k) / v.k, y: py - ((py - v.y) * k) / v.k }
      })
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [])

  const curvatures = useMemo(() => edgeCurvatures(graph), [graph])
  // Nhãn nhỏ trên đỉnh đang được chọn làm tham số thuật toán ("nguồn", "s", "t"...).
  const info = algorithmInfo(algorithm)
  const pickSpec = info.params.find((p) => p.key === picking)
  const nodeTags = useMemo(() => {
    const spec = algorithmInfo(algorithm)
    const values = resolveParams(spec, graph, algoParams)
    const tags = new Map<NodeId, string[]>()
    for (const p of spec.params) {
      const v = values[p.key]
      if (p.kind === 'node' && v !== undefined) tags.set(v, [...(tags.get(v) ?? []), p.tag])
    }
    return tags
  }, [algorithm, graph, algoParams])
  const warnings = useMemo(() => analyzeGraph(graph), [graph])
  const selectedNodes = new Set(selection.nodeIds)
  const selectedEdges = new Set(selection.edgeIds)

  const toWorld = (e: { clientX: number; clientY: number }): Point => {
    const rect = svgRef.current!.getBoundingClientRect()
    return { x: (e.clientX - rect.left - view.x) / view.k, y: (e.clientY - rect.top - view.y) / view.k }
  }
  const toScreen = (p: Point): Point => ({ x: p.x * view.k + view.x, y: p.y * view.k + view.y })
  const pos = (id: NodeId): Point => {
    if (drag?.kind === 'move' && drag.id === id) return { x: drag.x, y: drag.y }
    const n = findNode(graph, id)
    return { x: n?.x ?? 0, y: n?.y ?? 0 }
  }
  const hitNode = (p: Point) =>
    graph.nodes.find((n) => Math.hypot((n.x ?? 0) - p.x, (n.y ?? 0) - p.y) <= NODE_RADIUS + 4)

  const toggleSelect = (kind: 'nodeIds' | 'edgeIds', id: string, additive: boolean) => {
    const current = api.getState().selection
    if (!additive) {
      api
        .getState()
        .select({ nodeIds: kind === 'nodeIds' ? [id] : [], edgeIds: kind === 'edgeIds' ? [id] : [] })
      return
    }
    const list = current[kind]
    api.getState().select({ [kind]: list.includes(id) ? list.filter((x) => x !== id) : [...list, id] })
  }

  const createEdge = (from: NodeId, to: NodeId) => {
    const id = nextEdgeId(graph)
    const ok = api
      .getState()
      .commit((g) => addEdge(g, from, to, g.weighted ? { weight: 1 } : {}), 'canvas', { action: 'add-edge' })
    // Đồ thị có trọng số: mở ngay ô nhập trọng số cho cạnh vừa nối.
    if (ok && graph.weighted) setEditing({ kind: 'edge', id, value: '1' })
  }

  const capture = (e: ReactPointerEvent) => svgRef.current?.setPointerCapture?.(e.pointerId)

  const onBackgroundDown = (e: ReactPointerEvent) => {
    if (e.button !== 0) return
    capture(e)
    setDrag({ kind: 'pan', sx: e.clientX, sy: e.clientY, vx: view.x, vy: view.y, moved: false })
  }

  const onNodeDown = (e: ReactPointerEvent, id: NodeId) => {
    if (e.button !== 0) return
    e.stopPropagation()
    if (picking) {
      api.getState().setParam(picking, id)
      api.getState().setPicking(null)
      return
    }
    capture(e)
    const p = toWorld(e)
    if (tool === 'connect' || e.shiftKey) {
      setDrag({ kind: 'edge', from: id, ...p })
      return
    }
    const n = pos(id)
    setDrag({
      kind: 'move',
      id,
      offX: p.x - n.x,
      offY: p.y - n.y,
      x: n.x,
      y: n.y,
      sx: e.clientX,
      sy: e.clientY,
      moved: false,
    })
  }

  const onPointerMove = (e: ReactPointerEvent) => {
    if (!drag) return
    if (drag.kind === 'move') {
      const p = toWorld(e)
      const moved = drag.moved || Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 3
      setDrag({ ...drag, x: p.x - drag.offX, y: p.y - drag.offY, moved })
    } else if (drag.kind === 'edge') {
      setDrag({ ...drag, ...toWorld(e) })
    } else {
      const moved = drag.moved || Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 3
      setView((v) => ({ ...v, x: drag.vx + e.clientX - drag.sx, y: drag.vy + e.clientY - drag.sy }))
      if (moved !== drag.moved) setDrag({ ...drag, moved })
    }
  }

  const onPointerUp = (e: ReactPointerEvent) => {
    const d = drag
    setDrag(null)
    if (!d) return
    if (d.kind === 'move') {
      if (d.moved) {
        api.getState().commit((g) => moveNode(g, d.id, r1(d.x), r1(d.y)), 'canvas', { action: 'move-node' })
      } else toggleSelect('nodeIds', d.id, e.shiftKey || e.ctrlKey || e.metaKey)
    } else if (d.kind === 'edge') {
      const target = hitNode(toWorld(e))
      if (target && target.id !== d.from) {
        createEdge(d.from, target.id)
        setPendingFrom(null)
      } else if (target) {
        // Bấm (không kéo): chọn đỉnh đầu, bấm đỉnh thứ hai để nối. Hợp với màn hình cảm ứng.
        if (pending && pending !== d.from) {
          createEdge(pending, d.from)
          setPendingFrom(null)
        } else setPendingFrom(pending === d.from ? null : d.from)
      }
    } else if (!d.moved) {
      api.getState().clearSelection()
      setPendingFrom(null)
    }
  }

  const editNode = (id: NodeId) => {
    const n = findNode(graph, id)
    if (n) setEditing({ kind: 'node', id, value: n.label })
  }

  const onBackgroundDoubleClick = (e: React.MouseEvent) => {
    const p = toWorld(e)
    // Nhấn vào đỉnh thì svg giữ con trỏ (pointer capture) để kéo, nên trình duyệt gửi dblclick
    // cho svg chứ không cho đỉnh. Phải tự kiểm tra xem có bấm trúng đỉnh không.
    const hit = hitNode(p)
    if (hit) return editNode(hit.id)
    api.getState().commit((g) => addNode(g, { x: r1(p.x), y: r1(p.y) }), 'canvas', { action: 'add-node' })
  }

  const saveEditing = () => {
    if (!editing) return
    const { kind, id, value } = editing
    try {
      if (kind === 'node') {
        const label = value.trim()
        const problem = labelProblem(label)
        if (problem) return setEditing({ ...editing, error: problem })
        api.getState().commit((g) => updateNode(g, id, { label }), 'canvas', { action: 'rename-node' })
      } else {
        const weight = Number(value.replace(',', '.'))
        if (value.trim() === '' || !Number.isFinite(weight)) {
          return setEditing({ ...editing, error: 'Trọng số phải là số' })
        }
        api.getState().commit((g) => setWeighted(updateEdge(g, id as EdgeId, { weight }), true), 'canvas', {
          action: 'edit-weight',
        })
      }
      setEditing(null)
    } catch (err) {
      if (err instanceof GraphError) setEditing({ ...editing, error: err.message })
      else throw err
    }
  }

  const editorAnchor = (() => {
    if (!editing) return null
    if (editing.kind === 'node') return toScreen(pos(editing.id))
    const edge = graph.edges.find((x) => x.id === editing.id)
    if (!edge) return null
    const shape =
      edge.from === edge.to
        ? loopGeometry(pos(edge.from), curvatures.get(edge.id) ?? 0)
        : edgeGeometry(pos(edge.from), pos(edge.to), {
            directed: graph.directed,
            curve: curvatures.get(edge.id) ?? 0,
          })
    return toScreen(shape.label)
  })()

  const hint = pickSpec
    ? `Bấm vào một đỉnh để chọn làm ${pickSpec.label.toLowerCase()}. Nhấn Esc để hủy.`
    : tool === 'connect'
      ? pending
        ? `Bấm đỉnh thứ hai để nối với ${findNode(graph, pending)?.label}. Bấm lại ${findNode(graph, pending)?.label} để hủy.`
        : 'Kéo từ đỉnh này sang đỉnh khác để nối cạnh, hoặc bấm lần lượt hai đỉnh.'
      : 'Bấm đúp vào chỗ trống để thêm đỉnh. Kéo đỉnh để di chuyển, giữ Shift khi kéo để nối cạnh. Bấm đúp vào đỉnh hoặc trọng số để sửa.'

  return (
    <>
      <CanvasToolbar onFit={() => setView(fitView(graph, size.w, size.h))} />
      <svg
        ref={svgRef}
        className={`canvas-svg canvas-svg--${picking ? 'picking' : tool}${drag?.kind === 'pan' && drag.moved ? ' is-panning' : ''}`}
        role="application"
        aria-label={`Canvas đồ thị, ${graph.nodes.length} đỉnh, ${graph.edges.length} cạnh`}
        onPointerDown={onBackgroundDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={() => setDrag(null)}
        onDoubleClick={onBackgroundDoubleClick}
      >
        <defs>
          <marker
            id={markerId}
            viewBox="0 0 10 10"
            refX="1"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto"
          >
            <path className="arrow-head" d="M0 0L10 5L0 10z" />
          </marker>
        </defs>
        <g transform={`translate(${r1(view.x)} ${r1(view.y)}) scale(${view.k})`}>
          {graph.edges.map((edge) => {
            const curve = curvatures.get(edge.id) ?? 0
            const shape =
              edge.from === edge.to
                ? loopGeometry(pos(edge.from), curve)
                : edgeGeometry(pos(edge.from), pos(edge.to), { directed: graph.directed, curve })
            const selected = selectedEdges.has(edge.id)
            const openEditor = (e: React.MouseEvent) => {
              e.stopPropagation()
              setEditing({ kind: 'edge', id: edge.id, value: formatNumber(edge.weight ?? 1) })
            }
            return (
              <g key={edge.id} className={selected ? 'edge-group is-selected' : 'edge-group'}>
                <path
                  className="edge-hit"
                  d={shape.d}
                  onPointerDown={(e) => {
                    e.stopPropagation()
                    toggleSelect('edgeIds', edge.id, e.shiftKey || e.ctrlKey || e.metaKey)
                  }}
                  onDoubleClick={openEditor}
                />
                <path
                  className="edge"
                  d={shape.d}
                  markerEnd={graph.directed ? `url(#${markerId})` : undefined}
                />
                {graph.weighted && (
                  <text
                    className="edge-label"
                    x={shape.label.x}
                    y={shape.label.y}
                    onPointerDown={(e) => e.stopPropagation()}
                    onDoubleClick={openEditor}
                  >
                    {formatNumber(edge.weight ?? 1)}
                  </text>
                )}
              </g>
            )
          })}

          {drag?.kind === 'edge' && (
            <line
              className="edge-preview"
              x1={pos(drag.from).x}
              y1={pos(drag.from).y}
              x2={drag.x}
              y2={drag.y}
            />
          )}

          {graph.nodes.map((n) => {
            const p = pos(n.id)
            const cls = ['node']
            if (selectedNodes.has(n.id)) cls.push('is-selected')
            if (pending === n.id) cls.push('is-pending')
            return (
              <g
                key={n.id}
                className={cls.join(' ')}
                onPointerDown={(e) => onNodeDown(e, n.id)}
                onDoubleClick={(e) => {
                  e.stopPropagation()
                  editNode(n.id)
                }}
              >
                <circle cx={p.x} cy={p.y} r={NODE_RADIUS} />
                <text x={p.x} y={p.y}>
                  {n.label}
                </text>
                {nodeTags.has(n.id) && (
                  <text className="node-tag" x={p.x} y={p.y - NODE_RADIUS - 8}>
                    {nodeTags.get(n.id)!.join(' · ')}
                  </text>
                )}
              </g>
            )
          })}
        </g>
      </svg>

      {graph.nodes.length === 0 && (
        <p className="canvas-empty">
          Bấm đúp vào chỗ trống để thêm đỉnh đầu tiên, hoặc chọn một cách nhập ở cột bên trái.
        </p>
      )}

      {editing && editorAnchor && (
        <div className="inline-editor" style={{ left: editorAnchor.x, top: editorAnchor.y }}>
          <input
            autoFocus
            aria-label={editing.kind === 'node' ? 'Tên đỉnh' : 'Trọng số cạnh'}
            inputMode={editing.kind === 'edge' ? 'decimal' : 'text'}
            value={editing.value}
            aria-invalid={editing.error ? true : undefined}
            onChange={(e) => setEditing({ ...editing, value: e.target.value, error: undefined })}
            onFocus={(e) => e.target.select()}
            onKeyDown={(e) => {
              if (e.key === 'Enter') saveEditing()
              if (e.key === 'Escape') setEditing(null)
            }}
            onBlur={saveEditing}
          />
          {editing.error && <p role="alert">{editing.error}</p>}
        </div>
      )}

      <div className="canvas-footer">
        <p className="canvas-hint">{hint}</p>
        {warnings.length > 0 && (
          <ul className="canvas-warnings" aria-label="Cảnh báo về đồ thị">
            {warnings.map((w) => (
              <li key={w.kind}>{w.message}</li>
            ))}
          </ul>
        )}
      </div>
    </>
  )
}
