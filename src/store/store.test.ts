// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { parseEdgeList } from '../core/formats/edgeList.ts'
import { addNode, moveNode, updateEdge } from '../core/operations.ts'
import { createInteractionLog, eventsToCsv } from '../study/interactionLog.ts'
import { createGraphStore, type InteractionEvent } from './graphStore.ts'
import {
  decodeGraph,
  encodeGraph,
  graphParamFromHash,
  loadStoredGraph,
  saveGraph,
  shareUrl,
  STORAGE_KEY,
} from './persistence.ts'

const graph = (text: string) => parseEdgeList(text).graph

function setup(text = 'A B 1\nB C 2') {
  let clock = 1000
  const events: InteractionEvent[] = []
  const store = createGraphStore({
    initial: graph(text),
    onEvent: (e) => events.push(e),
    now: () => clock,
  })
  return { store, events, tick: (ms: number) => (clock += ms) }
}

class MemoryStorage {
  data = new Map<string, string>()
  getItem = (k: string) => this.data.get(k) ?? null
  setItem = (k: string, v: string) => void this.data.set(k, v)
  removeItem = (k: string) => void this.data.delete(k)
}

describe('graphStore', () => {
  it('commit tăng revision, ghi nguồn và sự kiện', () => {
    const { store, events } = setup()
    expect(store.getState().commit((g) => addNode(g), 'canvas', { action: 'add-node' })).toBe(true)
    expect(store.getState().lastEdit).toEqual({ source: 'canvas', revision: 1 })
    expect(store.getState().history.present.nodes).toHaveLength(4)
    expect(events).toEqual([{ time: 1000, source: 'canvas', action: 'add-node', detail: '4 đỉnh, 2 cạnh' }])
  })

  it('bỏ qua commit không đổi nội dung (ví dụ gõ lại cùng văn bản)', () => {
    const { store } = setup()
    expect(store.getState().commit(graph('A B 1\nB C 2'), 'text')).toBe(false)
    expect(store.getState().lastEdit.revision).toBe(0)
  })

  it('đồ thị dựng lại từ văn bản giữ tọa độ theo tên đỉnh', () => {
    const { store } = setup()
    store.getState().commit((g) => moveNode(g, g.nodes[0].id, 5, 6), 'canvas')
    store.getState().commit(graph('A B 1\nB C 9'), 'text')
    const a = store.getState().history.present.nodes.find((n) => n.label === 'A')!
    expect([a.x, a.y]).toEqual([5, 6])
  })

  it('keepPositions: false thì không chép tọa độ', () => {
    const { store } = setup()
    store.getState().commit((g) => moveNode(g, g.nodes[0].id, 5, 6), 'canvas')
    store.getState().commit(graph('A B 1'), 'generator', { keepPositions: false })
    expect(store.getState().history.present.nodes[0].x).toBeUndefined()
  })

  it('gộp các lần gõ liên tiếp thành một bước undo', () => {
    const { store, tick } = setup('A B 1')
    const s = () => store.getState()
    s().commit(graph('A B 1\nB C'), 'text', { coalesce: true })
    tick(500)
    s().commit(graph('A B 1\nB C 2'), 'text', { coalesce: true })
    expect(s().history.past).toHaveLength(1)
    tick(2000)
    s().commit(graph('A B 1\nB C 3'), 'text', { coalesce: true })
    expect(s().history.past).toHaveLength(2)
    s().undo()
    s().undo()
    expect(s().history.present.edges).toHaveLength(1)
  })

  it('không gộp khi khác nguồn', () => {
    const { store } = setup('A B 1')
    store.getState().commit(graph('A B 2'), 'text', { coalesce: true })
    store.getState().commit((g) => updateEdge(g, 'e1', { weight: 3 }), 'canvas', { coalesce: true })
    expect(store.getState().history.past).toHaveLength(2)
  })

  it('undo/redo đổi nguồn thành history và ghi sự kiện', () => {
    const { store, events } = setup()
    const s = () => store.getState()
    s().undo()
    expect(events).toEqual([])
    s().commit((g) => addNode(g), 'canvas')
    expect(s().canUndo()).toBe(true)
    s().undo()
    expect(s().lastEdit.source).toBe('history')
    expect(s().canRedo()).toBe(true)
    s().redo()
    s().redo()
    expect(events.map((e) => e.action)).toEqual(['edit', 'undo', 'redo'])
  })

  it('xóa vùng chọn và bỏ id không còn tồn tại', () => {
    const { store } = setup()
    const s = () => store.getState()
    s().deleteSelection()
    expect(s().lastEdit.revision).toBe(0)
    s().select({ nodeIds: ['n1'], edgeIds: ['e2'] })
    s().deleteSelection()
    expect(s().history.present.nodes.map((n) => n.label)).toEqual(['B', 'C'])
    expect(s().history.present.edges).toEqual([])
    expect(s().selection).toEqual({ nodeIds: [], edgeIds: [] })
    s().select({ nodeIds: ['n2'] })
    s().commit(graph('X Y'), 'import', { keepPositions: false })
    expect(s().selection.nodeIds).toEqual(['n2'])
    s().commit(graph('X'), 'import')
    expect(s().selection.nodeIds).toEqual([])
    s().clearSelection()
  })

  it('layout được gọi cho đồ thị ban đầu và mỗi lần commit', () => {
    const store = createGraphStore({
      initial: graph('A B'),
      layout: (g) => ({ ...g, nodes: g.nodes.map((n) => ({ ...n, x: n.x ?? 1, y: n.y ?? 1 })) }),
    })
    expect(store.getState().history.present.nodes[0].x).toBe(1)
    store.getState().setTool('connect')
    store.getState().report('text', 'parse-error')
    expect(store.getState().tool).toBe('connect')
  })
})

