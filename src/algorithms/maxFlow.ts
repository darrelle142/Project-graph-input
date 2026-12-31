// Luồng cực đại bằng Edmonds-Karp: mỗi vòng BFS tìm đường tăng luồng ít cạnh nhất trong đồ thị dư.
// Kết thúc bằng lát cắt hẹp nhất: các đỉnh còn tới được từ s trong đồ thị dư.
import { edgeCapacity } from '../core/analysis.ts'
import type { EdgeId, Graph, NodeId } from '../core/types.ts'
import { namer, num, type AlgorithmRun, type TraceEvent } from './trace.ts'

export const PSEUDOCODE = [
  'Luồng trên mọi cạnh ← 0',
  'Lặp:',
  '    BFS trong đồ thị dư tìm đường ít cạnh nhất từ s tới t',
  '    Nếu không có đường thì dừng',
  '    δ ← khả năng dư nhỏ nhất trên đường',
  '    Tăng luồng δ dọc đường (đi ngược cạnh thì trả bớt luồng)',
  'Lát cắt hẹp nhất: S = các đỉnh lần BFS cuối tới được',
]

export interface MaxFlowParams {
  source: NodeId
  target: NodeId
}

export interface MaxFlowResult {
  kind: 'max-flow'
  source: NodeId
  target: NodeId
  value: number
  /** Luồng trên từng cạnh (cạnh khuyên luôn 0). */
  flow: Record<EdgeId, number>
  capacity: Record<EdgeId, number>
  augmentations: number
  cut: { sSide: NodeId[]; edges: EdgeId[]; capacity: number }
}

const EPS = 1e-9
const clean = (v: number) => Math.round(v * 1e9) / 1e9

export function* edmondsKarp(g: Graph, params: MaxFlowParams): AlgorithmRun<MaxFlowResult> {
  const { source: s, target: t } = params
  const name = namer(g)

  // Đồ thị dư: cung 2k là chiều thuận của một cạnh, cung 2k+1 là chiều ngược của nó.
  const ids = g.nodes.map((n) => n.id)
  const index = new Map(ids.map((id, i) => [id, i]))
  const head: number[][] = ids.map(() => [])
  const from: number[] = []
  const to: number[] = []
  const res: number[] = []
  const edgeOf: EdgeId[] = []
  const capacity: Record<EdgeId, number> = {}
  const flow: Record<EdgeId, number> = {}
  for (const e of g.edges) {
    const c = edgeCapacity(e)
    capacity[e.id] = c
    flow[e.id] = 0
    if (e.from === e.to) continue
    const u = index.get(e.from)!
    const v = index.get(e.to)!
    head[u].push(from.length)
    head[v].push(from.length + 1)
    from.push(u, v)
    to.push(v, u)
    res.push(c, 0)
    edgeOf.push(e.id, e.id)
  }
  const si = index.get(s)!
  const ti = index.get(t)!
  // validateForAlgorithm đã chặn trường hợp này; giữ lại để không bao giờ lặp vô hạn.
  if (si === ti) throw new Error('Đỉnh phát và đỉnh thu phải khác nhau')

  yield { type: 'line', line: 1 }
  yield { type: 'note', text: `Tìm luồng cực đại từ ${name.node(s)} tới ${name.node(t)}` }

  let total = 0
  let augmentations = 0
  let reached: boolean[] = []

  for (;;) {
    yield { type: 'line', line: 2 }
    yield { type: 'line', line: 3 }
    // BFS trong đồ thị dư, dừng ngay khi tới t.
    reached = ids.map(() => false)
    const parent = ids.map(() => -1)
    reached[si] = true
    yield { type: 'visit', node: s }
    const queue = [si]
    for (let qi = 0; qi < queue.length && !reached[ti]; qi++) {
      const u = queue[qi]
      for (const a of head[u]) {
        const v = to[a]
        if (res[a] <= EPS || reached[v]) continue
        reached[v] = true
        parent[v] = a
        yield { type: 'visit', node: ids[v], via: edgeOf[a] }
        queue.push(v)
      }
    }

    if (!reached[ti]) {
      yield { type: 'line', line: 4 }
      yield { type: 'note', text: `Không còn đường từ ${name.node(s)} tới ${name.node(t)} trong đồ thị dư` }
      break
    }

    const arcs: number[] = []
    for (let v = ti; v !== si; v = from[parent[v]]) arcs.push(parent[v])
    arcs.reverse()

    yield { type: 'line', line: 5 }
    let delta = Infinity
    for (const a of arcs) delta = Math.min(delta, res[a])
    delta = clean(delta)
    const nodes = [s, ...arcs.map((a) => ids[to[a]])]
    const path = arcs.map((a) => ({ edge: edgeOf[a], forward: a % 2 === 0 }))
    yield { type: 'path', path, nodes }
    yield {
      type: 'note',
      text: `BFS tìm được đường ${nodes.map(name.node).join(' → ')}, còn đẩy thêm được ${num(delta)} đơn vị`,
    }

    yield { type: 'line', line: 6 }
    for (const a of arcs) {
      res[a] -= delta
      res[a ^ 1] += delta
    }
    total = clean(total + delta)
    augmentations++
    yield {
      type: 'augment',
      path,
      nodes,
      amount: delta,
      total,
    } satisfies TraceEvent
    yield {
      type: 'note',
      text: `Tăng ${num(delta)} đơn vị dọc ${nodes.map(name.node).join(' → ')}; tổng luồng là ${num(total)}`,
    }
    for (const a of new Set(arcs.map((x) => x & ~1))) {
      const f = clean(capacity[edgeOf[a]] - res[a])
      flow[edgeOf[a]] = f
      yield { type: 'flow', edge: edgeOf[a], flow: f }
    }
  }

  // Lần BFS cuối không tới được t nên đã đi hết phần tới được từ s: đó là phía S của lát cắt.
  yield { type: 'line', line: 7 }
  const sSide = ids.filter((_, i) => reached[i])
  const inS = new Set(sSide)
  const cutEdges = g.edges.filter((e) => inS.has(e.from) && !inS.has(e.to)).map((e) => e.id)
  const cutCapacity = clean(cutEdges.reduce((sum, id) => sum + capacity[id], 0))
  yield { type: 'min-cut', sSide, edges: cutEdges, capacity: cutCapacity }
  yield {
    type: 'note',
    text: `Luồng cực đại = ${num(total)} = tổng khả năng thông qua của lát cắt hẹp nhất (${cutEdges.length} cạnh)`,
  }

  return {
    kind: 'max-flow',
    source: s,
    target: t,
    value: total,
    flow,
    capacity,
    augmentations,
    cut: { sSide, edges: cutEdges, capacity: cutCapacity },
  }
}
