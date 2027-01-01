// Cách nhập 2.1: vẽ trực tiếp trên canvas.
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from 'react'
import { algorithmInfo, resolveParams } from '../../algorithms/registry.ts'
import { analyzeGraph, graphSummary } from '../../core/analysis.ts'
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
import { PlayerBar } from '../../player/PlayerBar.tsx'
import { ResidualView } from '../../player/ResidualView.tsx'
import { usePlayerFrame } from '../../player/usePlayerFrame.ts'
import { useGraph, useGraphStore, useGraphStoreApi } from '../../store/hooks.ts'
import { ToolButton } from '../../ui/ToolButton.tsx'
import { ArrowMarker } from '../../viz/ArrowMarker.tsx'
import { edgeCurvatures, edgeGeometry, loopGeometry, NODE_RADIUS, type Point } from '../../viz/geometry.ts'
import { buildOverlay } from '../../viz/overlay.ts'
import { CanvasToolbar } from './CanvasToolbar.tsx'
import { Welcome } from './Welcome.tsx'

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

/** Phóng to/thu nhỏ, giữ nguyên điểm (px, py) trên màn hình. */
function zoomAt(v: View, px: number, py: number, factor: number): View {
  const k = Math.max(0.2, Math.min(4, v.k * factor))
  return { k, x: px - ((px - v.x) * k) / v.k, y: py - ((py - v.y) * k) / v.k }
}

