// Lưu đồ thị vào localStorage và nén đồ thị vào URL để chia sẻ.
import { parseJson, serializeJson } from '../core/formats/json.ts'
import { hasErrors } from '../core/formats/shared.ts'
import type { Graph } from '../core/types.ts'

export const STORAGE_KEY = 'gil:graph:v1'
export const URL_PARAM = 'g'

export function loadStoredGraph(storage: Pick<Storage, 'getItem'> = localStorage): Graph | null {
  try {
    const text = storage.getItem(STORAGE_KEY)
    if (!text) return null
    const result = parseJson(text)
    return hasErrors(result) ? null : result.graph
  } catch {
    return null
  }
}

export function saveGraph(g: Graph, storage: Pick<Storage, 'setItem'> = localStorage) {
  try {
    storage.setItem(STORAGE_KEY, serializeJson(g))
  } catch {
    // Hết dung lượng hoặc chế độ ẩn danh: bỏ qua, không làm hỏng việc nhập.
  }
}

// Dạng rút gọn cho URL: [có hướng, có trọng số, [[tên, x, y]], [[từ, tới, w?, c?]]]
type Compact = [0 | 1, 0 | 1, [string, number, number][], (number | null)[][]]

function toCompact(g: Graph): Compact {
  const index = new Map(g.nodes.map((n, i) => [n.id, i]))
  return [
    g.directed ? 1 : 0,
    g.weighted ? 1 : 0,
    g.nodes.map((n) => [n.label, Math.round(n.x ?? 0), Math.round(n.y ?? 0)]),
    g.edges.map((e) => {
      const row: (number | null)[] = [index.get(e.from)!, index.get(e.to)!]
      if (e.weight !== undefined || e.capacity !== undefined) row.push(e.weight ?? null)
      if (e.capacity !== undefined) row.push(e.capacity)
      return row
    }),
  ]
}

function fromCompact(c: Compact): Graph | null {
  const [directed, weighted, rawNodes, rawEdges] = c
  if (!Array.isArray(rawNodes) || !Array.isArray(rawEdges)) return null
  const nodes = rawNodes.map(([label, x, y], i) => ({ id: `n${i + 1}`, label: String(label), x, y }))
  const edges = rawEdges.map(([from, to, w, cap], i) => {
    const edge: Graph['edges'][number] = { id: `e${i + 1}`, from: nodes[from!].id, to: nodes[to!].id }
    if (w !== undefined && w !== null) edge.weight = w
    if (cap !== undefined && cap !== null) edge.capacity = cap
    return edge
  })
  // Đi qua parser JSON để kiểm tra lại toàn bộ (tên đỉnh hợp lệ, không trùng...).
  const checked = parseJson(
    serializeJson({ directed: directed === 1, weighted: weighted === 1, nodes, edges }),
  )
  return hasErrors(checked) ? null : checked.graph
}

const toBase64Url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')

const fromBase64Url = (s: string) =>
  Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (ch) => ch.charCodeAt(0))

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream) {
  const out = new Blob([bytes as BlobPart]).stream().pipeThrough(stream)
  return new Uint8Array(await new Response(out).arrayBuffer())
}

export async function encodeGraph(g: Graph): Promise<string> {
  const json = new TextEncoder().encode(JSON.stringify(toCompact(g)))
  return toBase64Url(await pipe(json, new CompressionStream('deflate-raw')))
}

export async function decodeGraph(encoded: string): Promise<Graph | null> {
  try {
    const bytes = await pipe(fromBase64Url(encoded), new DecompressionStream('deflate-raw'))
    return fromCompact(JSON.parse(new TextDecoder().decode(bytes)) as Compact)
  } catch {
    return null
  }
}

/** Đọc đồ thị từ `#g=...` trên URL, nếu có. */
export function graphParamFromHash(hash: string): string | null {
  return new URLSearchParams(hash.replace(/^#/, '')).get(URL_PARAM)
}

export async function shareUrl(g: Graph, base: string): Promise<string> {
  return `${base.split('#')[0]}#${URL_PARAM}=${await encodeGraph(g)}`
}
