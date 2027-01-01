// Đối chiếu 3 thuật toán với lời giải đúng tính bằng cách khác (chậm nhưng hiển nhiên đúng),
// và kiểm tra phát lại trace cho ra đúng kết quả cuối cùng.
import { describe, expect, it } from 'vitest'
import { edgeCapacity } from '../core/analysis.ts'
import { parseEdgeList } from '../core/formats/edgeList.ts'
import { generateGraph, type GeneratorParams } from '../core/generators.ts'
import type { Graph, NodeId } from '../core/types.ts'
import { dijkstra } from './dijkstra.ts'
import { edmondsKarp } from './maxFlow.ts'
import { PSEUDOCODE } from './pseudocode.ts'
import { ALGORITHMS, algorithmInfo, resolveParams } from './registry.ts'
import { replay } from './replay.ts'
import { tarjanBridges, tarjanScc } from './tarjan.ts'
import { MAX_EVENTS, runAlgorithm, TraceLimitError, type TraceEvent } from './trace.ts'

const g = (text: string) => parseEdgeList(text).graph
const id = (graph: Graph, label: string) => graph.nodes.find((n) => n.label === label)!.id
const labels = (graph: Graph, ids: NodeId[]) => ids.map((x) => graph.nodes.find((n) => n.id === x)!.label)

/** 25 đồ thị sinh ngẫu nhiên có seed, đủ loại: thưa/dày, có/không hướng, có cả trọng số 0. */
function corpus(base: Partial<GeneratorParams>): Graph[] {
  const out: Graph[] = []
  for (let seed = 1; seed <= 25; seed++) {
    out.push(
      generateGraph({
        kind: 'random',
        n: 2 + (seed % 9),
        density: [0.1, 0.25, 0.5, 0.9][seed % 4],
        directed: seed % 2 === 0,
        weighted: true,
        minWeight: 0,
        maxWeight: 9,
        seed,
        ...base,
      }),
    )
  }
  return out
}

function linesInRange(events: TraceEvent[], code: string[]) {
  const lines = events.flatMap((e) => (e.type === 'line' ? [e.line] : []))
  expect(lines.length).toBeGreaterThan(0)
  expect(lines.every((l) => l >= 1 && l <= code.length)).toBe(true)
}

// ---------- Lời giải tham chiếu ----------

function bellmanFord(graph: Graph, source: NodeId) {
  const dist: Record<NodeId, number> = Object.fromEntries(graph.nodes.map((n) => [n.id, Infinity]))
  dist[source] = 0
  const w = (e: Graph['edges'][number]) => (graph.weighted ? (e.weight ?? 1) : 1)
  for (let i = 0; i < graph.nodes.length; i++)
    for (const e of graph.edges) {
      if (dist[e.from] + w(e) < dist[e.to]) dist[e.to] = dist[e.from] + w(e)
      if (!graph.directed && dist[e.to] + w(e) < dist[e.from]) dist[e.from] = dist[e.to] + w(e)
    }
  return dist
}

/** Lát cắt hẹp nhất bằng cách thử mọi tập S chứa s mà không chứa t. */
function bruteMinCut(graph: Graph, s: NodeId, t: NodeId) {
  const others = graph.nodes.map((n) => n.id).filter((x) => x !== s && x !== t)
  let best = Infinity
  for (let mask = 0; mask < 1 << others.length; mask++) {
    const S = new Set([s, ...others.filter((_, i) => mask & (1 << i))])
    let cap = 0
    for (const e of graph.edges) if (S.has(e.from) && !S.has(e.to)) cap += edgeCapacity(e)
    best = Math.min(best, cap)
  }
  return best
}

function reach(graph: Graph, from: NodeId, skipEdge?: string, skipNode?: NodeId) {
  const seen = new Set([from])
  const stack = [from]
  while (stack.length) {
    const u = stack.pop()!
    for (const e of graph.edges) {
      if (e.id === skipEdge) continue
      const nexts = graph.directed
        ? e.from === u
          ? [e.to]
          : []
        : e.from === u
          ? [e.to]
          : e.to === u
            ? [e.from]
            : []
      for (const v of nexts)
        if (v !== skipNode && !seen.has(v)) {
          seen.add(v)
          stack.push(v)
        }
    }
  }
  return seen
}

