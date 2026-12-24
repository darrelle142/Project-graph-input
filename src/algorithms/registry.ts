// Danh mục thuật toán: tham số khai báo theo schema (form tự sinh từ đây), kiểm tra điều kiện,
// và hàm tải lười. Mã thuật toán chỉ được tải khi người dùng bấm chạy.
import type { Graph, NodeId } from '../core/types.ts'
import { validateForAlgorithm, type ValidationIssue } from '../core/validation.ts'
import type { DijkstraResult } from './dijkstra.ts'
import type { MaxFlowResult } from './maxFlow.ts'
import type { BridgesResult, SccResult, TarjanMode } from './tarjan.ts'
import { runAlgorithm, type AlgorithmRun, type TraceEvent } from './trace.ts'

export type AlgorithmKey = 'dijkstra' | 'max-flow' | 'tarjan'
export type ParamValues = Record<string, string | undefined>
export type AlgorithmResult = DijkstraResult | MaxFlowResult | SccResult | BridgesResult

export type ParamSpec =
  | {
      key: 'source' | 'target'
      kind: 'node'
      label: string
      optional?: boolean
      /** Nhãn nhỏ hiện cạnh đỉnh trên canvas, ví dụ "nguồn". */
      tag: string
    }
  | { key: 'mode'; kind: 'choice'; label: string; options: { value: string; label: string }[] }

export interface PreparedRun {
  pseudocode: string[]
  run: AlgorithmRun<AlgorithmResult>
}

export interface AlgorithmInfo {
  key: AlgorithmKey
  name: string
  desc: string
  /** Màu bút dạ quang của thuật toán (biến CSS). */
  color: string
  params: ParamSpec[]
  /** Giá trị mặc định hợp lý cho đồ thị hiện tại. */
  defaults: (g: Graph) => ParamValues
  validate: (g: Graph, v: ParamValues) => ValidationIssue[]
  load: () => Promise<(g: Graph, v: ParamValues) => PreparedRun>
}

const byLabel = (g: Graph, ...labels: string[]) => g.nodes.find((n) => labels.includes(n.label))?.id

const tarjanMode = (g: Graph, v: ParamValues): TarjanMode =>
  v.mode === 'scc' || v.mode === 'bridges' ? v.mode : g.directed ? 'scc' : 'bridges'

export const ALGORITHMS: AlgorithmInfo[] = [
  {
    key: 'dijkstra',
    name: 'Dijkstra',
    desc: 'Đường đi ngắn nhất từ một đỉnh',
    color: 'var(--hl-yellow)',
    params: [
      { key: 'source', kind: 'node', label: 'Đỉnh nguồn', tag: 'nguồn' },
      { key: 'target', kind: 'node', label: 'Đỉnh đích', optional: true, tag: 'đích' },
    ],
    defaults: (g) => ({ source: g.nodes[0]?.id }),
    validate: (g, v) => validateForAlgorithm(g, 'dijkstra', { source: v.source, target: v.target }),
    load: () =>
      import('./dijkstra.ts').then((m) => (g, v) => ({
        pseudocode: m.PSEUDOCODE,
        run: m.dijkstra(g, { source: v.source!, target: v.target }),
      })),
  },
  {
    key: 'max-flow',
    name: 'Luồng cực đại',
    desc: 'Edmonds-Karp, kèm lát cắt hẹp nhất',
    color: 'var(--ink)',
    params: [
      { key: 'source', kind: 'node', label: 'Đỉnh phát (s)', tag: 's' },
      { key: 'target', kind: 'node', label: 'Đỉnh thu (t)', tag: 't' },
    ],
    defaults: (g) => ({
      source: byLabel(g, 's', 'S') ?? g.nodes[0]?.id,
      target: byLabel(g, 't', 'T') ?? g.nodes[g.nodes.length - 1]?.id,
    }),
    validate: (g, v) => validateForAlgorithm(g, 'max-flow', { source: v.source, target: v.target }),
    load: () =>
      import('./maxFlow.ts').then((m) => (g, v) => ({
        pseudocode: m.PSEUDOCODE,
        run: m.edmondsKarp(g, { source: v.source!, target: v.target! }),
      })),
  },
  {
    key: 'tarjan',
    name: 'Tarjan',
    desc: 'Thành phần liên thông mạnh, cầu và khớp',
    color: 'var(--hl-mint)',
    params: [
      {
        key: 'mode',
        kind: 'choice',
        label: 'Tìm gì',
        options: [
          { value: 'auto', label: 'Tự chọn theo loại đồ thị' },
          { value: 'scc', label: 'Thành phần liên thông mạnh (có hướng)' },
          { value: 'bridges', label: 'Cầu và khớp (vô hướng)' },
        ],
      },
      { key: 'source', kind: 'node', label: 'Đỉnh bắt đầu DFS', optional: true, tag: 'bắt đầu' },
    ],
    defaults: () => ({ mode: 'auto' }),
    validate: (g, v) =>
      validateForAlgorithm(g, tarjanMode(g, v) === 'scc' ? 'tarjan-scc' : 'tarjan-bridges', {
        source: v.source,
      }),
    load: () =>
      import('./tarjan.ts').then((m) => (g, v) => {
        const mode = tarjanMode(g, v)
        return {
          pseudocode: m.PSEUDOCODE[mode],
          run:
            mode === 'scc' ? m.tarjanScc(g, { source: v.source }) : m.tarjanBridges(g, { source: v.source }),
        }
      }),
  },
]

export const algorithmInfo = (key: AlgorithmKey) => ALGORITHMS.find((a) => a.key === key)!

/**
 * Giá trị tham số thực sự dùng: đỉnh đã bị xóa (ví dụ sau khi import đồ thị khác) thì quay về
 * giá trị mặc định; tham số chưa chọn thì lấy mặc định.
 */
export function resolveParams(info: AlgorithmInfo, g: Graph, values: ParamValues): ParamValues {
  const defaults = info.defaults(g)
  const ids = new Set<NodeId>(g.nodes.map((n) => n.id))
  const out: ParamValues = {}
  for (const p of info.params) {
    const v = values[p.key]
    const valid = v !== undefined && (p.kind !== 'node' || ids.has(v))
    out[p.key] = valid ? v : p.key in values && v === undefined ? undefined : defaults[p.key]
  }
  return out
}

export interface Execution {
  pseudocode: string[]
  events: TraceEvent[]
  result: AlgorithmResult
}

/** Tải mã thuật toán và chạy hết. Dùng chung cho trình duyệt và server. */
export async function executeAlgorithm(g: Graph, key: AlgorithmKey, params: ParamValues): Promise<Execution> {
  const prepare = await algorithmInfo(key).load()
  const { pseudocode, run } = prepare(g, params)
  return { pseudocode, ...runAlgorithm(run) }
}
