// Dựng lại trạng thái thuật toán tại bước thứ k chỉ từ trace. Chặng 7 dùng hàm này để tua tới/lui;
// test dùng để kiểm tra "phát lại hết trace thì ra đúng kết quả cuối cùng".
import type { EdgeId, NodeId } from '../core/types.ts'
import type { TraceEvent } from './trace.ts'

export interface ReplayState {
  /** Dòng mã giả đang chạy (0 = chưa bắt đầu). */
  line: number
  note: string | null
  // Dijkstra
  dist: Record<NodeId, number>
  prevEdge: Record<NodeId, EdgeId>
  settled: NodeId[]
  queue: { node: NodeId; dist: number }[]
  // Luồng cực đại
  flow: Record<EdgeId, number>
  total: number
  visited: NodeId[]
  lastPath: { edge: EdgeId; forward: boolean }[]
  cut: { sSide: NodeId[]; edges: EdgeId[]; capacity: number } | null
  // Tarjan
  index: Record<NodeId, number>
  low: Record<NodeId, number>
  stack: NodeId[]
  components: NodeId[][]
  bridges: EdgeId[]
  articulation: NodeId[]
}

export function emptyState(): ReplayState {
  return {
    line: 0,
    note: null,
    dist: {},
    prevEdge: {},
    settled: [],
    queue: [],
    flow: {},
    total: 0,
    visited: [],
    lastPath: [],
    cut: null,
    index: {},
    low: {},
    stack: [],
    components: [],
    bridges: [],
    articulation: [],
  }
}

/** Áp một sự kiện lên trạng thái (sửa tại chỗ để phát lại nhanh). */
export function applyEvent(s: ReplayState, e: TraceEvent): ReplayState {
  switch (e.type) {
    case 'line':
      s.line = e.line
      break
    case 'note':
      s.note = e.text
      break
    case 'pq-push':
      // Chỉ đỉnh nguồn được đưa vào hàng đợi mà không qua bước relax.
      if (!(e.node in s.dist)) s.dist[e.node] = e.dist
      s.queue.push({ node: e.node, dist: e.dist })
      break
    case 'pq-pop': {
      const i = s.queue.findIndex((q) => q.node === e.node && q.dist === e.dist)
      if (i >= 0) s.queue.splice(i, 1)
      break
    }
    case 'settle':
      s.settled.push(e.node)
      break
    case 'relax':
      if (e.improved) {
        s.dist[e.to] = e.newDist
        s.prevEdge[e.to] = e.edge
      }
      break
    case 'visit':
      // Mỗi lần BFS mới bắt đầu lại từ s.
      if (e.via === undefined) s.visited = []
      s.visited.push(e.node)
      break
    case 'path':
      s.lastPath = e.path
      break
    case 'augment':
      s.total = e.total
      break
    case 'flow':
      s.flow[e.edge] = e.flow
      break
    case 'min-cut':
      s.cut = { sSide: e.sSide, edges: e.edges, capacity: e.capacity }
      break
    case 'discover':
      s.index[e.node] = e.index
      s.low[e.node] = e.index
      break
    case 'low':
      s.low[e.node] = e.low
      break
    case 'push-stack':
      s.stack.push(e.node)
      break
    case 'pop-stack':
      s.stack.pop()
      break
    case 'found-scc':
      s.components.push(e.nodes)
      break
    case 'bridge':
      s.bridges.push(e.edge)
      break
    case 'articulation':
      s.articulation.push(e.node)
      break
  }
  return s
}

/** Trạng thái sau khi áp `count` sự kiện đầu tiên. */
export function replay(events: TraceEvent[], count = events.length): ReplayState {
  const s = emptyState()
  for (let i = 0; i < Math.min(count, events.length); i++) applyEvent(s, events[i])
  return s
}