function bruteScc(graph: Graph) {
  const r = new Map(graph.nodes.map((n) => [n.id, reach(graph, n.id)]))
  const comps = new Map<string, NodeId[]>()
  for (const n of graph.nodes) {
    const key = graph.nodes
      .filter((m) => r.get(n.id)!.has(m.id) && r.get(m.id)!.has(n.id))
      .map((m) => m.id)
      .join(',')
    comps.set(key, [...(comps.get(key) ?? []), n.id])
  }
  return [...comps.values()]
}

function componentCount(graph: Graph, skipEdge?: string, skipNode?: NodeId) {
  const seen = new Set<NodeId>()
  let count = 0
  for (const n of graph.nodes) {
    if (n.id === skipNode || seen.has(n.id)) continue
    count++
    for (const x of reach(graph, n.id, skipEdge, skipNode)) seen.add(x)
  }
  return count
}

const sortSets = (sets: NodeId[][]) =>
  sets.map((c) => [...c].sort()).sort((a, b) => a.join().localeCompare(b.join()))

// ---------- Dijkstra ----------

it('mã giả: mỗi dòng tối đa 40 ký tự để không tràn cửa sổ', () => {
  for (const line of Object.values(PSEUDOCODE).flat()) expect(line.length).toBeLessThanOrEqual(40)
})

describe('Dijkstra', () => {
  it('ví dụ nhỏ: khoảng cách và đường đi', () => {
    const graph = g('A B 4\nA C 1\nC B 2\nB D 5\nC D 8')
    const { result, events } = runAlgorithm(
      dijkstra(graph, { source: id(graph, 'A'), target: id(graph, 'D') }),
    )
    expect(labels(graph, result.path!.nodes)).toEqual(['A', 'C', 'B', 'D'])
    expect(result.path!.length).toBe(8)
    linesInRange(events, PSEUDOCODE.dijkstra)
    expect(
      events.some((e) => e.type === 'note' && e.text.includes('giảm khoảng cách của B từ 4 xuống 3')),
    ).toBe(true)
  })

  it.each(corpus({}).map((graph, i) => [i + 1, graph] as const))(
    'khớp Bellman-Ford trên đồ thị ngẫu nhiên #%i',
    (_, graph) => {
      for (const source of graph.nodes.slice(0, 3).map((n) => n.id)) {
        const { result, events } = runAlgorithm(dijkstra(graph, { source }))
        expect(result.dist).toEqual(bellmanFord(graph, source))
        // Phát lại trace ra đúng khoảng cách và thứ tự chốt.
        const state = replay(events)
        const finite = Object.fromEntries(Object.entries(result.dist).filter(([, d]) => d < Infinity))
        expect(state.dist).toEqual(finite)
        expect(state.settled).toEqual(result.settled)
        expect(state.queue).toEqual([])
      }
    },
  )

  it('có đỉnh đích: dừng sớm, đường đi hợp lệ và ngắn nhất', () => {
    for (const graph of corpus({ directed: false })) {
      const source = graph.nodes[0].id
      const target = graph.nodes[graph.nodes.length - 1].id
      const ref = bellmanFord(graph, source)
      const { result } = runAlgorithm(dijkstra(graph, { source, target }))
      if (ref[target] === Infinity) {
        expect(result.path).toBeNull()
        continue
      }
      expect(result.path!.length).toBe(ref[target])
      const byId = new Map(graph.edges.map((e) => [e.id, e]))
      const total = result.path!.edges.reduce((s, e) => s + (byId.get(e)!.weight ?? 1), 0)
      expect(total).toBe(ref[target])
      expect(result.path!.nodes[0]).toBe(source)
    }
  })

  it('trường hợp biên: một đỉnh, nguồn trùng đích, không liên thông, không trọng số', () => {
    const one = g('A')
    expect(runAlgorithm(dijkstra(one, { source: one.nodes[0].id })).result.dist).toEqual({ n1: 0 })
    const same = g('A B 3')
    const r = runAlgorithm(dijkstra(same, { source: 'n1', target: 'n1' })).result
    expect(r.path).toEqual({ nodes: ['n1'], edges: [], length: 0 })
    const split = g('A B 1\nC D 1')
    const s = runAlgorithm(dijkstra(split, { source: id(split, 'A'), target: id(split, 'D') })).result
    expect([s.dist[id(split, 'C')], s.path]).toEqual([Infinity, null])
    const plain = g('A B\nB C\nA C')
    expect(runAlgorithm(dijkstra(plain, { source: 'n1' })).result.dist).toEqual({ n1: 0, n2: 1, n3: 1 })
  })

  it('đồ thị có hướng chỉ đi theo chiều mũi tên; bỏ qua khuyên', () => {
    const graph = g('A -> B 1\nC -> B 1\nB -> B 0')
    const r = runAlgorithm(dijkstra(graph, { source: id(graph, 'A') })).result
    expect(r.dist[id(graph, 'C')]).toBe(Infinity)
    expect(r.dist[id(graph, 'B')]).toBe(1)
  })
})

