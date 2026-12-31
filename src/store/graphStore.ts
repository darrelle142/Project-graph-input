// Store dùng chung cho mọi cách nhập. Mỗi cách nhập chỉ là một "view" đọc/ghi vào đây.
import { createStore } from 'zustand/vanilla'
import type { AlgorithmKey, AlgorithmResult, ParamValues } from '../algorithms/registry.ts'
import type { TraceEvent } from '../algorithms/trace.ts'
import type { RunSource } from '../api/client.ts'
import { stepEnds } from '../player/steps.ts'
import {
  canRedo,
  canUndo,
  commit,
  createHistory,
  redo,
  replacePresent,
  undo,
  type History,
} from '../core/history.ts'
import { carryPositions, removeEdge, removeNode } from '../core/operations.ts'
import type { EdgeId, Graph, NodeId } from '../core/types.ts'

export type InputSource =
  | 'canvas'
  | 'text'
  | 'matrix'
  | 'adjacency'
  | 'import'
  | 'generator'
  | 'toolbar'
  | 'history'
  | 'storage'
  | 'algorithm'

export interface Selection {
  nodeIds: NodeId[]
  edgeIds: EdgeId[]
}

export type CanvasTool = 'select' | 'connect'

/** Kết quả một lần chạy thuật toán, kèm trace để chặng 7 phát lại. */
export interface AlgorithmRunState {
  key: AlgorithmKey
  params: ParamValues
  /** Đồ thị lúc chạy: khác đồ thị hiện tại nghĩa là kết quả đã cũ. */
  graph: Graph
  pseudocode: string[]
  events: TraceEvent[]
  result: AlgorithmResult
  /** Kết quả lấy từ đâu và mất bao lâu (chặng 4: cache hai tầng). */
  source?: RunSource
  ms?: number
}

/** Trình phát từng bước (chặng 7). null = đang đóng. */
export interface PlayerState {
  step: number
  playing: boolean
}

export const PLAY_SPEEDS = [0.25, 0.5, 1, 2, 4]

export interface CommitOptions {
  /** Gộp vào bước trước nếu cùng nguồn và cách nhau dưới 1,5 giây (ví dụ khi đang gõ). */
  coalesce?: boolean
  /** Chép tọa độ cũ theo tên đỉnh (mặc định có). Import/sinh mẫu thì tắt để bố trí lại. */
  keepPositions?: boolean
}

export interface GraphStoreState {
  history: History<Graph>
  /** Lần sửa gần nhất: editor dùng để biết có cần đồng bộ lại nội dung hay không. */
  lastEdit: { source: InputSource; revision: number }
  selection: Selection
  tool: CanvasTool
  algorithm: AlgorithmKey
  /** Tham số người dùng đã chọn, giữ riêng cho từng thuật toán. */
  params: Record<AlgorithmKey, ParamValues>
  /** Đang chờ bấm một đỉnh trên canvas để điền vào tham số này. */
  picking: 'source' | 'target' | null
  run: AlgorithmRunState | null
  player: PlayerState | null
  /** Tốc độ phát, giữ lại giữa các lần mở trình phát. */
  speed: number
  commit: (next: Graph | ((g: Graph) => Graph), source: InputSource, opts?: CommitOptions) => boolean
  undo: () => void
  redo: () => void
  canUndo: () => boolean
  canRedo: () => boolean
  select: (selection: Partial<Selection>) => void
  clearSelection: () => void
  deleteSelection: () => void
  setTool: (tool: CanvasTool) => void
  setAlgorithm: (key: AlgorithmKey) => void
  setParam: (key: string, value: string | undefined) => void
  setPicking: (key: 'source' | 'target' | null) => void
  setRun: (run: AlgorithmRunState | null) => void
  /** Mở một đồ thị khác hẳn (chuyển trang): xóa lịch sử hoàn tác để Ctrl+Z không kéo đồ thị trang cũ sang. */
  load: (graph: Graph) => void
  openPlayer: () => void
  closePlayer: () => void
  /** Nhảy tới bước `step` (tự giới hạn trong khoảng hợp lệ). */
  setStep: (step: number) => void
  setPlaying: (playing: boolean) => void
  setSpeed: (speed: number) => void
}

export interface GraphStoreOptions {
  initial: Graph
  /** Điền tọa độ cho đỉnh mới. Mặc định giữ nguyên (test không cần bố trí). */
  layout?: (g: Graph) => Graph
  /** Đồng hồ cho việc gộp bước hoàn tác; test thay bằng đồng hồ giả. */
  now?: () => number
}

const COALESCE_MS = 1500

/** Phần đồ thị mà trace phụ thuộc vào: bỏ tọa độ, nên kéo đỉnh không làm đóng trình phát. */
export const structureOf = (g: Graph) =>
  JSON.stringify([
    g.directed,
    g.weighted,
    g.nodes.map((n) => [n.id, n.label]),
    g.edges.map((e) => [e.id, e.from, e.to, e.weight ?? null, e.capacity ?? null]),
  ])

const sameContent = (a: Graph, b: Graph) => a === b || JSON.stringify(a) === JSON.stringify(b)

