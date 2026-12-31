// Cách tô canvas tại một bước của trình phát: lớp CSS, nhãn phụ trên đỉnh, ống nước, vùng bao.
// Chỉ đọc trạng thái phát lại; không biết gì về React.
import type { AlgorithmResult } from '../algorithms/registry.ts'
import type { ReplayState } from '../algorithms/replay.ts'
import { num, type TraceEvent } from '../algorithms/trace.ts'
import type { EdgeId, Graph, NodeId } from '../core/types.ts'

export interface NodeLook {
  cls: string[]
  /** Nhãn nhỏ dưới đỉnh: khoảng cách (Dijkstra) hoặc index/low (Tarjan). */
  badge?: string
  /** 0 = gần nguồn (nóng), 1 = xa nhất (lạnh). */
  heat?: number
}

export interface EdgeLook {
  cls: string[]
  /** Thay cho trọng số, ví dụ "3/5" khi xem luồng. */
  label?: string
  /** Ống nước: độ dày theo khả năng thông qua và phần đã đầy (0..1). */
  pipe?: { width: number; fill: number }
}

export interface Overlay {
  nodes: Map<NodeId, NodeLook>
  edges: Map<EdgeId, EdgeLook>
  /** Vùng bao quanh mỗi thành phần liên thông mạnh có từ 2 đỉnh; `color` là số thứ tự màu. */
  hulls: { nodes: NodeId[]; color: number }[]
  /** Cạnh có hạt chạy dọc, kèm đỉnh xuất phát để hạt chạy đúng chiều. */
  flows: { edge: EdgeId; from: NodeId }[]
}

export const HULL_COLORS = 6
const EPS = 1e-9

export function buildOverlay(
  graph: Graph,
  result: AlgorithmResult,
  state: ReplayState,
  current: TraceEvent[],
  last: boolean,
): Overlay {
  const nodes = new Map<NodeId, NodeLook>(graph.nodes.map((n) => [n.id, { cls: [] }]))
  const edges = new Map<EdgeId, EdgeLook>(graph.edges.map((e) => [e.id, { cls: [] }]))
  const out: Overlay = { nodes, edges, hulls: [], flows: [] }
  const byId = new Map(graph.edges.map((e) => [e.id, e]))
  const node = (id: NodeId) => nodes.get(id)
  const edge = (id: EdgeId) => edges.get(id)
  const markNode = (id: NodeId, cls: string) => node(id)?.cls.push(cls)
  const markEdge = (id: EdgeId, cls: string) => edge(id)?.cls.push(cls)

  // Những gì vừa xảy ra trong bước này.
  for (const e of current) {
    if (e.type === 'relax') {
      markEdge(e.edge, 'is-active')
      out.flows.push({ edge: e.edge, from: e.from })
    } else if (e.type === 'settle' || e.type === 'articulation') markNode(e.node, 'is-active')
    else if (e.type === 'visit' || e.type === 'discover' || e.type === 'low') {
      markNode(e.node, 'is-active')
      if (e.via) markEdge(e.via, 'is-active')
    } else if (e.type === 'augment') {
      for (const { edge: id, forward } of e.path) {
        markEdge(id, 'is-augment')
        out.flows.push({ edge: id, from: forward ? byId.get(id)!.from : byId.get(id)!.to })
      }
    } else if (e.type === 'bridge') markEdge(e.edge, 'is-active')
  }

  if (result.kind === 'dijkstra') {
    // Dải nhiệt tính theo đỉnh chốt xa nhất (dừng sớm ở đích thì đỉnh chưa chốt không tính).
    const far = Math.max(1, ...result.settled.map((id) => result.dist[id]))
    const settled = new Set(state.settled)
    const queued = new Set(state.queue.map((q) => q.node))
    for (const [id, look] of nodes) {
      const d = state.dist[id]
      look.badge = d === undefined ? '∞' : num(d)
      if (settled.has(id)) {
        look.cls.push('is-settled')
        look.heat = Math.min(1, d / far)
      } else if (queued.has(id)) look.cls.push('in-queue')
    }
    const tree = new Set(Object.values(state.prevEdge))
    for (const id of tree) markEdge(id, 'is-tree')
    if (last) {
      const path = new Set(result.path?.edges ?? [])
      for (const [id, look] of edges) {
        if (path.has(id)) look.cls.push('is-path')
        else if (!tree.has(id) || path.size > 0) look.cls.push('is-dim')
      }
      if (result.path) {
        result.path.edges.forEach((id, k) => out.flows.push({ edge: id, from: result.path!.nodes[k] }))
      }
    }
  }

  if (result.kind === 'max-flow') {
    const caps = Object.values(result.capacity)
    const widest = Math.max(EPS, ...caps)
    for (const [id, look] of edges) {
      const cap = result.capacity[id]
      if (cap === undefined) continue
      const flow = state.flow[id] ?? 0
      look.label = `${num(flow)}/${num(cap)}`
      look.pipe = { width: 5 + (11 * cap) / widest, fill: cap > 0 ? Math.min(1, flow / cap) : 0 }
      if (cap > 0 && flow >= cap - EPS) look.cls.push('is-full')
    }
    for (const id of state.visited) markNode(id, 'is-visited')
    if (state.cut) {
      const sSide = new Set(state.cut.sSide)
      for (const [id, look] of nodes) look.cls.push(sSide.has(id) ? 'side-s' : 'side-t')
      for (const id of state.cut.edges) markEdge(id, 'is-cut')
    }
  }

  if (result.kind === 'tarjan-scc' || result.kind === 'tarjan-bridges') {
    for (const [id, look] of nodes) {
      if (state.index[id] !== undefined) look.badge = `${state.index[id]}/${state.low[id]}`
      else look.cls.push('is-unseen')
    }
    for (const id of state.stack) markNode(id, 'on-stack')
    state.components.forEach((comp, k) => {
      if (comp.length > 1) out.hulls.push({ nodes: comp, color: k % HULL_COLORS })
      for (const id of comp) markNode(id, 'in-component')
    })
    for (const id of state.bridges) markEdge(id, 'is-bridge')
    for (const id of state.articulation) markNode(id, 'is-articulation')
  }

  return out
}