// ---------- Luồng cực đại ----------

function checkFlow(graph: Graph, s: NodeId, t: NodeId) {
  const { result, events } = runAlgorithm(edmondsKarp(graph, { source: s, target: t }))
  expect(result.value).toBeCloseTo(bruteMinCut(graph, s, t), 9)
  expect(result.cut.capacity).toBeCloseTo(result.value, 9)
  expect(result.cut.sSide).toContain(s)
  expect(result.cut.sSide).not.toContain(t)
  for (const e of graph.edges) {
    expect(result.flow[e.id]).toBeGreaterThanOrEqual(-1e-9)
    expect(result.flow[e.id]).toBeLessThanOrEqual(edgeCapacity(e) + 1e-9)
  }
  // Bảo toàn luồng: vào = ra ở mọi đỉnh trừ s, t.
  for (const n of graph.nodes) {
    if (n.id === s || n.id === t) continue
    let balance = 0
    for (const e of graph.edges) {
      if (e.to === n.id) balance += result.flow[e.id]
      if (e.from === n.id) balance -= result.flow[e.id]
    }
    expect(balance).toBeCloseTo(0, 9)
  }
  // Phát lại trace.
  const state = replay(events)
  expect(state.total).toBe(result.value)
  for (const [edge, f] of Object.entries(result.flow)) expect(state.flow[edge] ?? 0).toBe(f)
  expect(state.cut).toEqual(result.cut)
  linesInRange(events, PSEUDOCODE['max-flow'])
  return result
}

describe('Luồng cực đại (Edmonds-Karp)', () => {
  it('ví dụ kinh điển: luồng 23', () => {
    const graph = g(
      '# directed\ns v1 16\ns v2 13\nv1 v3 12\nv2 v1 4\nv2 v4 14\nv3 v2 9\nv3 t 20\nv4 v3 7\nv4 t 4',
    )
    const r = checkFlow(graph, id(graph, 's'), id(graph, 't'))
    expect(r.value).toBe(23)
    expect(labels(graph, r.cut.sSide).sort()).toEqual(['s', 'v1', 'v2', 'v4'])
  })

  it('đi ngược cạnh để trả bớt luồng', () => {
    // Đường đầu tiên s→a→b→t chặn mất đường tốt; phải trả lại luồng trên a→b.
    const graph = g('# directed\ns a 1\ns b 1\na b 1\na t 1\nb t 1')
    const { events, result } = runAlgorithm(
      edmondsKarp(graph, { source: id(graph, 's'), target: id(graph, 't') }),
    )
    expect(result.value).toBe(2)
    expect(events.filter((e) => e.type === 'augment')).toHaveLength(2)
  })

  it.each(corpus({ directed: true, n: 7 }).map((graph, i) => [i + 1, graph] as const))(
    'khớp lát cắt vét cạn trên đồ thị ngẫu nhiên #%i',
    (_, graph) => {
      checkFlow(graph, graph.nodes[0].id, graph.nodes[graph.nodes.length - 1].id)
    },
  )

  it('mạng luồng sinh mẫu', () => {
    for (let seed = 1; seed <= 5; seed++) {
      const graph = generateGraph({ kind: 'flow-network', n: 9, density: 0.4, seed })
      checkFlow(graph, id(graph, 's'), id(graph, 't'))
    }
  })

  it('trường hợp biên: không có đường, khả năng 0, số lẻ, cạnh trùng, khuyên, ưu tiên capacity', () => {
    expect(checkFlow(g('# directed\ns a 5\nt a 5'), 'n1', 'n3').value).toBe(0)
    expect(checkFlow(g('# directed\ns t 0'), 'n1', 'n2').value).toBe(0)
    expect(checkFlow(g('# directed\ns a 2.5\na t 1.25\ns t 0.1'), 'n1', 'n3').value).toBeCloseTo(1.35)
    expect(checkFlow(g('# directed\ns t 2\ns t 3\ns s 9'), 'n1', 'n2').value).toBe(5)
    const withCapacity: Graph = {
      ...g('# directed\ns t 1'),
      edges: [{ id: 'e1', from: 'n1', to: 'n2', weight: 1, capacity: 7 }],
    }
    expect(checkFlow(withCapacity, 'n1', 'n2').value).toBe(7)
  })

  it('đỉnh phát trùng đỉnh thu thì báo lỗi thay vì lặp vô hạn', () => {
    expect(() => runAlgorithm(edmondsKarp(g('# directed\ns t 1'), { source: 'n1', target: 'n1' }))).toThrow(
      'khác nhau',
    )
  })
})

