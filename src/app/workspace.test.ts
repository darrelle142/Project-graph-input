import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { parseEdgeList } from '../core/formats/edgeList.ts'
import type { Graph } from '../core/types.ts'
import { createGraphStore } from '../store/graphStore.ts'

// Server giả trong bộ nhớ: đủ để kiểm tra tự lưu và chuyển trang.
const db = new Map<string, { title: string; graph: Graph; createdAt: number }>()
let seq = 0
vi.mock('../api/client.ts', async (original) => {
  const real = await original<typeof import('../api/client.ts')>()
  const meta = (id: string) => ({
    id,
    title: db.get(id)!.title,
    createdAt: db.get(id)!.createdAt,
    updatedAt: 0,
  })
  return {
    ApiError: real.ApiError,
    fetchMe: vi.fn(async () => ({ id: 1, username: 'an' })),
    login: vi.fn(async () => ({ id: 1, username: 'an' })),
    register: vi.fn(),
    logout: vi.fn(async () => ({})),
    listPages: vi.fn(async () => [...db.keys()].map(meta)),
    createPage: vi.fn(async (graph: Graph, title?: string) => {
      const id = `p${++seq}`
      db.set(id, { title: title ?? `Trang ${db.size + 1}`, graph, createdAt: seq })
      return meta(id)
    }),
    openPage: vi.fn(async (id: string) => ({ page: meta(id), graph: db.get(id)!.graph })),
    updatePage: vi.fn(async (id: string, change: { title?: string; graph?: Graph }) => {
      const page = db.get(id)
      if (!page) throw new real.ApiError('Không tìm thấy trang này', 404)
      Object.assign(page, Object.fromEntries(Object.entries(change).filter(([, v]) => v !== undefined)))
      return meta(id)
    }),
    deletePage: vi.fn(async (id: string) => db.delete(id)),
  }
})

const { AUTOSAVE_MS, createWorkspace } = await import('./workspace.ts')
const api = await import('../api/client.ts')

const g = (text: string) => parseEdgeList(text).graph
const labels = (graph: Graph) => graph.nodes.map((n) => n.label)

beforeEach(() => {
  db.clear()
  seq = 0
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
  vi.clearAllMocks()
})

function setup(initial = g('X Y')) {
  const graphs = createGraphStore({ initial })
  const ws = createWorkspace(graphs)
  return { graphs, ws, state: () => ws.store.getState() }
}

describe('workspace', () => {
  it('lần đầu đăng nhập: đồ thị đang vẽ trở thành trang đầu tiên', async () => {
    const { ws, state } = setup(g('X Y'))
    await ws.start()
    expect(state().user?.username).toBe('an')
    expect(state().pages.map((p) => p.title)).toEqual(['Trang 1'])
    expect(labels(db.get(state().currentId!)!.graph)).toEqual(['X', 'Y'])
  })

  it('tự lưu sau khi ngừng sửa; nhiều lần sửa liên tiếp chỉ gửi một lần', async () => {
    const { graphs, ws, state } = setup()
    await ws.start()
    graphs.getState().commit(g('A B'), 'text')
    graphs.getState().commit(g('A B\nB C'), 'text')
    expect(state().save).toBe('pending')
    await vi.advanceTimersByTimeAsync(AUTOSAVE_MS + 10)
    expect(api.updatePage).toHaveBeenCalledTimes(1)
    expect(labels(db.get(state().currentId!)!.graph)).toEqual(['A', 'B', 'C'])
    expect(state().save).toBe('saved')
  })

  it('chuyển trang: lưu nốt trang cũ, không ghi nhầm sang trang khác, xóa lịch sử hoàn tác', async () => {
    const { graphs, ws, state } = setup()
    await ws.start()
    const first = state().currentId!
    await ws.create()
    const second = state().currentId!
    expect(second).not.toBe(first)

    graphs.getState().commit(g('M N'), 'text')
    await ws.open(first) // chưa hết thời gian chờ: phải lưu ngay trước khi rời trang
    expect(labels(db.get(second)!.graph)).toEqual(['M', 'N'])
    expect(labels(graphs.getState().history.present)).toEqual(['X', 'Y'])
    expect(graphs.getState().canUndo()).toBe(false)

    await vi.advanceTimersByTimeAsync(AUTOSAVE_MS * 3)
    expect(labels(db.get(first)!.graph)).toEqual(['X', 'Y'])
    expect(labels(db.get(second)!.graph)).toEqual(['M', 'N'])
  })

  it('xóa trang đang mở thì mở trang còn lại; xóa hết thì tạo trang trống', async () => {
    const { ws, state } = setup()
    await ws.start()
    const first = state().currentId!
    await ws.create()
    await ws.remove(state().currentId!)
    expect(state().currentId).toBe(first)
    await ws.remove(first)
    expect(state().pages).toHaveLength(1)
    expect(db.get(state().currentId!)!.graph.nodes).toEqual([])
  })

  it('đăng xuất: lưu nốt rồi thay bằng đồ thị mẫu, không để lại đồ thị của tài khoản', async () => {
    const { graphs, ws, state } = setup()
    await ws.start()
    graphs.getState().commit(g('BI MAT'), 'text')
    await ws.logout()
    expect(labels(db.get('p1')!.graph)).toEqual(['BI', 'MAT'])
    expect(state().user).toBeNull()
    expect(labels(graphs.getState().history.present)).not.toContain('BI')
  })

  it('không có server: ở chế độ khách', async () => {
    vi.mocked(api.fetchMe).mockRejectedValueOnce(new TypeError('Failed to fetch'))
    const { ws, state } = setup()
    await ws.start()
    expect(state().user).toBeNull()
  })
})
