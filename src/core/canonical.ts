// So sánh hai đồ thị theo tên đỉnh, bỏ qua id và tọa độ.
// Dùng cho test round-trip.
import { formatNumber } from './formats/shared.ts'
import type { Graph, GraphEdge } from './types.ts'

export interface CanonicalGraph {
  directed: boolean
  weighted: boolean
  nodes: string[]
  edges: string[]
}

function edgeKey(g: Graph, e: GraphEdge, label: Map<string, string>): string {
  let a = label.get(e.from)!
  let b = label.get(e.to)!
  if (!g.directed && b < a) [a, b] = [b, a]
  let key = `${a}${g.directed ? '->' : '--'}${b}`
  if (g.weighted) key += ` w=${formatNumber(e.weight ?? 1)}`
  if (e.capacity !== undefined) key += ` c=${formatNumber(e.capacity)}`
  return key
}

export function canonicalize(g: Graph): CanonicalGraph {
  const label = new Map(g.nodes.map((n) => [n.id, n.label]))
  return {
    directed: g.directed,
    weighted: g.weighted,
    nodes: g.nodes.map((n) => n.label).sort(),
    edges: g.edges.map((e) => edgeKey(g, e, label)).sort(),
  }
}

export function sameGraph(a: Graph, b: Graph): boolean {
  return JSON.stringify(canonicalize(a)) === JSON.stringify(canonicalize(b))
}