// ---------- Tarjan ----------

describe('Tarjan: thành phần liên thông mạnh', () => {
  it('ví dụ nhỏ', () => {
    const graph = g('# directed\nA B\nB C\nC A\nC D\nD E\nE D\nF')
    const { result, events } = runAlgorithm(tarjanScc(graph))
    expect(sortSets(result.components.map((c) => labels(graph, c)))).toEqual([
      ['A', 'B', 'C'],
      ['D', 'E'],
      ['F'],
    ])
    linesInRange(events, PSEUDOCODE['tarjan-scc'])
    // Thành phần {D,E} được tìm thấy trước {A,B,C}: thứ tự topo ngược.
    expect(labels(graph, result.components[0]).sort()).toEqual(['D', 'E'])
  })

  it.each(corpus({ directed: true }).map((graph, i) => [i + 1, graph] as const))(
    'khớp bao đóng bắc cầu trên đồ thị ngẫu nhiên #%i',
    (_, graph) => {
      const { result, events } = runAlgorithm(
        tarjanScc(graph, { source: graph.nodes[graph.nodes.length - 1].id }),
      )
      expect(sortSets(result.components)).toEqual(sortSets(bruteScc(graph)))
      // Đồ thị nén: cạnh luôn đi từ thành phần tìm sau tới thành phần tìm trước.
      expect(result.condensation.every(([a, b]) => a > b)).toBe(true)
      const state = replay(events)
      expect(state.components).toEqual(result.components)
      expect(state.stack).toEqual([])
      expect(state.low).toEqual(result.low)
    },
  )

  it('đồ thị rỗng và một đỉnh', () => {
    const empty: Graph = { directed: true, weighted: false, nodes: [], edges: [] }
    expect(runAlgorithm(tarjanScc(empty)).result.components).toEqual([])
    expect(runAlgorithm(tarjanScc(g('# directed\nA'))).result.components).toEqual([['n1']])
  })

  it('chuỗi dài không làm tràn call stack', () => {
    const graph = generateGraph({ kind: 'path', n: 200, directed: true, seed: 1 })
    const long: Graph = {
      ...graph,
      edges: [...graph.edges, { id: 'back', from: graph.nodes[199].id, to: graph.nodes[0].id }],
    }
    expect(runAlgorithm(tarjanScc(long)).result.components).toHaveLength(1)
  })
})

