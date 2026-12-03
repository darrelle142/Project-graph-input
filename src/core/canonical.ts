// So sánh hai đồ thị theo tên đỉnh, bỏ qua id và tọa độ.
// Dùng cho test round-trip và để chấm bài nhập ở chặng 5 (nghiên cứu người dùng).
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

export interface GraphDiff {
  missingNodes: string[]
  extraNodes: string[]
  missingEdges: string[]
  extraEdges: string[]
}

/** Hiệu hai đa tập: phần tử có trong `a` mà không có (đủ số lần) trong `b`. */
function minus(a: string[], b: string[]): string[] {
  const count = new Map<string, number>()
  for (const x of b) count.set(x, (count.get(x) ?? 0) + 1)
  return a.filter((x) => {
    const c = count.get(x) ?? 0
    if (c === 0) return true
    count.set(x, c - 1)
    return false
  })
}

export function diffGraphs(expected: Graph, actual: Graph): GraphDiff {
  const e = canonicalize(expected)
  const a = canonicalize({ ...actual, directed: expected.directed, weighted: expected.weighted })
  return {
    missingNodes: minus(e.nodes, a.nodes),
    extraNodes: minus(a.nodes, e.nodes),
    missingEdges: minus(e.edges, a.edges),
    extraEdges: minus(a.edges, e.edges),
  }
}

export function sameGraph(a: Graph, b: Graph): boolean {
  return JSON.stringify(canonicalize(a)) === JSON.stringify(canonicalize(b))
}
