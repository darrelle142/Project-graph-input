import type { EdgeId, Graph, GraphEdge, NodeId } from './types.ts'

export type GraphWarningKind = 'self-loop' | 'parallel-edge' | 'isolated-node'

export interface GraphWarning {
  kind: GraphWarningKind
  message: string
  nodeIds?: NodeId[]
  edgeIds?: EdgeId[]
}

export const edgeWeight = (e: GraphEdge) => e.weight ?? 1
export const edgeCapacity = (e: GraphEdge) => e.capacity ?? e.weight ?? 1

/** Khóa của cặp đỉnh: có hướng thì giữ thứ tự, vô hướng thì sắp xếp. */
export function endpointKey(g: Graph, e: GraphEdge): string {
  if (g.directed || e.from <= e.to) return `${e.from}\u0000${e.to}`
  return `${e.to}\u0000${e.from}`
}

export interface Neighbor {
  to: NodeId
  edge: GraphEdge
}

/** Danh sách kề theo id. Vô hướng thì mỗi cạnh xuất hiện ở cả hai đầu. */
export function adjacency(g: Graph): Map<NodeId, Neighbor[]> {
  const adj = new Map<NodeId, Neighbor[]>(g.nodes.map((n) => [n.id, []]))
  for (const e of g.edges) {
    adj.get(e.from)?.push({ to: e.to, edge: e })
    if (!g.directed && e.from !== e.to) adj.get(e.to)?.push({ to: e.from, edge: e })
  }
  return adj
}

/** Những điểm bất thường người dùng nên biết, nhưng không phải lỗi. */
export function analyzeGraph(g: Graph): GraphWarning[] {
  const warnings: GraphWarning[] = []
  const label = new Map(g.nodes.map((n) => [n.id, n.label]))
  const arrow = g.directed ? '→' : '–'

  const loops = g.edges.filter((e) => e.from === e.to)
  if (loops.length > 0) {
    warnings.push({
      kind: 'self-loop',
      message: `Có ${loops.length} khuyên (cạnh nối đỉnh với chính nó): ${loops.map((e) => label.get(e.from)).join(', ')}`,
      edgeIds: loops.map((e) => e.id),
    })
  }

  const groups = new Map<string, GraphEdge[]>()
  for (const e of g.edges) {
    const key = endpointKey(g, e)
    const list = groups.get(key)
    if (list) list.push(e)
    else groups.set(key, [e])
  }
  for (const list of groups.values()) {
    if (list.length < 2) continue
    const e = list[0]
    warnings.push({
      kind: 'parallel-edge',
      message: `Có ${list.length} cạnh trùng ${label.get(e.from)}${arrow}${label.get(e.to)}`,
      edgeIds: list.map((x) => x.id),
    })
  }

  const touched = new Set(g.edges.flatMap((e) => [e.from, e.to]))
  const isolated = g.nodes.filter((n) => !touched.has(n.id))
  if (isolated.length > 0 && g.nodes.length > 1) {
    warnings.push({
      kind: 'isolated-node',
      message: `Có ${isolated.length} đỉnh cô lập: ${isolated.map((n) => n.label).join(', ')}`,
      nodeIds: isolated.map((n) => n.id),
    })
  }
  return warnings
}

/** Ví dụ: "5 đỉnh, 6 cạnh, vô hướng, có trọng số". */
export function graphSummary(g: Graph): string {
  return [
    `${g.nodes.length} đỉnh`,
    `${g.edges.length} cạnh`,
    g.directed ? 'có hướng' : 'vô hướng',
    g.weighted ? 'có trọng số' : 'không trọng số',
  ].join(', ')
}
