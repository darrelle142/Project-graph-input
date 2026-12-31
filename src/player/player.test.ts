// Chặng 7: chia trace thành bước, tô canvas theo từng bước, trạng thái trình phát trong store.
import { describe, expect, it } from 'vitest'
import { dijkstra } from '../algorithms/dijkstra.ts'
import { edmondsKarp } from '../algorithms/maxFlow.ts'
import { executeAlgorithm } from '../algorithms/registry.ts'
import { tarjanBridges, tarjanScc } from '../algorithms/tarjan.ts'
import { runAlgorithm } from '../algorithms/trace.ts'
import { parseEdgeList } from '../core/formats/edgeList.ts'
import { addNode, moveNode } from '../core/operations.ts'
import { createGraphStore } from '../store/graphStore.ts'
import { convexHull } from '../viz/geometry.ts'
import { buildOverlay } from '../viz/overlay.ts'
import { frameAt, stepEnds } from './steps.ts'

const g = (text: string, directed = false) => ({ ...parseEdgeList(text).graph, directed })
const idOf = (graph: ReturnType<typeof g>, label: string) => graph.nodes.find((n) => n.label === label)!.id

describe('chia bước', () => {
  const graph = g('A B 4\nA C 1\nC B 2\nB D 5')
  const { events, result } = runAlgorithm(dijkstra(graph, { source: idOf(graph, 'A') }))
  const ends = stepEnds(events)

  it('bắt đầu từ 0, tăng dần, kết thúc ở cuối trace; mỗi bước có đúng một lời giải thích', () => {
    expect(ends[0]).toBe(0)
    expect(ends.at(-1)).toBe(events.length)
    for (let k = 1; k < ends.length; k++) {
      expect(ends[k]).toBeGreaterThan(ends[k - 1])
      expect(events.slice(ends[k - 1], ends[k]).filter((e) => e.type === 'note')).toHaveLength(1)
    }
    expect(stepEnds(events)).toBe(ends) // lấy từ bộ nhớ đệm
  })

  it('bước "giảm khoảng cách" gồm cạnh vừa xét và việc đưa đỉnh vào hàng đợi', () => {
    const k = ends.findIndex(
      (_, i) => i > 0 && frameAt(events, i).state.note?.includes('giảm khoảng cách của C'),
    )
    const f = frameAt(events, k)
    expect(f.state.queue.some((q) => q.node === idOf(graph, 'C'))).toBe(true)
    expect(f.state.line).toBe(10)
    expect(f.current.some((e) => e.type === 'relax')).toBe(true)
    expect(f.current.at(-1)?.type).toBe('pq-push')
  })

  it('bước cuối cho đúng kết quả; bước ngoài khoảng bị giới hạn', () => {
    const f = frameAt(events, 9999)
    expect(f.last).toBe(true)
    expect(f.state.dist).toEqual(result.dist)
    expect(frameAt(events, -3).state.line).toBe(0)
    expect(frameAt(events, 0).current).toEqual([])
  })
})

