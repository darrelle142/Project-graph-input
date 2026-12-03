import { useState, type CSSProperties } from 'react'
import { graphSummary } from '../core/analysis.ts'
import { SampleGraph } from './SampleGraph.tsx'
import { sampleGraph } from './sampleData.ts'
import { useTheme } from './useTheme.ts'

const INPUT_METHODS = ['Vẽ', 'Văn bản', 'Ma trận kề', 'Danh sách kề', 'Import file', 'Sinh mẫu'] as const

const ALGORITHMS = [
  { name: 'Dijkstra', desc: 'Đường đi ngắn nhất từ một đỉnh', color: 'var(--hl-yellow)' },
  { name: 'Luồng cực đại', desc: 'Dinic / Edmonds-Karp, kèm lát cắt hẹp nhất', color: 'var(--ink)' },
  { name: 'Tarjan', desc: 'Thành phần liên thông mạnh, cầu và khớp', color: 'var(--hl-mint)' },
] as const

export default function App() {
  const [method, setMethod] = useState<(typeof INPUT_METHODS)[number]>('Vẽ')
  const { theme, toggleTheme } = useTheme()
  const [graph] = useState(sampleGraph)

  return (
    <div className="app">
      <header className="topbar">
        <h1>Graph Input Lab</h1>
        <p className="graph-status">{graphSummary(graph)}</p>
        <button type="button" className="theme-toggle" onClick={toggleTheme}>
          {theme === 'dark' ? 'Giấy trắng' : 'Bảng đen'}
        </button>
      </header>

      <section className="panel panel--input" aria-labelledby="input-heading">
        <h2 id="input-heading">Nhập đồ thị</h2>
        <div className="method-tabs" role="tablist" aria-label="Cách nhập">
          {INPUT_METHODS.map((m) => (
            <button
              key={m}
              type="button"
              role="tab"
              aria-selected={m === method}
              onClick={() => setMethod(m)}
            >
              {m}
            </button>
          ))}
        </div>
        <p className="hint">
          Cách nhập “{method}” sẽ có ở chặng 2. Hiện canvas đang hiển thị một đồ thị mẫu.
        </p>
      </section>

      <main className="canvas" aria-label="Canvas đồ thị">
        <SampleGraph graph={graph} highlight="A" />
        <p className="canvas-hint">Bấm đúp vào giấy để thêm đỉnh (sắp có)</p>
      </main>

      <aside className="panel panel--algo" aria-labelledby="algo-heading">
        <h2 id="algo-heading">Thuật toán</h2>
        <ul className="algo-list">
          {ALGORITHMS.map((a) => (
            <li key={a.name} style={{ '--algo-color': a.color } as CSSProperties}>
              <strong>{a.name}</strong>
              <span>{a.desc}</span>
            </li>
          ))}
        </ul>
        <p className="hint">Chọn thuật toán và nhập tham số sẽ có ở chặng 3.</p>
      </aside>
    </div>
  )
}
