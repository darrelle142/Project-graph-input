// Các thao tác thuần trên đồ thị: luôn trả về đồ thị mới, không sửa đồ thị cũ.
import { GraphError, type EdgeId, type Graph, type GraphEdge, type GraphNode, type NodeId } from './types.ts'

/** Ký tự không được có trong tên đỉnh, vì chúng là ký hiệu của các định dạng văn bản. */
const INVALID_LABEL = /[\s,;#()[\]{}:"'=<>]/u

export function labelProblem(label: string): string | null {
  if (label.length === 0) return 'Tên đỉnh không được để trống'
  const bad = INVALID_LABEL.exec(label)
  if (bad) {
    const ch = /\s/.test(bad[0]) ? 'khoảng trắng' : `ký tự "${bad[0]}"`
    return `Tên đỉnh "${label}" chứa ${ch}`
  }
  return null
}

export function createGraph(opts: Partial<Pick<Graph, 'directed' | 'weighted'>> = {}): Graph {
  return { directed: opts.directed ?? false, weighted: opts.weighted ?? false, nodes: [], edges: [] }
}

/** 0 → A, 25 → Z, 26 → AA, giống tên cột bảng tính. */
export function labelForIndex(index: number): string {
  let label = ''
  let n = index + 1
  while (n > 0) {
    const r = (n - 1) % 26
    label = String.fromCharCode(65 + r) + label
    n = Math.floor((n - 1) / 26)
  }
  return label
}

export function nextLabel(g: Graph): string {
  const used = new Set(g.nodes.map((n) => n.label))
  for (let i = 0; ; i++) {
    const label = labelForIndex(i)
    if (!used.has(label)) return label
  }
}

function nextId(prefix: string, ids: Iterable<string>): string {
  let max = 0
  for (const id of ids) {
    if (!id.startsWith(prefix)) continue
    const n = Number(id.slice(prefix.length))
    if (Number.isInteger(n) && n > max) max = n
  }
  return prefix + (max + 1)
}

export const nextNodeId = (g: Graph): NodeId =>
  nextId(
    'n',
    g.nodes.map((n) => n.id),
  )
export const nextEdgeId = (g: Graph): EdgeId =>
  nextId(
    'e',
    g.edges.map((e) => e.id),
  )

export const findNode = (g: Graph, id: NodeId) => g.nodes.find((n) => n.id === id)
export const findNodeByLabel = (g: Graph, label: string) => g.nodes.find((n) => n.label === label)
export const findEdge = (g: Graph, id: EdgeId) => g.edges.find((e) => e.id === id)

function requireNode(g: Graph, id: NodeId): GraphNode {
  const node = findNode(g, id)
  if (!node) throw new GraphError(`Không có đỉnh "${id}"`)
  return node
}

function requireEdge(g: Graph, id: EdgeId): GraphEdge {
  const edge = findEdge(g, id)
  if (!edge) throw new GraphError(`Không có cạnh "${id}"`)
  return edge
}

function assertLabelUsable(g: Graph, label: string, exceptId?: NodeId) {
  const problem = labelProblem(label)
  if (problem) throw new GraphError(problem)
  if (g.nodes.some((n) => n.label === label && n.id !== exceptId)) {
    throw new GraphError(`Tên đỉnh "${label}" đã được dùng`)
  }
}

export function addNode(g: Graph, node: Partial<GraphNode> = {}): Graph {
  const id = node.id ?? nextNodeId(g)
  if (findNode(g, id)) throw new GraphError(`Đỉnh "${id}" đã tồn tại`)
  const label = node.label ?? nextLabel(g)
  assertLabelUsable(g, label)
  return { ...g, nodes: [...g.nodes, { ...node, id, label }] }
}

export function updateNode(g: Graph, id: NodeId, patch: Partial<Omit<GraphNode, 'id'>>): Graph {
  requireNode(g, id)
  if (patch.label !== undefined) assertLabelUsable(g, patch.label, id)
  return { ...g, nodes: g.nodes.map((n) => (n.id === id ? { ...n, ...patch } : n)) }
}

export const moveNode = (g: Graph, id: NodeId, x: number, y: number) => updateNode(g, id, { x, y })

/** Xóa đỉnh cùng mọi cạnh nối với nó. */
export function removeNode(g: Graph, id: NodeId): Graph {
  requireNode(g, id)
  return {
    ...g,
    nodes: g.nodes.filter((n) => n.id !== id),
    edges: g.edges.filter((e) => e.from !== id && e.to !== id),
  }
}

export function addEdge(
  g: Graph,
  from: NodeId,
  to: NodeId,
  attrs: Partial<Pick<GraphEdge, 'id' | 'weight' | 'capacity'>> = {},
): Graph {
  requireNode(g, from)
  requireNode(g, to)
  const id = attrs.id ?? nextEdgeId(g)
  if (findEdge(g, id)) throw new GraphError(`Cạnh "${id}" đã tồn tại`)
  const edge: GraphEdge = { id, from, to }
  if (attrs.weight !== undefined) edge.weight = attrs.weight
  if (attrs.capacity !== undefined) edge.capacity = attrs.capacity
  return { ...g, edges: [...g.edges, edge] }
}

export function updateEdge(
  g: Graph,
  id: EdgeId,
  patch: Partial<Pick<GraphEdge, 'weight' | 'capacity'>>,
): Graph {
  requireEdge(g, id)
  return { ...g, edges: g.edges.map((e) => (e.id === id ? { ...e, ...patch } : e)) }
}

export function reverseEdge(g: Graph, id: EdgeId): Graph {
  requireEdge(g, id)
  return { ...g, edges: g.edges.map((e) => (e.id === id ? { ...e, from: e.to, to: e.from } : e)) }
}

export function removeEdge(g: Graph, id: EdgeId): Graph {
  requireEdge(g, id)
  return { ...g, edges: g.edges.filter((e) => e.id !== id) }
}

export const setDirected = (g: Graph, directed: boolean): Graph =>
  g.directed === directed ? g : { ...g, directed }

export const setWeighted = (g: Graph, weighted: boolean): Graph =>
  g.weighted === weighted ? g : { ...g, weighted }

/**
 * Chép tọa độ từ đồ thị cũ sang đồ thị mới theo tên đỉnh, cho những đỉnh chưa có tọa độ.
 * Dùng khi đồ thị được dựng lại từ văn bản/ma trận: đỉnh giữ nguyên chỗ trên canvas.
 */
export function carryPositions(prev: Graph, next: Graph): Graph {
  const old = new Map(prev.nodes.map((n) => [n.label, n]))
  let changed = false
  const nodes = next.nodes.map((n) => {
    const o = old.get(n.label)
    if ((n.x !== undefined && n.y !== undefined) || !o || o.x === undefined || o.y === undefined) return n
    changed = true
    return { ...n, x: o.x, y: o.y }
  })
  return changed ? { ...next, nodes } : next
}