describe('lớp phủ canvas', () => {
  it('Dijkstra: đỉnh đã chốt có màu nhiệt, cuối cùng đường tới đích sáng và có hạt chạy', () => {
    const graph = g('A B 4\nA C 1\nC B 2\nB D 5\nA E 9')
    const { events, result } = runAlgorithm(
      dijkstra(graph, { source: idOf(graph, 'A'), target: idOf(graph, 'D') }),
    )
    const f = frameAt(events, 9999)
    const o = buildOverlay(graph, result, f.state, f.current, true)
    expect(o.nodes.get(idOf(graph, 'A'))).toMatchObject({ badge: '0', heat: 0 })
    expect(o.nodes.get(idOf(graph, 'D'))!.heat).toBe(1)
    const pathEdges = [...o.edges].filter(([, l]) => l.cls.includes('is-path')).map(([id]) => id)
    expect(pathEdges).toEqual(result.path!.edges)
    expect(o.flows.map((x) => x.edge)).toEqual(result.path!.edges)
    expect([...o.edges.values()].filter((l) => l.cls.includes('is-dim')).length).toBeGreaterThan(0)

    // Bước có relax: cạnh đang xét sáng lên, hạt chạy từ đỉnh vừa chốt.
    const ends = stepEnds(events)
    const k = ends.findIndex((_, i) => frameAt(events, i).current.some((e) => e.type === 'relax'))
    const mid = frameAt(events, k)
    const relax = mid.current.find((e) => e.type === 'relax')!
    const om = buildOverlay(graph, result, mid.state, mid.current, false)
    expect(om.flows).toContainEqual({
      edge: relax.type === 'relax' && relax.edge,
      from: relax.type === 'relax' && relax.from,
    })
    expect(om.nodes.get(idOf(graph, 'E'))!.badge).toMatch(/∞|9/)
  })

  it('luồng cực đại: ống có nhãn luồng/khả năng, ống đầy, lát cắt chia hai vùng', () => {
    const graph = g('s a 3\na t 2\ns t 1', true)
    const { events, result } = runAlgorithm(
      edmondsKarp(graph, { source: idOf(graph, 's'), target: idOf(graph, 't') }),
    )
    const f = frameAt(events, 9999)
    const o = buildOverlay(graph, result, f.state, f.current, true)
    const at = (from: string, to: string) =>
      o.edges.get(graph.edges.find((e) => e.from === idOf(graph, from) && e.to === idOf(graph, to))!.id)!
    expect(at('a', 't')).toMatchObject({ label: '2/2', pipe: { fill: 1 } })
    expect(at('a', 't').cls).toContain('is-full')
    expect(at('s', 'a').label).toBe('2/3')
    expect(o.nodes.get(idOf(graph, 's'))!.cls).toContain('side-s')
    expect(o.nodes.get(idOf(graph, 't'))!.cls).toContain('side-t')
    expect(at('a', 't').cls).toContain('is-cut')

    const ends = stepEnds(events)
    const k = ends.findIndex((_, i) => frameAt(events, i).current.some((e) => e.type === 'augment'))
    const mid = frameAt(events, k)
    const om = buildOverlay(graph, result, mid.state, mid.current, false)
    expect(om.flows.length).toBeGreaterThan(0)
    expect(om.flows[0].from).toBe(idOf(graph, 's'))
  })

  it('Tarjan: index/low dưới đỉnh, vùng bao cho thành phần nhiều đỉnh, cầu và khớp', () => {
    const graph = g('A B\nB C\nC A\nC D', true)
    const scc = runAlgorithm(tarjanScc(graph))
    const f = frameAt(scc.events, 9999)
    const o = buildOverlay(graph, scc.result, f.state, f.current, true)
    expect(o.hulls).toHaveLength(1)
    expect([...o.hulls[0].nodes].sort()).toEqual(
      [idOf(graph, 'A'), idOf(graph, 'B'), idOf(graph, 'C')].sort(),
    )
    expect(o.nodes.get(idOf(graph, 'A'))!.badge).toBe('0/0')
    const start = frameAt(scc.events, 1)
    expect(
      buildOverlay(graph, scc.result, start.state, start.current, false).nodes.get(idOf(graph, 'D'))!.cls,
    ).toContain('is-unseen')

    const ug = g('A B\nB C\nC A\nC D')
    const br = runAlgorithm(tarjanBridges(ug))
    const fb = frameAt(br.events, 9999)
    const ob = buildOverlay(ug, br.result, fb.state, fb.current, true)
    expect([...ob.edges].filter(([, l]) => l.cls.includes('is-bridge'))).toHaveLength(1)
    expect(ob.nodes.get(idOf(ug, 'C'))!.cls).toContain('is-articulation')
  })

  it('bao lồi bỏ điểm nằm trong', () => {
    const hull = convexHull([
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 5, y: 3 },
      { x: 10, y: 10 },
      { x: 0, y: 10 },
    ])
    expect(hull).toHaveLength(4)
    expect(convexHull([{ x: 1, y: 1 }])).toHaveLength(1)
  })
})

describe('trình phát trong store', () => {
  async function setup() {
    const graph = g('A B 4\nA C 1\nC B 2')
    const store = createGraphStore({ initial: graph })
    const exec = await executeAlgorithm(graph, 'dijkstra', { source: graph.nodes[0].id })
    store.getState().setRun({ key: 'dijkstra', params: { source: graph.nodes[0].id }, graph, ...exec })
    return { store, total: stepEnds(exec.events).length - 1 }
  }

  it('mở, tua, tự dừng ở bước cuối, phát lại từ đầu', async () => {
    const { store, total } = await setup()
    const s = () => store.getState()
    s().openPlayer()
    expect(s().player).toEqual({ step: 0, playing: true })
    s().setStep(total + 50)
    expect(s().player).toEqual({ step: total, playing: false })
    s().setPlaying(true)
    expect(s().player).toEqual({ step: 0, playing: true })
    s().setStep(-4)
    expect(s().player!.step).toBe(0)
    s().setSpeed(2)
    expect(s().speed).toBe(2)
  })

  it('kéo đỉnh giữ trình phát; sửa cấu trúc, chạy lại hoặc đổi thuật toán thì đóng', async () => {
    const { store } = await setup()
    const s = () => store.getState()
    s().openPlayer()
    s().commit((x) => moveNode(x, x.nodes[0].id, 500, 500), 'canvas')
    expect(s().player).not.toBeNull()
    s().commit((x) => addNode(x), 'canvas')
    expect(s().player).toBeNull()
    s().undo()
    s().openPlayer()
    s().setAlgorithm('tarjan')
    expect(s().player).toBeNull()
    s().closePlayer()
    s().setStep(3) // đóng rồi thì không làm gì
    expect(s().player).toBeNull()
  })
})