describe('Tarjan: cầu và khớp', () => {
  it('ví dụ nhỏ', () => {
    const graph = g('A B\nB C\nC A\nC D\nD E\nE F\nF D')
    const { result, events } = runAlgorithm(tarjanBridges(graph))
    expect(
      result.bridges
        .map((e) => graph.edges.find((x) => x.id === e)!)
        .map((e) => labels(graph, [e.from, e.to])),
    ).toEqual([['C', 'D']])
    expect(labels(graph, result.articulationPoints)).toEqual(['C', 'D'])
    linesInRange(events, PSEUDOCODE['tarjan-bridges'])
  })

  it.each(corpus({ directed: false, density: 0.2 }).map((graph, i) => [i + 1, graph] as const))(
    'khớp cách thử bỏ từng cạnh, từng đỉnh trên đồ thị ngẫu nhiên #%i',
    (_, graph) => {
      const { result, events } = runAlgorithm(tarjanBridges(graph, { source: graph.nodes[1]?.id }))
      const base = componentCount(graph)
      const bridges = graph.edges.filter((e) => componentCount(graph, e.id) > base).map((e) => e.id)
      expect([...result.bridges].sort()).toEqual(bridges.sort())
      const degree = (v: NodeId) =>
        graph.edges.filter((e) => e.from !== e.to && (e.from === v || e.to === v)).length
      const cut = graph.nodes
        .filter((n) => componentCount(graph, undefined, n.id) > base - (degree(n.id) === 0 ? 1 : 0))
        .map((n) => n.id)
      expect(result.articulationPoints).toEqual(cut)
      const state = replay(events)
      expect(state.bridges).toEqual(result.bridges)
      expect([...state.articulation].sort()).toEqual([...result.articulationPoints].sort())
    },
  )

  it('cạnh song song không phải cầu; khuyên bị bỏ qua; gốc có hai nhánh là khớp', () => {
    const parallel = g('A B\nA B\nB C\nC C')
    const r = runAlgorithm(tarjanBridges(parallel)).result
    expect(r.bridges.map((e) => parallel.edges.find((x) => x.id === e)!.to)).toEqual([id(parallel, 'C')])
    expect(labels(parallel, r.articulationPoints)).toEqual(['B'])
    const star = g('A B\nA C')
    expect(labels(star, runAlgorithm(tarjanBridges(star)).result.articulationPoints)).toEqual(['A'])
  })
})

// ---------- Trace, registry ----------

describe('trace và registry', () => {
  it('runAlgorithm chặn trace quá dài', () => {
    function* forever() {
      for (;;) yield { type: 'note', text: 'x' } as TraceEvent
    }
    expect(() => runAlgorithm(forever())).toThrow(TraceLimitError)
    expect(MAX_EVENTS).toBeGreaterThan(100_000)
  })

  it('tham số mặc định: s và t theo tên, đỉnh đã xóa thì quay về mặc định', () => {
    const graph = generateGraph({ kind: 'flow-network', n: 6, seed: 2 })
    const flow = algorithmInfo('max-flow')
    expect(resolveParams(flow, graph, {})).toEqual({ source: id(graph, 's'), target: id(graph, 't') })
    expect(resolveParams(flow, graph, { source: 'gone', target: graph.nodes[1].id })).toEqual({
      source: id(graph, 's'),
      target: graph.nodes[1].id,
    })
    const dj = algorithmInfo('dijkstra')
    expect(resolveParams(dj, graph, { target: undefined })).toEqual({
      source: graph.nodes[0].id,
      target: undefined,
    })
  })

  it('kiểm tra điều kiện theo từng thuật toán', () => {
    const undirected = g('A B -2')
    expect(algorithmInfo('dijkstra').validate(undirected, { source: 'n1' })[0].message).toMatch('trọng số âm')
    expect(algorithmInfo('max-flow').validate(undirected, { source: 'n1', target: 'n2' })[0].message).toMatch(
      'có hướng',
    )
    const tarjan = algorithmInfo('tarjan')
    expect(tarjan.validate(undirected, { mode: 'auto' })).toEqual([])
    expect(tarjan.validate(undirected, { mode: 'scc' })[0].message).toMatch('có hướng')
  })

  it('tải lười từng thuật toán và chạy được', async () => {
    const directed = g('# directed\ns a 3\na t 2\nt s 1')
    for (const info of ALGORITHMS) {
      const prepare = await info.load()
      const params = resolveParams(info, directed, {})
      expect(info.validate(directed, params).filter((i) => i.severity === 'error')).toEqual([])
      const { result } = runAlgorithm(prepare(directed, params))
      expect(result.kind).toBe(info.key === 'tarjan' ? 'tarjan-scc' : info.key)
      expect(info.kind(directed, params)).toBe(result.kind)
    }
  })
})
