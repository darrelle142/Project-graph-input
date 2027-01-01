// Các tab con của cửa sổ thuật toán: mã giả và những mảng, cấu trúc dữ liệu mà thuật toán đang giữ.
// Đang phát thì theo bước hiện tại; không phát thì hiện trạng thái cuối cùng.
import { useState, type ReactNode } from 'react'
import { PSEUDOCODE } from '../algorithms/pseudocode.ts'
import type { AlgorithmResult } from '../algorithms/registry.ts'
import type { ReplayState } from '../algorithms/replay.ts'
import { namer, num } from '../algorithms/trace.ts'
import type { Graph, GraphEdge, NodeId } from '../core/types.ts'
import { frameAt, stepEnds } from '../player/steps.ts'
import { useGraphStore } from '../store/hooks.ts'
import type { AlgorithmRunState } from '../store/graphStore.ts'
import { componentColor } from '../viz/overlay.ts'

type Kind = AlgorithmResult['kind']

interface Data {
  graph: Graph
  result: AlgorithmResult
  state: ReplayState
  names: ReturnType<typeof namer>
  edgeById: Map<string, GraphEdge>
  /** Đỉnh có giá trị vừa đổi ở bước này, để tô dòng tương ứng trong bảng. */
  changed: Set<NodeId>
}

const MAX_ROWS = 60

function Chips({ items, label, color }: { items: string[]; label: string; color?: (k: number) => string }) {
  if (items.length === 0) return <p className="hint">Chưa có gì.</p>
  return (
    <>
      <ol className="chip-list" aria-label={label}>
        {items.slice(0, MAX_ROWS).map((text, k) => (
          <li key={k} className="chip" style={color && { background: color(k), color: '#1b2230' }}>
            {text}
          </li>
        ))}
      </ol>
      {items.length > MAX_ROWS && <p className="hint">Chỉ hiện {MAX_ROWS} mục đầu tiên.</p>}
    </>
  )
}

