// Danh sách kề, mỗi dòng: `A: B(5), C(2)` hoặc `A: B C` hoặc `A` (đỉnh không có cạnh đi ra).
import type { Graph, NodeId } from '../types.ts'
import {
  directiveLine,
  formatNumber,
  GraphBuilder,
  issue,
  readLines,
  tokenize,
  type ParseOptions,
  type ParseResult,
} from './shared.ts'

// Nhóm 1: tên đỉnh, nhóm 2: trọng số trong ngoặc, nhóm 3: ký tự lạc (ngoặc thừa/thiếu).
const ITEM = /([^\s,;()]+)\s*(?:\(([^()]*)\))?|([()])/gu

interface Arc {
  from: NodeId
  to: NodeId
  weight?: number
}

export function parseAdjacencyList(text: string, opts: ParseOptions = {}): ParseResult {
  const { lines, directed: directive } = readLines(text)
  const b = new GraphBuilder()
  const arcs: Arc[] = []

  for (const { line, text: content } of lines) {
    const colon = content.indexOf(':')
    if (colon === -1) {
      const toks = tokenize(content)
      if (toks.length === 1) b.node(toks[0].value, line, toks[0].column)
      else {
        b.issues.push(
          issue(
            'error',
            line,
            1,
            'Thiếu dấu ":" sau tên đỉnh',
            'Ví dụ: A: B(5), C nghĩa là A nối tới B (trọng số 5) và C',
          ),
        )
      }
      continue
    }
    const headToks = tokenize(content.slice(0, colon))
    if (headToks.length !== 1) {
      b.issues.push(issue('error', line, 1, 'Trước dấu ":" phải có đúng một tên đỉnh'))
      continue
    }
    const from = b.node(headToks[0].value, line, headToks[0].column)
    if (from === null) continue

    for (const m of content.slice(colon + 1).matchAll(ITEM)) {
      const column = colon + 2 + (m.index ?? 0)
      if (m[3]) {
        b.issues.push(
          issue(
            'error',
            line,
            column,
            `Dấu "${m[3]}" bị thừa hoặc thiếu cặp`,
            'Trọng số viết trong ngoặc: B(5)',
          ),
        )
        continue
      }
      let weight: number | undefined
      if (m[2] !== undefined) {
        weight = Number(m[2].trim())
        if (m[2].trim() === '' || !Number.isFinite(weight)) {
          b.issues.push(issue('error', line, column, `Trọng số "${m[2]}" không phải là số`))
          continue
        }
      }
      const to = b.node(m[1], line, column)
      if (to !== null) arcs.push(weight === undefined ? { from, to } : { from, to, weight })
    }
  }

  // Vô hướng nếu mỗi cung đều có cung ngược cùng trọng số.
  const key = (a: NodeId, c: NodeId, w?: number) => `${a}\u0000${c}\u0000${w ?? ''}`
  const count = new Map<string, number>()
  for (const a of arcs)
    count.set(key(a.from, a.to, a.weight), (count.get(key(a.from, a.to, a.weight)) ?? 0) + 1)
  const symmetric = arcs.every(
    (a) => count.get(key(a.to, a.from, a.weight)) === count.get(key(a.from, a.to, a.weight)),
  )
  const directed = directive ?? opts.directed ?? (arcs.length > 0 && !symmetric)

  if (directed) {
    for (const a of arcs) b.edge(a.from, a.to, a.weight)
  } else {
    // Ghép A:B với B:A thành một cạnh; cạnh chỉ liệt kê một lần vẫn được giữ.
    const pending = new Map<string, number>()
    for (const a of arcs) {
      const rev = key(a.to, a.from, a.weight)
      const waiting = pending.get(rev) ?? 0
      if (waiting > 0 && a.from !== a.to) pending.set(rev, waiting - 1)
      else {
        b.edge(a.from, a.to, a.weight)
        const k = key(a.from, a.to, a.weight)
        pending.set(k, (pending.get(k) ?? 0) + 1)
      }
    }
  }
  return { graph: b.finish(directed), issues: b.issues }
}

export function serializeAdjacencyList(g: Graph): string {
  const label = new Map(g.nodes.map((n) => [n.id, n.label]))
  const items = new Map<NodeId, string[]>(g.nodes.map((n) => [n.id, []]))
  const item = (to: NodeId, w?: number) =>
    g.weighted ? `${label.get(to)}(${formatNumber(w ?? 1)})` : label.get(to)!
  for (const e of g.edges) {
    items.get(e.from)!.push(item(e.to, e.weight))
    if (!g.directed && e.from !== e.to) items.get(e.to)!.push(item(e.from, e.weight))
  }
  const out = [directiveLine(g.directed)]
  for (const n of g.nodes) {
    const list = items.get(n.id)!
    out.push(list.length ? `${n.label}: ${list.join(', ')}` : n.label)
  }
  return out.join('\n') + '\n'
}
