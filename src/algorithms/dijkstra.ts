// Dijkstra: đường đi ngắn nhất từ một đỉnh nguồn, trọng số không âm.
import { adjacency, edgeWeight } from '../core/analysis.ts'
import type { EdgeId, Graph, GraphEdge, NodeId } from '../core/types.ts'
import { MinHeap } from './heap.ts'
import { namer, num, type AlgorithmRun } from './trace.ts'

export const PSEUDOCODE = [
  'dist[s] ← 0; dist của mọi đỉnh khác ← ∞',
  'Đưa s vào hàng đợi ưu tiên Q',
  'Trong khi Q chưa rỗng:',
  '    Lấy ra u có dist nhỏ nhất trong Q',
  '    Nếu u đã chốt rồi thì bỏ qua',
  '    Chốt dist[u]; nếu u là đỉnh đích thì dừng',
  '    Với mỗi cạnh u → v có trọng số w:',
  '        Nếu dist[u] + w < dist[v]:',
  '            dist[v] ← dist[u] + w; prev[v] ← cạnh u → v',
  '            Đưa v vào Q',
]

export interface DijkstraParams {
  source: NodeId
  target?: NodeId
}

export interface ShortestPath {
  nodes: NodeId[]
  edges: EdgeId[]
  length: number
}

export interface DijkstraResult {
  kind: 'dijkstra'
  source: NodeId
  target?: NodeId
  /** Khoảng cách đã biết; ∞ nếu chưa tới được. Khi có đỉnh đích, thuật toán dừng sớm nên đỉnh chưa chốt có thể chưa đúng. */
  dist: Record<NodeId, number>
  /** Cạnh cuối trên đường ngắn nhất tới mỗi đỉnh. */
  prevEdge: Record<NodeId, EdgeId | null>
  /** Thứ tự các đỉnh được chốt. */
  settled: NodeId[]
  /** Đường tới đỉnh đích; null nếu không có đích hoặc không tới được. */
  path: ShortestPath | null
}

/** Đi ngược theo prevEdge để dựng đường từ nguồn tới v. */
export function buildPath(g: Graph, r: Pick<DijkstraResult, 'source' | 'dist' | 'prevEdge'>, v: NodeId) {
  if (!(r.dist[v] < Infinity)) return null
  const byId = new Map(g.edges.map((e) => [e.id, e]))
  const nodes = [v]
  const edges: EdgeId[] = []
  let cur = v
  while (cur !== r.source) {
    const e = byId.get(r.prevEdge[cur]!)!
    edges.push(e.id)
    cur = e.to === cur ? e.from : e.to
    nodes.push(cur)
  }
  return { nodes: nodes.reverse(), edges: edges.reverse(), length: r.dist[v] }
}

export function* dijkstra(g: Graph, params: DijkstraParams): AlgorithmRun<DijkstraResult> {
  const { source, target } = params
  const name = namer(g)
  const adj = adjacency(g)
  const w = (e: GraphEdge) => (g.weighted ? edgeWeight(e) : 1)

  const dist: Record<NodeId, number> = {}
  const prevEdge: Record<NodeId, EdgeId | null> = {}
  for (const n of g.nodes) {
    dist[n.id] = Infinity
    prevEdge[n.id] = null
  }
  const done = new Set<NodeId>()
  const settled: NodeId[] = []
  const queue = new MinHeap<NodeId>()

  yield { type: 'line', line: 1 }
  dist[source] = 0
  yield { type: 'note', text: `Bắt đầu từ ${name.node(source)}: khoảng cách 0, các đỉnh khác chưa biết (∞)` }
  yield { type: 'line', line: 2 }
  queue.push(0, source)
  yield { type: 'pq-push', node: source, dist: 0 }

  while (queue.size > 0) {
    yield { type: 'line', line: 3 }
    const { key: d, value: u } = queue.pop()!
    yield { type: 'line', line: 4 }
    const stale = done.has(u)
    yield { type: 'pq-pop', node: u, dist: d, stale }
    if (stale) {
      yield { type: 'line', line: 5 }
      yield {
        type: 'note',
        text: `${name.node(u)} đã chốt với khoảng cách ${num(dist[u])}, bỏ qua bản cũ ${num(d)}`,
      }
      continue
    }
    yield { type: 'line', line: 6 }
    done.add(u)
    settled.push(u)
    yield { type: 'settle', node: u, dist: d }
    yield { type: 'note', text: `Chốt ${name.node(u)}: khoảng cách ngắn nhất là ${num(d)}` }
    if (u === target) {
      yield { type: 'note', text: `Đã tới đỉnh đích ${name.node(u)}, dừng thuật toán` }
      break
    }

    for (const { to: v, edge } of adj.get(u) ?? []) {
      if (v === u) continue
      yield { type: 'line', line: 7 }
      const nd = d + w(edge)
      const old = dist[v]
      const improved = !done.has(v) && nd < old
      yield { type: 'line', line: 8 }
      yield { type: 'relax', edge: edge.id, from: u, to: v, oldDist: old, newDist: nd, improved }
      if (!improved) {
        const why = done.has(v) ? `${name.node(v)} đã chốt` : `${num(nd)} không nhỏ hơn ${num(old)}`
        yield { type: 'note', text: `Cạnh ${name.edge(u, v)}: ${why}, giữ nguyên` }
        continue
      }
      yield { type: 'line', line: 9 }
      dist[v] = nd
      prevEdge[v] = edge.id
      yield {
        type: 'note',
        text: `Cạnh ${name.edge(u, v)} giảm khoảng cách của ${name.node(v)} từ ${num(old)} xuống ${num(nd)}`,
      }
      yield { type: 'line', line: 10 }
      queue.push(nd, v)
      yield { type: 'pq-push', node: v, dist: nd }
    }
  }

  const result: DijkstraResult = { kind: 'dijkstra', source, dist, prevEdge, settled, path: null }
  if (target !== undefined) {
    result.target = target
    result.path = buildPath(g, result, target)
    yield {
      type: 'note',
      text: result.path
        ? `Đường ngắn nhất ${result.path.nodes.map(name.node).join(' → ')}, dài ${num(result.path.length)}`
        : `Không có đường từ ${name.node(source)} tới ${name.node(target)}`,
    }
  } else {
    const reached = g.nodes.filter((n) => dist[n.id] < Infinity).length
    yield { type: 'note', text: `Xong: tới được ${reached}/${g.nodes.length} đỉnh` }
  }
  return result
}
