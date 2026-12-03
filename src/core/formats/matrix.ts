// Ma trận kề, có thể kèm hàng tiêu đề và cột tên đỉnh:
//     A B C
//   A 0 4 2
//   B 4 0 1
//   C 2 1 0
// Ô `0`, `-`, `.`, `∞` nghĩa là không có cạnh.
import { labelForIndex } from '../operations.ts'
import type { Graph } from '../types.ts'
import {
  directiveLine,
  formatNumber,
  GraphBuilder,
  isNumber,
  issue,
  NO_EDGE,
  readLines,
  tokenize,
  type ParseOptions,
  type ParseResult,
  type Token,
} from './shared.ts'

const isCell = (s: string) => NO_EDGE.has(s) || isNumber(s)
const SQUARE_HINT = 'Ma trận kề phải vuông: n hàng, mỗi hàng n ô'

export function parseMatrix(text: string, opts: ParseOptions = {}): ParseResult {
  const { lines, directed: directive } = readLines(text)
  const b = new GraphBuilder()
  const rows = lines.map((l) => ({ line: l.line, toks: tokenize(l.text) }))

  // Hàng tiêu đề: toàn tên đỉnh, hoặc các hàng sau đều dài hơn nó một ô (có cột tên).
  let header: Token[] | null = null
  if (rows.length > 0) {
    const first = rows[0].toks
    const allLabels = first.every((t) => !isCell(t.value))
    const labeledBelow = rows.length > 1 && rows.slice(1).every((r) => r.toks.length === first.length + 1)
    if (allLabels || labeledBelow) header = rows.shift()!.toks
  }
  // Không có tiêu đề: lấy số ô của hàng đầu hoặc số hàng, cái nào lớn hơn.
  const n = header
    ? header.length
    : Math.max(rows.length, rows[0]?.toks.filter((t) => isCell(t.value)).length ?? 0)

  const rowLabels: (string | null)[] = []
  const cells: (number | null)[][] = []
  for (const [i, { line, toks }] of rows.entries()) {
    let data = toks
    let rowLabel: string | null = null
    if (toks.length === n + 1) {
      rowLabel = toks[0].value
      data = toks.slice(1)
      if (header && header[i] && header[i].value !== rowLabel) {
        b.issues.push(
          issue('warning', line, 1, `Tên hàng "${rowLabel}" khác tên cột "${header[i].value}", dùng tên cột`),
        )
      }
    }
    if (data.length !== n) {
      b.issues.push(issue('error', line, 1, `Hàng ${i + 1} có ${data.length} ô, cần ${n} ô`, SQUARE_HINT))
      rowLabels.push(rowLabel)
      cells.push([])
      continue
    }
    const row: (number | null)[] = []
    for (const t of data) {
      if (!isCell(t.value)) {
        b.issues.push(
          issue(
            'error',
            line,
            t.column,
            `Ô "${t.value}" không phải là số`,
            'Dùng số cho trọng số, 0 hoặc - nếu không có cạnh',
          ),
        )
        row.push(null)
      } else row.push(NO_EDGE.has(t.value) ? null : Number(t.value))
    }
    rowLabels.push(rowLabel)
    cells.push(row)
  }
  if (rows.length !== n) {
    const line = rows.at(-1)?.line ?? lines.at(-1)?.line ?? 1
    b.issues.push(issue('error', line, 1, `Có ${rows.length} hàng nhưng cần ${n} hàng`, SQUARE_HINT))
  }

  const labels = Array.from(
    { length: n },
    (_, i) => header?.[i]?.value ?? (rowLabels.length === n ? rowLabels[i] : null) ?? labelForIndex(i),
  )
  const ids = labels.map((l, i) => b.node(l, header ? lines[0].line : (rows[i]?.line ?? 0), 1))

  const at = (i: number, j: number) => cells[i]?.[j] ?? null
  let symmetric = true
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (at(i, j) !== at(j, i)) symmetric = false
  const directed = directive ?? opts.directed ?? !symmetric
  if (!directed && !symmetric) {
    b.issues.push(
      issue('warning', 1, 1, 'Ma trận không đối xứng nhưng đồ thị vô hướng: chỉ đọc nửa trên đường chéo'),
    )
  }

  let weighted = false
  for (let i = 0; i < n; i++) {
    for (let j = directed ? 0 : i; j < n; j++) {
      const v = at(i, j)
      const from = ids[i]
      const to = ids[j]
      if (v === null || from === null || to === null) continue
      if (v !== 1) weighted = true
      b.edge(from, to, v)
    }
  }
  return { graph: b.finish(directed, weighted), issues: b.issues }
}

export function serializeMatrix(g: Graph): string {
  const index = new Map(g.nodes.map((x, i) => [x.id, i]))
  const n = g.nodes.length
  const m: string[][] = Array.from({ length: n }, () => Array<string>(n).fill('0'))
  for (const e of g.edges) {
    const v = g.weighted ? formatNumber(e.weight ?? 1) : '1'
    const i = index.get(e.from)!
    const j = index.get(e.to)!
    m[i][j] = v
    if (!g.directed) m[j][i] = v
  }
  const labels = g.nodes.map((x) => x.label)
  const width = Math.max(1, ...labels.map((l) => l.length), ...m.flat().map((v) => v.length))
  const pad = (s: string) => s.padStart(width)
  const out = [directiveLine(g.directed), [pad(''), ...labels.map(pad)].join(' ')]
  m.forEach((row, i) => out.push([pad(labels[i]), ...row.map(pad)].join(' ')))
  return out.join('\n') + '\n'
}
