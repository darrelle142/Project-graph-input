// Cột phải khi đang phát: mã giả (tô dòng đang chạy) và cấu trúc dữ liệu của thuật toán.
import type { ReplayState } from '../algorithms/replay.ts'
import { namer, num } from '../algorithms/trace.ts'
import type { Graph } from '../core/types.ts'
import type { AlgorithmRunState } from '../store/graphStore.ts'
import { usePlayerFrame } from './usePlayerFrame.ts'

type Names = ReturnType<typeof namer>
const MAX_ITEMS = 30

function DijkstraData({ state, names, graph }: { state: ReplayState; names: Names; graph: Graph }) {
  const queue = [...state.queue].sort((a, b) => a.dist - b.dist)
  const settled = new Set(state.settled)
  const known = graph.nodes.filter((n) => state.dist[n.id] !== undefined).slice(0, MAX_ITEMS)
  const far = Math.max(1, ...known.map((n) => state.dist[n.id]))
  return (
    <>
      <h3 className="result-subheading">Hàng đợi ưu tiên</h3>
      {queue.length > 0 ? (
        <ol className="chip-list" aria-label="Hàng đợi ưu tiên, nhỏ nhất trước">
          {queue.slice(0, MAX_ITEMS).map((q, k) => (
            <li key={`${q.node}-${q.dist}-${k}`} className="chip">
              {names.node(q.node)}: {num(q.dist)}
            </li>
          ))}
        </ol>
      ) : (
        <p className="hint">Rỗng.</p>
      )}
      <h3 className="result-subheading">Khoảng cách đã biết</h3>
      <ul className="dist-bars">
        {known.map((n) => (
          <li key={n.id} className={settled.has(n.id) ? 'is-settled' : undefined}>
            <span>{n.label}</span>
            <span className="dist-bar" style={{ width: `${(state.dist[n.id] / far) * 100}%` }} />
            <span>{num(state.dist[n.id])}</span>
          </li>
        ))}
      </ul>
      <p className="hint">Cột đậm là đỉnh đã chốt; cột nhạt có thể còn giảm.</p>
    </>
  )
}

function MaxFlowData({ state, names, graph }: { state: ReplayState; names: Names; graph: Graph }) {
  const byId = new Map(graph.edges.map((e) => [e.id, e]))
  const path = state.lastPath.map(({ edge, forward }) => {
    const e = byId.get(edge)!
    return forward ? names.edge(e.from, e.to) : `${names.edge(e.to, e.from)} (trả bớt)`
  })
  return (
    <>
      <p className="result-headline">
        Tổng luồng hiện tại: <strong>{num(state.total)}</strong>
      </p>
      {path.length > 0 && (
        <p>
          Đường tăng luồng gần nhất: <strong>{path.join(', ')}</strong>
        </p>
      )}
      {state.visited.length > 0 && !state.cut && (
        <p className="hint">BFS đã tới: {state.visited.map(names.node).join(', ')}</p>
      )}
      {state.cut && (
        <p className="cut-caption">
          Luồng cực đại = lát cắt hẹp nhất = <strong>{num(state.cut.capacity)}</strong>. Vùng S (tô xanh) là
          các đỉnh còn tới được từ nguồn; các cạnh đứt nét hồng là lát cắt, ống màu cam là ống đã đầy.
        </p>
      )}
    </>
  )
}

function TarjanData({ state, names }: { state: ReplayState; names: Names }) {
  const scc = state.components.length > 0 || state.bridges.length === 0
  return (
    <>
      <h3 className="result-subheading">Ngăn xếp (trên cùng ở đầu)</h3>
      {state.stack.length > 0 ? (
        <ol className="stack-list">
          {[...state.stack].reverse().map((id) => (
            <li key={id}>
              <strong>{names.node(id)}</strong>
              <span>
                {state.index[id]}/{state.low[id]}
              </span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="hint">Rỗng.</p>
      )}
      <p className="hint">Số dưới mỗi đỉnh là index/low: thứ tự được thăm, và index nhỏ nhất quay về được.</p>
      {scc && state.components.length > 0 && (
        <>
          <h3 className="result-subheading">Thành phần đã tìm</h3>
          <ol className="chip-list">
            {state.components.map((c, k) => (
              <li key={k} className="chip">
                {'{'}
                {c.map(names.node).join(', ')}
                {'}'}
              </li>
            ))}
          </ol>
        </>
      )}
      {(state.bridges.length > 0 || state.articulation.length > 0) && (
        <p>
          Đã thấy <strong>{state.bridges.length}</strong> cầu, <strong>{state.articulation.length}</strong>{' '}
          khớp.
        </p>
      )}
    </>
  )
}

function Data({ run, state }: { run: AlgorithmRunState; state: ReplayState }) {
  const names = namer(run.graph)
  if (run.result.kind === 'dijkstra') return <DijkstraData state={state} names={names} graph={run.graph} />
  if (run.result.kind === 'max-flow') return <MaxFlowData state={state} names={names} graph={run.graph} />
  return <TarjanData state={state} names={names} />
}

export function PlayerPanel() {
  const frame = usePlayerFrame()
  if (!frame) return null
  const { run, state } = frame
  return (
    <section className="player-panel" aria-label="Diễn biến thuật toán">
      <h3 className="result-subheading">Mã giả</h3>
      <ol className="pseudocode">
        {run.pseudocode.map((text, k) => (
          <li
            key={k}
            className={k + 1 === state.line ? 'is-current' : undefined}
            aria-current={k + 1 === state.line ? 'step' : undefined}
          >
            {text}
          </li>
        ))}
      </ol>
      <Data run={run} state={state} />
    </section>
  )
}