/** Bảng một dòng cho mỗi đỉnh hoặc cạnh. */
function Table({
  caption,
  head,
  rows,
}: {
  caption: string
  head: string[]
  rows: { key: string; cells: ReactNode[]; cls?: string }[]
}) {
  return (
    <>
      <table className="result-table">
        <caption>{caption}</caption>
        <thead>
          <tr>
            {head.map((h) => (
              <th key={h} scope="col">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.slice(0, MAX_ROWS).map(({ key, cells: [first, ...rest], cls }) => (
            <tr key={key} className={cls}>
              <th scope="row">{first}</th>
              {rest.map((c, k) => (
                <td key={k}>{c}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length > MAX_ROWS && <p className="hint">Chỉ hiện {MAX_ROWS} dòng đầu tiên.</p>}
    </>
  )
}

function DistTab({ graph, state, names, edgeById, changed }: Data) {
  const settled = new Set(state.settled)
  const far = Math.max(1, ...Object.values(state.dist))
  const prev = (v: NodeId) => {
    const e = edgeById.get(state.prevEdge[v])
    return e ? names.node(e.to === v ? e.from : e.to) : '—'
  }
  return (
    <>
      <Table
        caption="Khoảng cách từ đỉnh nguồn"
        head={['Đỉnh', 'dist', 'prev', 'Đã chốt']}
        rows={graph.nodes.map((n) => {
          const d = state.dist[n.id] ?? Infinity
          return {
            key: n.id,
            cls: changed.has(n.id) ? 'is-changed' : undefined,
            cells: [
              n.label,
              <>
                {num(d)}
                {d < Infinity && (
                  <span
                    className={settled.has(n.id) ? 'dist-bar is-settled' : 'dist-bar'}
                    style={{ width: `${(d / far) * 100}%` }}
                  />
                )}
              </>,
              prev(n.id),
              settled.has(n.id) ? '✓' : '',
            ],
          }
        })}
      />
      <p className="hint">prev là đỉnh đứng ngay trước trên đường ngắn nhất đang biết.</p>
    </>
  )
}

function QueueTab({ state, names }: Data) {
  return (
    <>
      <Chips
        label="Hàng đợi ưu tiên, nhỏ nhất trước"
        items={[...state.queue]
          .sort((a, b) => a.dist - b.dist)
          .map((q) => `${names.node(q.node)}: ${num(q.dist)}`)}
      />
      <p className="hint">Đỉnh có dist nhỏ nhất đứng đầu và được lấy ra trước.</p>
    </>
  )
}

function FlowTab({ graph, result, state, names }: Data) {
  if (result.kind !== 'max-flow') return null
  const cut = new Set(state.cut?.edges)
  return (
    <>
      <p className="result-headline">
        Tổng luồng: <strong>{num(state.total)}</strong>
      </p>
      <Table
        caption="Luồng trên từng cạnh"
        head={['Cạnh', 'Luồng / khả năng']}
        rows={graph.edges
          .filter((e) => result.capacity[e.id] !== undefined)
          .map((e) => ({
            key: e.id,
            cls: cut.has(e.id) ? 'is-cut' : state.flow[e.id] ? undefined : 'is-muted',
            cells: [
              names.edge(e.from, e.to),
              <>
                {num(state.flow[e.id] ?? 0)} / {num(result.capacity[e.id])}
                {cut.has(e.id) && <span className="tag">cắt</span>}
              </>,
            ],
          }))}
      />
    </>
  )
}

function PathTab({ state, names, edgeById }: Data) {
  return (
    <>
      <h3 className="result-subheading">Đường tăng luồng gần nhất</h3>
      <Chips
        label="Đường tăng luồng gần nhất"
        items={state.lastPath.map(({ edge, forward }) => {
          const e = edgeById.get(edge)!
          return forward ? names.edge(e.from, e.to) : `${names.edge(e.to, e.from)} (trả bớt)`
        })}
      />
      <h3 className="result-subheading">Các đỉnh BFS đã tới</h3>
      <Chips label="Các đỉnh BFS đã tới" items={state.visited.map(names.node)} />
      {state.cut && (
        <p className="cut-caption">
          Luồng cực đại = lát cắt hẹp nhất = <strong>{num(state.cut.capacity)}</strong>. Phía S là các đỉnh
          lần BFS cuối còn tới được.
        </p>
      )}
    </>
  )
}

function NumLowTab({ graph, state, changed }: Data) {
  return (
    <>
      <Table
        caption="Mảng num và low"
        head={['Đỉnh', 'num', 'low']}
        rows={graph.nodes.map((n) => ({
          key: n.id,
          cls: changed.has(n.id) ? 'is-changed' : undefined,
          cells: [n.label, state.num[n.id] ?? '—', state.low[n.id] ?? '—'],
        }))}
      />
      <p className="hint">num là thứ tự được thăm; low là num nhỏ nhất quay về được.</p>
    </>
  )
}

function StackTab({ state, names }: Data) {
  if (state.stack.length === 0) return <p className="hint">Ngăn xếp đang rỗng.</p>
  return (
    <>
      <p className="hint">Đỉnh trên cùng của ngăn xếp nằm ở đầu danh sách.</p>
      <ol className="stack-list" aria-label="Ngăn xếp">
        {[...state.stack].reverse().map((id) => (
          <li key={id}>
            <strong>{names.node(id)}</strong>
            <span>
              {state.num[id]}/{state.low[id]}
            </span>
          </li>
        ))}
      </ol>
    </>
  )
}

function ComponentsTab({ state, names }: Data) {
  return (
    <>
      <Chips
        label="Các thành phần đã tìm được"
        color={componentColor}
        items={state.components.map((c) => `{${c.map(names.node).join(', ')}}`)}
      />
      <p className="hint">
        Màu trùng với màu đỉnh trên canvas. Liệt kê theo thứ tự Tarjan tìm ra, tức thứ tự topo ngược của đồ
        thị nén.
      </p>
    </>
  )
}

function CutsTab({ state, names, edgeById }: Data) {
  return (
    <>
      <h3 className="result-subheading">Cầu (bỏ đi thì đồ thị bị tách)</h3>
      <Chips
        label="Cầu"
        items={state.bridges.map((id) => {
          const e = edgeById.get(id)!
          return names.edge(e.from, e.to)
        })}
      />
      <h3 className="result-subheading">Khớp (bỏ đi thì đồ thị bị tách)</h3>
      <Chips label="Khớp" items={state.articulation.map(names.node)} />
    </>
  )
}

type Tab = [name: string, View: (d: Data) => ReactNode]

const TABS: Record<Kind, Tab[]> = {
  dijkstra: [
    ['Mảng dist', DistTab],
    ['Hàng đợi', QueueTab],
  ],
  'max-flow': [
    ['Luồng', FlowTab],
    ['Đường tăng luồng', PathTab],
  ],
  'tarjan-scc': [
    ['num và low', NumLowTab],
    ['Ngăn xếp', StackTab],
    ['Thành phần', ComponentsTab],
  ],
  'tarjan-bridges': [
    ['num và low', NumLowTab],
    ['Cầu và khớp', CutsTab],
  ],
}

function Pseudocode({ kind, line }: { kind: Kind; line?: number }) {
  return (
    <ol className="pseudocode">
      {PSEUDOCODE[kind].map((text, k) => (
        <li
          key={k}
          className={k + 1 === line ? 'is-current' : undefined}
          aria-current={k + 1 === line ? 'step' : undefined}
        >
          {text}
        </li>
      ))}
    </ol>
  )
}

const CODE = 'Mã giả'

export function AlgorithmTabs({ kind, run }: { kind: Kind; run: AlgorithmRunState | null }) {
  const step = useGraphStore((s) => s.player?.step)
  const [selected, setSelected] = useState(CODE)
  const tab = TABS[kind].find(([name]) => name === selected)
  const active = tab?.[0] ?? CODE
  const View = tab?.[1]

  // Tham số đổi loại kết quả (SCC sang cầu và khớp) thì lần chạy cũ không khớp với các tab nữa.
  const shown = run?.result.kind === kind ? run : null
  const frame = shown && frameAt(shown.events, step ?? stepEnds(shown.events).length - 1)
  const playing = step !== undefined

  return (
    <div className="algo-tabs">
      <div className="algo-tablist" role="tablist" aria-label="Diễn biến thuật toán">
        {[CODE, ...TABS[kind].map(([name]) => name)].map((name) => (
          <button
            key={name}
            type="button"
            role="tab"
            aria-selected={name === active}
            aria-controls="algo-tabpanel"
            onClick={() => setSelected(name)}
          >
            {name}
          </button>
        ))}
      </div>
      <div key={active} id="algo-tabpanel" className="algo-tabpanel" role="tabpanel" aria-label={active}>
        {!View ? (
          <Pseudocode kind={kind} line={playing ? frame?.state.line : undefined} />
        ) : shown && frame ? (
          <View
            graph={shown.graph}
            result={shown.result}
            state={frame.state}
            names={namer(shown.graph)}
            edgeById={new Map(shown.graph.edges.map((e) => [e.id, e]))}
            changed={
              new Set(
                playing
                  ? frame.current.flatMap((e) =>
                      e.type === 'relax' && e.improved
                        ? [e.to]
                        : e.type === 'settle' || e.type === 'discover' || e.type === 'low'
                          ? [e.node]
                          : [],
                    )
                  : [],
              )
            }
          />
        ) : (
          <p className="hint">Bấm Chạy để xem dữ liệu.</p>
        )}
      </div>
    </div>
  )
}
