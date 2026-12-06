// Kết quả cuối cùng của một lần chạy, dạng chữ và bảng. Hoạt ảnh từng bước để dành cho trình phát.
import type { DijkstraResult } from '../algorithms/dijkstra.ts'
import type { MaxFlowResult } from '../algorithms/maxFlow.ts'
import type { BridgesResult, SccResult } from '../algorithms/tarjan.ts'
import { namer, num } from '../algorithms/trace.ts'
import type { Graph } from '../core/types.ts'
import type { AlgorithmRunState } from '../store/graphStore.ts'

const MAX_ROWS = 60

type Names = ReturnType<typeof namer>

function edgeName(g: Graph, names: Names, id: string) {
  const e = g.edges.find((x) => x.id === id)
  return e ? names.edge(e.from, e.to) : id
}

function Dijkstra({ g, r, names }: { g: Graph; r: DijkstraResult; names: Names }) {
  const settled = new Set(r.settled)
  const byId = new Map(g.edges.map((e) => [e.id, e]))
  const prevNode = (v: string) => {
    const e = byId.get(r.prevEdge[v] ?? '')
    return e ? names.node(e.to === v ? e.from : e.to) : '—'
  }
  return (
    <>
      {r.target !== undefined && (
        <p className="result-headline">
          {r.path ? (
            <>
              Đường ngắn nhất <strong>{r.path.nodes.map(names.node).join(' → ')}</strong>, dài{' '}
              <strong>{num(r.path.length)}</strong>
            </>
          ) : (
            <>
              Không có đường từ {names.node(r.source)} tới {names.node(r.target)}
            </>
          )}
        </p>
      )}
      <table className="result-table">
        <caption>Khoảng cách từ {names.node(r.source)}</caption>
        <thead>
          <tr>
            <th scope="col">Đỉnh</th>
            <th scope="col">Khoảng cách</th>
            <th scope="col">Đỉnh trước</th>
          </tr>
        </thead>
        <tbody>
          {g.nodes.slice(0, MAX_ROWS).map((n) => (
            <tr key={n.id} className={settled.has(n.id) ? undefined : 'is-muted'}>
              <th scope="row">{n.label}</th>
              <td>{num(r.dist[n.id])}</td>
              <td>{prevNode(n.id)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {r.target !== undefined && settled.size < g.nodes.length && (
        <p className="hint">
          Thuật toán dừng khi tới đích; các dòng mờ là đỉnh chưa chốt nên có thể chưa đúng.
        </p>
      )}
    </>
  )
}

function MaxFlow({ g, r, names }: { g: Graph; r: MaxFlowResult; names: Names }) {
  const cut = new Set(r.cut.edges)
  const edges = g.edges.filter((e) => e.from !== e.to)
  return (
    <>
      <p className="result-headline">
        Luồng cực đại từ {names.node(r.source)} tới {names.node(r.target)}: <strong>{num(r.value)}</strong>
      </p>
      <p>
        Lát cắt hẹp nhất: S = {'{'}
        {r.cut.sSide.map(names.node).join(', ')}
        {'}'}, gồm {r.cut.edges.length} cạnh (
        {r.cut.edges.map((id) => edgeName(g, names, id)).join(', ') || 'không có'}
        ), tổng khả năng {num(r.cut.capacity)}.
      </p>
      <p className="hint">Tìm được sau {r.augmentations} lần tăng luồng.</p>
      <table className="result-table">
        <caption>Luồng trên từng cạnh</caption>
        <thead>
          <tr>
            <th scope="col">Cạnh</th>
            <th scope="col">Luồng / khả năng</th>
          </tr>
        </thead>
        <tbody>
          {edges.slice(0, MAX_ROWS).map((e) => (
            <tr key={e.id} className={cut.has(e.id) ? 'is-cut' : r.flow[e.id] === 0 ? 'is-muted' : undefined}>
              <th scope="row">{names.edge(e.from, e.to)}</th>
              <td>
                {num(r.flow[e.id])} / {num(r.capacity[e.id])}
                {cut.has(e.id) && <span className="tag">cắt</span>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {edges.length > MAX_ROWS && <p className="hint">Chỉ hiện {MAX_ROWS} cạnh đầu tiên.</p>}
    </>
  )
}

function Scc({ r, names }: { r: SccResult; names: Names }) {
  const big = r.components.filter((c) => c.length > 1).length
  return (
    <>
      <p className="result-headline">
        <strong>{r.components.length}</strong> thành phần liên thông mạnh
        {big > 0 && `, ${big} thành phần có từ 2 đỉnh`}
      </p>
      <ol className="chip-list">
        {r.components.map((c, k) => (
          <li key={k} className="chip">
            {'{'}
            {c.map(names.node).join(', ')}
            {'}'}
          </li>
        ))}
      </ol>
      <p className="hint">
        Đồ thị nén: {r.components.length} đỉnh, {r.condensation.length} cạnh. Thành phần được liệt kê theo thứ
        tự Tarjan tìm ra, tức thứ tự topo ngược.
      </p>
    </>
  )
}

function Bridges({ g, r, names }: { g: Graph; r: BridgesResult; names: Names }) {
  return (
    <>
      <p className="result-headline">
        <strong>{r.bridges.length}</strong> cầu, <strong>{r.articulationPoints.length}</strong> khớp
      </p>
      <h3 className="result-subheading">Cầu (bỏ đi thì đồ thị bị tách)</h3>
      {r.bridges.length > 0 ? (
        <ul className="chip-list">
          {r.bridges.map((id) => (
            <li key={id} className="chip">
              {edgeName(g, names, id)}
            </li>
          ))}
        </ul>
      ) : (
        <p className="hint">Không có cầu.</p>
      )}
      <h3 className="result-subheading">Khớp (bỏ đi thì đồ thị bị tách)</h3>
      {r.articulationPoints.length > 0 ? (
        <ul className="chip-list">
          {r.articulationPoints.map((id) => (
            <li key={id} className="chip">
              {names.node(id)}
            </li>
          ))}
        </ul>
      ) : (
        <p className="hint">Không có khớp.</p>
      )}
    </>
  )
}

export function ResultView({ run }: { run: AlgorithmRunState }) {
  const g = run.graph
  const names = namer(g)
  const r = run.result
  return (
    <>
      {r.kind === 'dijkstra' && <Dijkstra g={g} r={r} names={names} />}
      {r.kind === 'max-flow' && <MaxFlow g={g} r={r} names={names} />}
      {r.kind === 'tarjan-scc' && <Scc r={r} names={names} />}
      {r.kind === 'tarjan-bridges' && <Bridges g={g} r={r} names={names} />}
      <p className="hint">
        Đã ghi lại {run.events.length.toLocaleString('vi-VN')} bước để phát lại; trình phát từng bước sẽ có ở
        bản sau.
      </p>
    </>
  )
}
