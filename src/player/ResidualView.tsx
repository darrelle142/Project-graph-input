// Khung đồ thị dư, chỉ để xem. Dùng chung vị trí đỉnh và phép phóng to với canvas chính.
import { useId, useMemo } from 'react'
import type { MaxFlowResult } from '../algorithms/maxFlow.ts'
import { num } from '../algorithms/trace.ts'
import type { Graph, NodeId } from '../core/types.ts'
import { ArrowMarker } from '../viz/ArrowMarker.tsx'
import { edgeCurvatures, edgeGeometry, NODE_RADIUS, type Point } from '../viz/geometry.ts'
import type { Overlay } from '../viz/overlay.ts'
import { arcId, residualArcs } from '../viz/residual.ts'
import type { Frame } from './steps.ts'

interface Props {
  graph: Graph
  result: MaxFlowResult
  frame: Frame
  overlay: Overlay
  pos: (id: NodeId) => Point
  transform: string
}

export function ResidualView({ graph, result, frame, overlay, pos, transform }: Props) {
  const markerId = useId()
  const arcs = useMemo(() => residualArcs(graph, result.capacity, frame.state.flow), [graph, result, frame])
  const curvatures = useMemo(() => edgeCurvatures({ ...graph, edges: arcs }), [graph, arcs])
  const path = new Set(
    frame.current.flatMap((e) => (e.type === 'path' ? e.path.map((a) => arcId(a.edge, a.forward)) : [])),
  )

  return (
    <section className="canvas-pane residual" aria-label="Đồ thị dư">
      <h2 className="pane-title">Đồ thị dư: còn đẩy thêm được bao nhiêu</h2>
      <svg className="canvas-svg" role="img" aria-label="Các cung còn khả năng dư">
        <defs>
          <ArrowMarker id={markerId} />
        </defs>
        <g transform={transform}>
          {arcs
            .filter((a) => a.left > 0)
            .map((a) => {
              const curve = curvatures.get(a.id) ?? 0
              const shape = edgeGeometry(pos(a.from), pos(a.to), { directed: true, curve })
              const cls = ['edge-group', a.forward ? 'is-forward' : 'is-backward']
              if (path.has(a.id)) cls.push('is-augment')
              return (
                <g key={a.id} className={cls.join(' ')}>
                  <path className="edge" d={shape.d} markerEnd={`url(#${markerId})`} />
                  <text className="edge-label" x={shape.label.x} y={shape.label.y}>
                    {num(a.left)}
                  </text>
                </g>
              )
            })}
          {graph.nodes.map((n) => {
            const p = pos(n.id)
            return (
              <g key={n.id} className={['node', ...(overlay.nodes.get(n.id)?.cls ?? [])].join(' ')}>
                <circle cx={p.x} cy={p.y} r={NODE_RADIUS} />
                <text x={p.x} y={p.y}>
                  {n.label}
                </text>
              </g>
            )
          })}
        </g>
      </svg>
    </section>
  )
}