function pruneSelection(g: Graph, s: Selection): Selection {
  const nodes = new Set(g.nodes.map((n) => n.id))
  const edges = new Set(g.edges.map((e) => e.id))
  const nodeIds = s.nodeIds.filter((id) => nodes.has(id))
  const edgeIds = s.edgeIds.filter((id) => edges.has(id))
  return nodeIds.length === s.nodeIds.length && edgeIds.length === s.edgeIds.length ? s : { nodeIds, edgeIds }
}

export function createGraphStore({ initial, layout = (g) => g, now = Date.now }: GraphStoreOptions) {
  let last = { source: 'storage' as InputSource, time: -Infinity }

  return createStore<GraphStoreState>()((set, get) => {
    /** Sửa cấu trúc đồ thị thì trace không còn khớp: đóng trình phát. */
    const playerAfter = (g: Graph) => {
      const { player, run } = get()
      return player && run && structureOf(run.graph) === structureOf(g) ? player : null
    }
    return {
      history: createHistory(layout(initial)),
      lastEdit: { source: 'storage', revision: 0 },
      selection: { nodeIds: [], edgeIds: [] },
      tool: 'select',
      algorithm: 'dijkstra',
      params: { dijkstra: {}, 'max-flow': {}, tarjan: {} },
      picking: null,
      run: null,
      player: null,
      speed: 1,

      commit: (next, source, opts = {}) => {
        const { history, lastEdit, selection } = get()
        let graph = typeof next === 'function' ? next(history.present) : next
        if (opts.keepPositions !== false) graph = carryPositions(history.present, graph)
        graph = layout(graph)
        if (sameContent(graph, history.present)) return false

        const t = now()
        const merge = opts.coalesce && last.source === source && t - last.time < COALESCE_MS
        last = { source, time: t }
        set({
          history: merge ? replacePresent(history, graph) : commit(history, graph),
          lastEdit: { source, revision: lastEdit.revision + 1 },
          selection: pruneSelection(graph, selection),
          player: playerAfter(graph),
        })
        return true
      },

      undo: () => {
        const { history, lastEdit, selection } = get()
        if (!canUndo(history)) return
        const h = undo(history)
        last = { source: 'history', time: -Infinity }
        set({
          history: h,
          lastEdit: { source: 'history', revision: lastEdit.revision + 1 },
          selection: pruneSelection(h.present, selection),
          player: playerAfter(h.present),
        })
      },

      redo: () => {
        const { history, lastEdit, selection } = get()
        if (!canRedo(history)) return
        const h = redo(history)
        last = { source: 'history', time: -Infinity }
        set({
          history: h,
          lastEdit: { source: 'history', revision: lastEdit.revision + 1 },
          selection: pruneSelection(h.present, selection),
          player: playerAfter(h.present),
        })
      },

      canUndo: () => canUndo(get().history),
      canRedo: () => canRedo(get().history),

      select: (s) => set({ selection: { ...get().selection, ...s } }),
      clearSelection: () => set({ selection: { nodeIds: [], edgeIds: [] } }),

      deleteSelection: () => {
        const { selection, commit: apply } = get()
        if (selection.nodeIds.length === 0 && selection.edgeIds.length === 0) return
        apply((g) => {
          let out = g
          const edges = new Set(out.edges.map((e) => e.id))
          for (const id of selection.edgeIds) if (edges.has(id)) out = removeEdge(out, id)
          for (const id of selection.nodeIds) out = removeNode(out, id)
          return out
        }, 'canvas')
        set({ selection: { nodeIds: [], edgeIds: [] } })
      },

      setTool: (tool) => set({ tool }),
      setAlgorithm: (algorithm) => set({ algorithm, picking: null, player: null }),
      setParam: (key, value) => {
        const { algorithm, params } = get()
        set({ params: { ...params, [algorithm]: { ...params[algorithm], [key]: value } } })
      },
      setPicking: (picking) => set({ picking }),
      setRun: (run) => set({ run, player: null }),
      load: (graph) => {
        last = { source: 'storage', time: -Infinity }
        set({
          history: createHistory(layout(graph)),
          lastEdit: { source: 'storage', revision: get().lastEdit.revision + 1 },
          selection: { nodeIds: [], edgeIds: [] },
          picking: null,
          run: null,
          player: null,
        })
      },
      openPlayer: () => {
        if (get().run) set({ player: { step: 0, playing: true } })
      },
      closePlayer: () => set({ player: null }),
      setStep: (step) => {
        const { player, run } = get()
        if (!player || !run) return
        const max = stepEnds(run.events).length - 1
        const next = Math.max(0, Math.min(max, Math.round(step)))
        set({ player: { step: next, playing: player.playing && next < max } })
      },
      setPlaying: (playing) => {
        const { player, run } = get()
        if (!player || !run) return
        // Bấm phát khi đã ở bước cuối thì phát lại từ đầu.
        const atEnd = player.step >= stepEnds(run.events).length - 1
        set({ player: { step: playing && atEnd ? 0 : player.step, playing } })
      },
      setSpeed: (speed) => set({ speed }),
    }
  })
}

export type GraphStore = ReturnType<typeof createGraphStore>
