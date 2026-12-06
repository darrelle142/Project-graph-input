// Tarjan: thành phần liên thông mạnh (đồ thị có hướng), hoặc cầu và khớp (đồ thị vô hướng).
// Viết bằng ngăn xếp tường minh thay cho đệ quy, để đồ thị dài không làm tràn call stack.
import { adjacency, type Neighbor } from '../core/analysis.ts'
import type { EdgeId, Graph, NodeId } from '../core/types.ts'
import { namer, type AlgorithmRun, type TraceEvent } from './trace.ts'

export type TarjanMode = 'scc' | 'bridges'

export const PSEUDOCODE: Record<TarjanMode, string[]> = {
  scc: [
    'Với mỗi đỉnh v chưa thăm: DFS(v)',
    'DFS(u): index[u] ← low[u] ← bộ đếm++; đẩy u vào ngăn xếp',
    '    Với mỗi cạnh u → v:',
    '        Nếu v chưa thăm: DFS(v); low[u] ← min(low[u], low[v])',
    '        Nếu v còn trong ngăn xếp: low[u] ← min(low[u], index[v])',
    '    Nếu low[u] = index[u]:',
    '        Lấy khỏi ngăn xếp tới u: các đỉnh đó là một thành phần liên thông mạnh',
  ],
  bridges: [
    'Với mỗi đỉnh v chưa thăm: DFS(v)',
    'DFS(u): index[u] ← low[u] ← bộ đếm++',
    '    Với mỗi cạnh u – v, trừ cạnh vừa đi tới u:',
    '        Nếu v chưa thăm: DFS(v); low[u] ← min(low[u], low[v])',
    '            Nếu low[v] > index[u]: cạnh u – v là cầu',
    '            Nếu u không phải gốc và low[v] ≥ index[u]: u là khớp',
    '        Ngược lại: low[u] ← min(low[u], index[v])',
    'Gốc DFS là khớp nếu có từ 2 nhánh con trở lên',
  ],
}

export interface TarjanParams {
  mode?: TarjanMode
  /** Đỉnh bắt đầu DFS; các đỉnh chưa thăm còn lại đi theo thứ tự trong đồ thị. */
  source?: NodeId
}

export interface SccResult {
  kind: 'tarjan-scc'
  components: NodeId[][]
  componentOf: Record<NodeId, number>
  /** Đồ thị nén: mỗi thành phần là một đỉnh, cạnh giữa các thành phần (không lặp). */
  condensation: [number, number][]
  index: Record<NodeId, number>
  low: Record<NodeId, number>
}

export interface BridgesResult {
  kind: 'tarjan-bridges'
  bridges: EdgeId[]
  articulationPoints: NodeId[]
  index: Record<NodeId, number>
  low: Record<NodeId, number>
}

interface Frame {
  u: NodeId
  i: number
  via?: EdgeId
}

function rootOrder(g: Graph, source?: NodeId) {
  const ids = g.nodes.map((n) => n.id)
  return source !== undefined && ids.includes(source) ? [source, ...ids.filter((id) => id !== source)] : ids
}

export function* tarjanScc(g: Graph, params: TarjanParams = {}): AlgorithmRun<SccResult> {
  const name = namer(g)
  const adj = adjacency(g)
  const index: Record<NodeId, number> = {}
  const low: Record<NodeId, number> = {}
  const onStack = new Set<NodeId>()
  const stack: NodeId[] = []
  const components: NodeId[][] = []
  let counter = 0
  const frames: Frame[] = []
  function* enter(u: NodeId, via?: EdgeId): Generator<TraceEvent, void> {
    yield { type: 'line', line: 2 }
    index[u] = low[u] = counter++
    stack.push(u)
    onStack.add(u)
    frames.push({ u, i: 0, via })
    yield { type: 'discover', node: u, index: index[u], via }
    yield { type: 'push-stack', node: u }
  }

  for (const root of rootOrder(g, params.source)) {
    if (root in index) continue
    yield { type: 'line', line: 1 }
    yield { type: 'note', text: `Bắt đầu DFS từ ${name.node(root)}` }
    yield* enter(root)

    while (frames.length > 0) {
      const frame = frames[frames.length - 1]
      const { u } = frame
      const list: Neighbor[] = adj.get(u) ?? []
      if (frame.i < list.length) {
        const { to: v, edge } = list[frame.i++]
        yield { type: 'line', line: 3 }
        if (!(v in index)) {
          yield { type: 'line', line: 4 }
          yield { type: 'note', text: `Đi theo ${name.edge(u, v)} tới đỉnh mới ${name.node(v)}` }
          yield* enter(v, edge.id)
        } else if (onStack.has(v)) {
          yield { type: 'line', line: 5 }
          if (index[v] < low[u]) {
            low[u] = index[v]
            yield { type: 'low', node: u, low: low[u], via: edge.id }
            yield {
              type: 'note',
              text: `${name.edge(u, v)} quay về ${name.node(v)} còn trong ngăn xếp: low[${name.node(u)}] = ${low[u]}`,
            }
          }
        }
        continue
      }

      // u đã xét hết cạnh.
      frames.pop()
      yield { type: 'line', line: 6 }
      if (low[u] === index[u]) {
        yield { type: 'line', line: 7 }
        const comp: NodeId[] = []
        for (;;) {
          const w = stack.pop()!
          onStack.delete(w)
          comp.push(w)
          yield { type: 'pop-stack', node: w }
          if (w === u) break
        }
        components.push(comp)
        yield { type: 'found-scc', nodes: comp, component: components.length - 1 }
        yield {
          type: 'note',
          text: `low[${name.node(u)}] = index[${name.node(u)}]: thành phần {${comp.map(name.node).join(', ')}}`,
        }
      }
      const parent = frames[frames.length - 1]
      if (parent && low[u] < low[parent.u]) {
        yield { type: 'line', line: 4 }
        low[parent.u] = low[u]
        yield { type: 'low', node: parent.u, low: low[u], via: frame.via! }
      }
    }
  }

  const componentOf: Record<NodeId, number> = {}
  components.forEach((c, k) => c.forEach((id) => (componentOf[id] = k)))
  const seen = new Set<string>()
  const condensation: [number, number][] = []
  for (const e of g.edges) {
    const a = componentOf[e.from]
    const b = componentOf[e.to]
    if (a === b || seen.has(`${a},${b}`)) continue
    seen.add(`${a},${b}`)
    condensation.push([a, b])
  }
  yield { type: 'note', text: `Xong: ${components.length} thành phần liên thông mạnh` }
  return { kind: 'tarjan-scc', components, componentOf, condensation, index, low }
}

