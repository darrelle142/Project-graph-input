// Tài khoản và các trang (chặng 6). Khách: một đồ thị lưu trên máy như trước.
// Đã đăng nhập: danh sách trang trên server, đồ thị đang mở tự lưu sau mỗi lần sửa.
import { createStore } from 'zustand/vanilla'
import * as api from '../api/client.ts'
import { ApiError, type PageMeta, type User } from '../api/client.ts'
import type { Graph } from '../core/types.ts'
import type { createGraphStore } from '../store/graphStore.ts'
import { sampleGraph } from './sampleData.ts'
import { showToast } from './toast.ts'

export type SaveState = 'saved' | 'pending' | 'saving' | 'error'

export interface WorkspaceState {
  /** undefined: đang hỏi server; null: khách. */
  user: User | null | undefined
  pages: PageMeta[]
  currentId: string | null
  save: SaveState
}

export const AUTOSAVE_MS = 800
const EMPTY: Graph = { directed: false, weighted: true, nodes: [], edges: [] }

export function createWorkspace(graphs: ReturnType<typeof createGraphStore>) {
  const store = createStore<WorkspaceState>()(() => ({
    user: undefined,
    pages: [],
    currentId: null,
    save: 'saved',
  }))
  const set = store.setState
  const get = store.getState

  // Đồ thị đã nằm trên server; khác cái này nghĩa là còn thay đổi chưa lưu.
  let saved: Graph | null = null
  let timer: ReturnType<typeof setTimeout> | undefined
  let inFlight: Promise<void> = Promise.resolve()

  function sessionLost(err: unknown) {
    if (!(err instanceof ApiError && err.status === 401)) return false
    clearTimeout(timer)
    set({ user: null, pages: [], currentId: null, save: 'saved' })
    showToast('Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại để lưu tiếp.', 'error')
    return true
  }

  function saveNow(opts: { keepalive?: boolean } = {}) {
    clearTimeout(timer)
    const id = get().currentId
    const graph = graphs.getState().history.present
    if (!id || graph === saved) return inFlight
    set({ save: 'saving' })
    inFlight = inFlight.then(async () => {
      try {
        const page = await api.updatePage(id, { graph }, opts)
        if (id !== get().currentId) return
        saved = graph
        set({
          save: graphs.getState().history.present === graph ? 'saved' : 'pending',
          pages: get().pages.map((p) => (p.id === id ? page : p)),
        })
      } catch (err) {
        if (sessionLost(err)) return
        set({ save: 'error' })
        showToast('Chưa lưu được trang. App sẽ thử lại ở lần sửa tiếp theo.', 'error')
      }
    })
    return inFlight
  }

  graphs.subscribe((s, prev) => {
    if (s.history.present === prev.history.present || !get().currentId) return
    if (s.history.present === saved) return
    set({ save: 'pending' })
    clearTimeout(timer)
    timer = setTimeout(() => void saveNow(), AUTOSAVE_MS)
  })

  async function show(id: string) {
    await saveNow()
    const { page, graph } = await api.openPage(id)
    // Bỏ currentId trước khi nạp, để bộ tự lưu không ghi đồ thị trang mới vào trang cũ.
    set({ currentId: null })
    graphs.getState().load(graph)
    saved = graphs.getState().history.present
    set({ currentId: page.id, save: 'saved' })
  }

  async function enter(user: User) {
    set({ user })
    let pages = await api.listPages()
    // Lần đầu đăng nhập: đồ thị đang vẽ trên máy thành trang đầu tiên, không bị mất.
    if (pages.length === 0) pages = [await api.createPage(graphs.getState().history.present, 'Trang 1')]
    set({ pages })
    await show(pages[pages.length - 1].id)
  }

  const guard = async (action: () => Promise<void>) => {
    try {
      await action()
    } catch (err) {
      if (sessionLost(err)) return
      showToast(err instanceof Error ? err.message : String(err), 'error')
    }
  }

  let started: Promise<void> | null = null

  return {
    store,
    /** Hỏi server xem đã đăng nhập chưa (chỉ một lần). Không có server thì ở chế độ khách. */
    start: () =>
      (started ??= api.fetchMe().then(
        (user) => (user ? guard(() => enter(user)) : set({ user: null })),
        () => set({ user: null }),
      )),
    /** Mở đồ thị từ link chia sẻ thành một trang mới của mình. */
    adopt: (graph: Graph, title: string) =>
      guard(async () => {
        await saveNow()
        const page = await api.createPage(graph, title)
        set({ pages: [...get().pages, page] })
        await show(page.id)
      }),
    /** Lỗi đăng nhập (sai mật khẩu...) được ném ra để form hiện ngay dưới ô nhập. */
    login: async (username: string, password: string) => enter(await api.login(username, password)),
    register: async (username: string, password: string) => enter(await api.register(username, password)),
    logout: () =>
      guard(async () => {
        await saveNow()
        await api.logout()
        set({ user: null, pages: [], currentId: null, save: 'saved' })
        saved = null
        // Không để đồ thị của tài khoản lại trên máy dùng chung.
        graphs.getState().load(sampleGraph())
      }),
    open: (id: string) => guard(() => (id === get().currentId ? Promise.resolve() : show(id))),
    create: () =>
      guard(async () => {
        await saveNow()
        const page = await api.createPage(EMPTY)
        set({ pages: [...get().pages, page] })
        await show(page.id)
      }),
    rename: (id: string, title: string) =>
      guard(async () => {
        const page = await api.updatePage(id, { title })
        set({ pages: get().pages.map((p) => (p.id === id ? page : p)) })
      }),
    remove: (id: string) =>
      guard(async () => {
        if (id === get().currentId) clearTimeout(timer)
        await api.deletePage(id)
        const pages = get().pages.filter((p) => p.id !== id)
        set({ pages })
        if (id !== get().currentId) return
        set({ currentId: null })
        if (pages.length > 0) await show(pages[pages.length - 1].id)
        else {
          const page = await api.createPage(EMPTY)
          set({ pages: [page] })
          await show(page.id)
        }
      }),
    /** Gọi khi đóng tab: gửi nốt thay đổi chưa lưu. */
    flush: () => void saveNow({ keepalive: true }),
  }
}

export type Workspace = ReturnType<typeof createWorkspace>
