// Canvas tạm: vẽ đồ thị từ lõi `core/`. Chặng 2 sẽ thay bằng canvas sửa được.
import type { Graph } from '../core/types.ts'

export function SampleGraph({ graph, highlight }: { graph: Graph; highlight?: string }) {
  const byId = new Map(graph.nodes.map((n) => [n.id, n]))
  return (
    <svg viewBox="0 0 800 440" role="img" aria-label={`Đồ thị gồm ${graph.nodes.length} đỉnh`}>
      {graph.edges.map((e) => {
        const a = byId.get(e.from)!
        const b = byId.get(e.to)!
        const ax = a.x ?? 0
        const ay = a.y ?? 0
        const bx = b.x ?? 0
        const by = b.y ?? 0
        return (
          <g key={e.id}>
            <line className="edge" x1={ax} y1={ay} x2={bx} y2={by} />
            {graph.weighted && (
              <text className="edge-label" x={(ax + bx) / 2} y={(ay + by) / 2 - 8} textAnchor="middle">
                {e.weight ?? 1}
              </text>
            )}
          </g>
        )
      })}
      {graph.nodes.map((n) => (
        <g key={n.id} className={n.label === highlight ? 'node node--highlight' : 'node'}>
          {n.label === highlight && (
            <rect className="marker" x={(n.x ?? 0) - 30} y={(n.y ?? 0) - 12} width={60} height={24} rx={4} />
          )}
          <circle cx={n.x} cy={n.y} r={20} />
          <text x={n.x} y={n.y}>
            {n.label}
          </text>
        </g>
      ))}
    </svg>
  )
}