export function GraphCanvas({ onImport }: { onImport: () => void }) {
  const graph = useGraph()
  const selection = useGraphStore((s) => s.selection)
  const tool = useGraphStore((s) => s.tool)
  const lastEdit = useGraphStore((s) => s.lastEdit)
  const picking = useGraphStore((s) => s.picking)
  const algorithm = useGraphStore((s) => s.algorithm)
  const algorithmOpen = useGraphStore((s) => s.algorithmOpen)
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
  // Điều chỉnh state ngay khi render (không dùng effect) khi một trong hai thứ đó thay đổi.
  const [fitted, setFitted] = useState({ revision: -1, size })
  const loaded = AUTO_FIT.has(lastEdit.source) && lastEdit.revision !== fitted.revision
  if (loaded || size !== fitted.size) {
    setFitted({ revision: lastEdit.revision, size })
    setView(fitView(graph, size.w, size.h))
  }

  // Lăn chuột để phóng to/thu nhỏ quanh con trỏ. React gắn wheel ở chế độ passive nên phải tự gắn.
  useEffect(() => {
    const el = svgRef.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const rect = el.getBoundingClientRect()
      setView((v) => zoomAt(v, e.clientX - rect.left, e.clientY - rect.top, Math.exp(-e.deltaY * 0.0015)))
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
    if (!algorithmOpen) return tags
    for (const p of spec.params) {
      const v = values[p.key]
      if (p.kind === 'node' && v !== undefined) tags.set(v, [...(tags.get(v) ?? []), p.tag])
    }
    return tags
  }, [algorithm, algorithmOpen, graph, algoParams])
  const warnings = useMemo(() => analyzeGraph(graph), [graph])

  // Trình phát đang mở: tô canvas theo trạng thái thuật toán ở bước hiện tại.
  const { run, frame } = usePlayerFrame() ?? {}
  const overlay = useMemo(
    () => (run && frame ? buildOverlay(run.graph, run.result, frame) : null),
    [run, frame],
  )
  const [showResidual, setShowResidual] = useState(true)
  const flowResult = run?.result.kind === 'max-flow' ? run.result : null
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
    const ok = api.getState().commit((g) => addEdge(g, from, to, g.weighted ? { weight: 1 } : {}), 'canvas')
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
        api.getState().commit((g) => moveNode(g, d.id, r1(d.x), r1(d.y)), 'canvas')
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
    api.getState().commit((g) => addNode(g, { x: r1(p.x), y: r1(p.y) }), 'canvas')
  }

  const saveEditing = () => {
    if (!editing) return
    const { kind, id, value } = editing
    try {
      if (kind === 'node') {
        const label = value.trim()
        const problem = labelProblem(label)
        if (problem) return setEditing({ ...editing, error: problem })
        api.getState().commit((g) => updateNode(g, id, { label }), 'canvas')
      } else {
        const weight = Number(value.replace(',', '.'))
        if (value.trim() === '' || !Number.isFinite(weight)) {
          return setEditing({ ...editing, error: 'Trọng số phải là số' })
        }
        api.getState().commit((g) => setWeighted(updateEdge(g, id as EdgeId, { weight }), true), 'canvas')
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

  const transform = `translate(${r1(view.x)} ${r1(view.y)}) scale(${view.k})`
  const split = showResidual && flowResult && frame && overlay

  const fit = () => setView(fitView(graph, size.w, size.h))
  const zoom = (factor: number) => setView((v) => zoomAt(v, size.w / 2, size.h / 2, factor))
  const empty = graph.nodes.length === 0

  return (
    <>
      <CanvasToolbar onFit={fit} />
      <div className={frame ? 'canvas-panes is-playing' : 'canvas-panes'}>
        <div className="canvas-pane">
          {split && <h2 className="pane-title">Luồng / khả năng của mỗi cạnh</h2>}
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
              <ArrowMarker id={markerId} />
            </defs>
            <g transform={transform}>
              {graph.edges.map((edge) => {
                const curve = curvatures.get(edge.id) ?? 0
                const shape =
                  edge.from === edge.to
                    ? loopGeometry(pos(edge.from), curve)
                    : edgeGeometry(pos(edge.from), pos(edge.to), { directed: graph.directed, curve })
                const selected = selectedEdges.has(edge.id)
                const look = overlay?.edges.get(edge.id)
                const cls = ['edge-group', ...(look?.cls ?? [])]
                if (selected) cls.push('is-selected')
                const openEditor = (e: React.MouseEvent) => {
                  e.stopPropagation()
                  setEditing({ kind: 'edge', id: edge.id, value: formatNumber(edge.weight ?? 1) })
                }
                return (
                  <g key={edge.id} className={cls.join(' ')}>
                    <path
                      className="edge-hit"
                      d={shape.d}
                      onPointerDown={(e) => {
                        e.stopPropagation()
                        toggleSelect('edgeIds', edge.id, e.shiftKey || e.ctrlKey || e.metaKey)
                      }}
                      onDoubleClick={openEditor}
                    />
                    {look?.pipe && <path className="pipe" d={shape.d} strokeWidth={look.pipe.width} />}
                    {look?.pipe && look.pipe.fill > 0 && (
                      <path className="water" d={shape.d} strokeWidth={look.pipe.width * look.pipe.fill} />
                    )}
                    <path
                      className="edge"
                      d={shape.d}
                      markerEnd={graph.directed ? `url(#${markerId})` : undefined}
                    />
                    {(graph.weighted || look?.label) && (
                      <text
                        className="edge-label"
                        x={shape.label.x}
                        y={shape.label.y}
                        onPointerDown={(e) => e.stopPropagation()}
                        onDoubleClick={openEditor}
                      >
                        {look?.label ?? formatNumber(edge.weight ?? 1)}
                      </text>
                    )}
                  </g>
                )
              })}

              {overlay?.flows.map(({ edge: id, from }, k) => {
                const edge = graph.edges.find((e) => e.id === id)
                if (!edge || edge.from === edge.to) return null
                const back = from !== edge.from
                const curve = curvatures.get(id) ?? 0
                const shape = edgeGeometry(pos(from), pos(back ? edge.from : edge.to), {
                  directed: false,
                  curve: back ? -curve : curve,
                })
                return <path key={`${id}-${k}`} className="flow-path" d={shape.d} />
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
                const look = overlay?.nodes.get(n.id)
                if (look) cls.push(...look.cls)
                return (
                  <g
                    key={n.id}
                    className={cls.join(' ')}
                    style={{ '--heat': look?.heat, '--fill': look?.fill } as CSSProperties}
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
                    {look?.badge !== undefined && (
                      <text key={look.badge} className="node-badge" x={p.x} y={p.y + NODE_RADIUS + 14}>
                        {look.badge}
                      </text>
                    )}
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

          {empty && (
            <Welcome
              onDraw={() => {
                const x = r1((size.w / 2 - view.x) / view.k)
                const y = r1((size.h / 2 - view.y) / view.k)
                api.getState().commit((g) => addNode(g, { x, y }), 'canvas')
              }}
              onImport={onImport}
            />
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
        </div>
        {split && (
          <ResidualView
            graph={graph}
            result={flowResult}
            frame={frame}
            overlay={overlay}
            pos={pos}
            transform={transform}
          />
        )}
      </div>

      <div className="tool-group zoom" role="group" aria-label="Thu phóng">
        <ToolButton icon="minus" label="Thu nhỏ" onClick={() => zoom(1 / 1.25)} />
        <button type="button" className="zoom-level" data-tip="Về 100%" onClick={() => zoom(1 / view.k)}>
          {Math.round(view.k * 100)}%
        </button>
        <ToolButton icon="plus" label="Phóng to" onClick={() => zoom(1.25)} />
        <span className="tool-divider" />
        <ToolButton icon="fit" label="Vừa khung" onClick={fit} />
      </div>
      <div className="canvas-footer">
        {frame ? (
          <PlayerBar>
            {flowResult && (
              <button type="button" className="topbar-button" onClick={() => setShowResidual(!showResidual)}>
                {showResidual ? 'Ẩn đồ thị dư' : 'Hiện đồ thị dư'}
              </button>
            )}
          </PlayerBar>
        ) : (
          <p className="canvas-hint">{!empty && hint}</p>
        )}
        {!frame && !empty && (
          <div className="canvas-info">
            {warnings.length > 0 && (
              <ul className="canvas-warnings" aria-label="Cảnh báo về đồ thị">
                {warnings.map((w) => (
                  <li key={w.kind}>{w.message}</li>
                ))}
              </ul>
            )}
            <p className="graph-status">{graphSummary(graph)}</p>
          </div>
        )}
      </div>
    </>
  )
}