export function* tarjanBridges(g: Graph, params: TarjanParams = {}): AlgorithmRun<BridgesResult> {
  const name = namer(g)
  const adj = adjacency(g)
  const index: Record<NodeId, number> = {}
  const low: Record<NodeId, number> = {}
  const bridges: EdgeId[] = []
  const articulation = new Set<NodeId>()
  let counter = 0
  const frames: Frame[] = []
  function* enter(u: NodeId, via?: EdgeId): Generator<TraceEvent, void> {
    yield { type: 'line', line: 2 }
    index[u] = low[u] = counter++
    frames.push({ u, i: 0, via })
    yield { type: 'discover', node: u, index: index[u], via }
  }

  for (const root of rootOrder(g, params.source)) {
    if (root in index) continue
    yield { type: 'line', line: 1 }
    yield { type: 'note', text: `Bắt đầu DFS từ ${name.node(root)}` }
    let rootChildren = 0
    yield* enter(root)

    while (frames.length > 0) {
      const frame = frames[frames.length - 1]
      const { u } = frame
      const list = adj.get(u) ?? []
      if (frame.i < list.length) {
        const { to: v, edge } = list[frame.i++]
        // Bỏ đúng cạnh vừa đi tới (theo id), nên cạnh song song vẫn được tính là cạnh ngược.
        if (edge.id === frame.via || v === u) continue
        yield { type: 'line', line: 3 }
        if (!(v in index)) {
          yield { type: 'line', line: 4 }
          if (u === root) rootChildren++
          yield { type: 'note', text: `Đi theo ${name.edge(u, v)} tới đỉnh mới ${name.node(v)}` }
          yield* enter(v, edge.id)
        } else if (index[v] < low[u]) {
          yield { type: 'line', line: 7 }
          low[u] = index[v]
          yield { type: 'low', node: u, low: low[u], via: edge.id }
          yield {
            type: 'note',
            text: `Cạnh ngược ${name.edge(u, v)}: low[${name.node(u)}] = ${low[u]}`,
          }
        }
        continue
      }

      frames.pop()
      const parent = frames[frames.length - 1]
      if (!parent) continue
      const p = parent.u
      yield { type: 'line', line: 4 }
      if (low[u] < low[p]) {
        low[p] = low[u]
        yield { type: 'low', node: p, low: low[p], via: frame.via! }
      }
      yield { type: 'line', line: 5 }
      if (low[u] > index[p]) {
        bridges.push(frame.via!)
        yield { type: 'bridge', edge: frame.via! }
        yield {
          type: 'note',
          text: `low[${name.node(u)}] = ${low[u]} > index[${name.node(p)}] = ${index[p]}: ${name.edge(p, u)} là cầu`,
        }
      }
      yield { type: 'line', line: 6 }
      if (p !== root && low[u] >= index[p] && !articulation.has(p)) {
        articulation.add(p)
        yield { type: 'articulation', node: p }
        yield {
          type: 'note',
          text: `Bỏ ${name.node(p)} thì ${name.node(u)} bị tách ra: ${name.node(p)} là khớp`,
        }
      }
    }

    yield { type: 'line', line: 8 }
    if (rootChildren >= 2) {
      articulation.add(root)
      yield { type: 'articulation', node: root }
      yield {
        type: 'note',
        text: `Gốc ${name.node(root)} có ${rootChildren} nhánh con: ${name.node(root)} là khớp`,
      }
    }
  }

  // Giữ thứ tự khớp theo thứ tự đỉnh để kết quả ổn định.
  const articulationPoints = g.nodes.map((n) => n.id).filter((id) => articulation.has(id))
  yield { type: 'note', text: `Xong: ${bridges.length} cầu, ${articulationPoints.length} khớp` }
  return { kind: 'tarjan-bridges', bridges, articulationPoints, index, low }
}
