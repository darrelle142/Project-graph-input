// Danh sách cạnh, mỗi dòng: `A B 5`, `A -> B 5` hoặc `A` (đỉnh đứng riêng).
import type { Graph } from '../types.ts'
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

const ARROWS = new Set(['->', '--', '-', '→'])
const SHAPE_HINT = 'Mỗi dòng có dạng: đỉnh_đầu đỉnh_cuối [trọng_số], ví dụ: A B 5'

export function parseEdgeList(text: string, opts: ParseOptions = {}): ParseResult {
  const { lines, directed: directive } = readLines(text)
  const b = new GraphBuilder()
  let sawArrow = false

  for (const { line, text: content } of lines) {
    let toks = tokenize(content)
    if (toks.length >= 3 && ARROWS.has(toks[1].value)) {
      if (toks[1].value === '->' || toks[1].value === '→') sawArrow = true
      toks = [toks[0], ...toks.slice(2)]
    }
    if (toks.length > 3) {
      b.issues.push(
        issue('error', line, toks[3].column, `Dòng có ${toks.length} phần, chỉ cần tối đa 3`, SHAPE_HINT),
      )
      continue
    }
    let weight: number | undefined
    if (toks.length === 3) {
      weight = Number(toks[2].value)
      if (!Number.isFinite(weight)) {
        b.issues.push(
          issue(
            'error',
            line,
            toks[2].column,
            `"${toks[2].value}" không phải là số`,
            'Trọng số phải là số, ví dụ: A B 5 hoặc A B 2.5',
          ),
        )
        continue
      }
    }
    const from = b.node(toks[0].value, line, toks[0].column)
    if (toks.length === 1 || from === null) continue
    const to = b.node(toks[1].value, line, toks[1].column)
    if (to !== null) b.edge(from, to, weight)
  }

  const graph = b.finish(directive ?? opts.directed ?? sawArrow)
  return { graph, issues: b.issues }
}

export function serializeEdgeList(g: Graph): string {
  const label = new Map(g.nodes.map((n) => [n.id, n.label]))
  const out = [directiveLine(g.directed)]
  for (const e of g.edges) {
    const w = g.weighted ? ` ${formatNumber(e.weight ?? 1)}` : ''
    out.push(`${label.get(e.from)} ${label.get(e.to)}${w}`)
  }
  const touched = new Set(g.edges.flatMap((e) => [e.from, e.to]))
  for (const n of g.nodes) if (!touched.has(n.id)) out.push(n.label)
  return out.join('\n') + '\n'
}
