// Thuật toán không vẽ gì: nó chỉ sinh ra chuỗi sự kiện (trace). Lớp hiển thị phát lại chuỗi này.
// File này và các thuật toán không được import gì từ viz/ hay player/.
import type { EdgeId, Graph, NodeId } from '../core/types.ts'

export type TraceEvent =
  /** Dòng mã giả đang chạy, đánh số từ 1. */
  | { type: 'line'; line: number }
  /** Lời giải thích bằng tiếng Việt cho bước vừa rồi. */
  | { type: 'note'; text: string }
  // Dijkstra
  | { type: 'pq-push'; node: NodeId; dist: number }
  | { type: 'pq-pop'; node: NodeId; dist: number; stale: boolean }
  | { type: 'settle'; node: NodeId; dist: number }
  | {
      type: 'relax'
      edge: EdgeId
      from: NodeId
      to: NodeId
      oldDist: number
      newDist: number
      improved: boolean
    }
  // Luồng cực đại
  | { type: 'visit'; node: NodeId; via?: EdgeId }
  | {
      /** BFS vừa tìm được đường tăng luồng, luồng chưa đổi. */
      type: 'path'
      path: { edge: EdgeId; forward: boolean }[]
      nodes: NodeId[]
    }
  | {
      type: 'augment'
      /** Các cung trên đường tăng luồng; forward = false là đi ngược cạnh (trả bớt luồng). */
      path: { edge: EdgeId; forward: boolean }[]
      nodes: NodeId[]
      amount: number
      total: number
    }
  | { type: 'flow'; edge: EdgeId; flow: number }
  | { type: 'min-cut'; sSide: NodeId[]; edges: EdgeId[]; capacity: number }
  // Tarjan
  | { type: 'discover'; node: NodeId; index: number; via?: EdgeId }
  | { type: 'low'; node: NodeId; low: number; via: EdgeId }
  | { type: 'push-stack'; node: NodeId }
  | { type: 'pop-stack'; node: NodeId }
  | { type: 'found-scc'; nodes: NodeId[]; component: number }
  | { type: 'bridge'; edge: EdgeId }
  | { type: 'articulation'; node: NodeId }

export type AlgorithmRun<R> = Generator<TraceEvent, R, void>

/** Chặn trace vô hạn hoặc quá lớn để trình duyệt không treo. */
export const MAX_EVENTS = 400_000

export class TraceLimitError extends Error {
  constructor() {
    super(`Thuật toán sinh quá ${MAX_EVENTS.toLocaleString('vi-VN')} bước, đồ thị quá lớn để phát lại`)
    this.name = 'TraceLimitError'
  }
}

/** Chạy generator tới cuối, gom toàn bộ trace. */
export function runAlgorithm<R>(run: AlgorithmRun<R>): { events: TraceEvent[]; result: R } {
  const events: TraceEvent[] = []
  for (;;) {
    const step = run.next()
    if (step.done) return { events, result: step.value }
    events.push(step.value)
    if (events.length > MAX_EVENTS) throw new TraceLimitError()
  }
}

/** Tên dễ đọc cho đỉnh và cạnh, dùng trong lời giải thích. */
export function namer(g: Graph) {
  const label = new Map(g.nodes.map((n) => [n.id, n.label]))
  const node = (id: NodeId) => label.get(id) ?? id
  const arrow = g.directed ? '→' : '–'
  const edge = (from: NodeId, to: NodeId) => `${node(from)}${arrow}${node(to)}`
  return { node, edge }
}

/** Số in gọn: 2.5 → "2,5", ∞ → "∞". */
export function num(v: number): string {
  if (v === Infinity) return '∞'
  return String(Math.round(v * 1e9) / 1e9).replace('.', ',')
}
