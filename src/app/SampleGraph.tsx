// Đồ thị tĩnh để giữ chỗ cho canvas đến khi có store ở chặng 1–2.
const NODES = [
  { id: 'A', x: 140, y: 180 },
  { id: 'B', x: 320, y: 100 },
  { id: 'C', x: 330, y: 300 },
  { id: 'D', x: 520, y: 180 },
  { id: 'E', x: 650, y: 330 },
]

const EDGES = [
  ['A', 'B', 4],
  ['A', 'C', 2],
  ['B', 'C', 1],
  ['B', 'D', 5],
  ['C', 'D', 8],
  ['D', 'E', 3],
] as const

const byId = new Map(NODES.map((n) => [n.id, n]))

export function SampleGraph() {
  return (
    <svg viewBox="0 0 800 440" role="img" aria-label="Đồ thị mẫu gồm 5 đỉnh A đến E">
      {EDGES.map(([from, to, w]) => {
        const a = byId.get(from)!
        const b = byId.get(to)!
        return (
          <g key={from + to}>
            <line className="edge" x1={a.x} y1={a.y} x2={b.x} y2={b.y} />
            <text className="edge-label" x={(a.x + b.x) / 2} y={(a.y + b.y) / 2 - 8} textAnchor="middle">
              {w}
            </text>
          </g>
        )
      })}
      {NODES.map((n) => (
        <g key={n.id} className={n.id === 'A' ? 'node node--highlight' : 'node'}>
          {n.id === 'A' && (
            <rect className="marker" x={n.x - 30} y={n.y - 12} width={60} height={24} rx={4} />
          )}
          <circle cx={n.x} cy={n.y} r={20} />
          <text x={n.x} y={n.y}>
            {n.id}
          </text>
        </g>
      ))}
    </svg>
  )
}