describe('persistence', () => {
  it('lưu và đọc lại từ localStorage', () => {
    const storage = new MemoryStorage()
    const g = graph('A B 3')
    saveGraph(g, storage)
    expect(loadStoredGraph(storage)).toEqual(g)
    storage.setItem(STORAGE_KEY, '{hỏng')
    expect(loadStoredGraph(storage)).toBeNull()
    expect(loadStoredGraph(new MemoryStorage())).toBeNull()
    saveGraph(g, {
      setItem: () => {
        throw new Error('quota')
      },
    })
  })

  it('nén vào URL rồi giải nén ra đúng đồ thị', async () => {
    let g = graph('s -> a 5\na -> t 2\nlẻ')
    g = { ...g, edges: [...g.edges, { id: 'e9', from: g.nodes[0].id, to: g.nodes[2].id, capacity: 7 }] }
    g = { ...g, nodes: g.nodes.map((n, i) => ({ ...n, x: i * 10, y: 20 })) }
    const url = await shareUrl(g, 'https://x.io/app/#cũ')
    expect(url.startsWith('https://x.io/app/#g=')).toBe(true)
    const param = graphParamFromHash(new URL(url).hash)!
    expect(param).not.toMatch(/[+/=]/)
    const back = await decodeGraph(param)
    expect(back).toEqual({ ...g, edges: g.edges.map((e, i) => ({ ...e, id: `e${i + 1}` })) })
  })

  it('URL hỏng thì trả null', async () => {
    expect(await decodeGraph('không-phải-dữ-liệu')).toBeNull()
    expect(await decodeGraph(await encodeGraph(graph('A B')).then((s) => s.slice(0, 5)))).toBeNull()
    expect(graphParamFromHash('#khác=1')).toBeNull()
  })
})

describe('interactionLog', () => {
  it('chỉ ghi khi bật, lưu lại và xuất CSV', async () => {
    const storage = new MemoryStorage()
    const log = createInteractionLog(storage)
    let calls = 0
    const unsubscribe = log.subscribe(() => calls++)
    log.record({ time: 0, source: 'text', action: 'edit' })
    expect(log.events()).toEqual([])
    log.setEnabled(true)
    log.record({ time: 0, source: 'text', action: 'parse-error', detail: 'dòng 2, "x"' })
    expect(log.isEnabled()).toBe(true)
    await new Promise((r) => setTimeout(r, 350))
    expect(createInteractionLog(storage).events()).toHaveLength(1)
    expect(eventsToCsv(log.events())).toBe(
      'iso_time,epoch_ms,source,action,detail\n1970-01-01T00:00:00.000Z,0,text,parse-error,"dòng 2, ""x"""\n',
    )
    log.clear()
    expect(log.events()).toEqual([])
    unsubscribe()
    expect(calls).toBe(3)
    storage.setItem('gil:log:v1', '{hỏng')
    expect(createInteractionLog(storage).events()).toEqual([])
  })
})
