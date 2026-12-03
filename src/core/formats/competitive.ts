// Định dạng thi lập trình: dòng đầu `n m`, sau đó m dòng `u v [w]`, đỉnh đánh số 1..n.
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

export interface CompetitiveOptions extends ParseOptions {
  /** Đỉnh đánh số 0..n-1. Mặc định tự đoán: có đỉnh 0 và không có đỉnh n. */
  zeroIndexed?: boolean
}

const isNonNegInt = (s: string) => /^\d+$/.test(s)

export function parseCompetitive(text: string, opts: CompetitiveOptions = {}): ParseResult {
  const { lines, directed: directive } = readLines(text)
  const directed = directive ?? opts.directed ?? false
  const b = new GraphBuilder()

  if (lines.length === 0) return { graph: b.finish(directed), issues: [] }

  const [head, ...rest] = lines
  const headToks = tokenize(head.text)
  if (headToks.length !== 2 || !headToks.every((t) => isNonNegInt(t.value))) {
    b.issues.push(
      issue(
        'error',
        head.line,
        1,
        'Dòng đầu phải là hai số nguyên: số đỉnh và số cạnh',
        'Ví dụ: "5 6" nghĩa là 5 đỉnh, 6 cạnh',
      ),
    )
    return { graph: b.finish(directed), issues: b.issues }
  }
  const n = Number(headToks[0].value)
  const m = Number(headToks[1].value)

  const edgeLines = rest.slice(0, m).map((l) => ({ ...l, toks: tokenize(l.text) }))
  const vertexValues = edgeLines.flatMap((l) => l.toks.slice(0, 2).map((t) => Number(t.value)))
  const zero = opts.zeroIndexed ?? (vertexValues.includes(0) && !vertexValues.includes(n))
  const lo = zero ? 0 : 1
  const hi = zero ? n - 1 : n
  if (zero && opts.zeroIndexed === undefined) {
    b.issues.push(issue('warning', head.line, 1, 'Phát hiện đỉnh đánh số từ 0, đã đọc theo 0..n-1'))
  }

  const ids: string[] = []
  for (let v = lo; v <= hi; v++) ids.push(b.node(String(v))!)

  for (const { line, toks } of edgeLines) {
    if (toks.length < 2 || toks.length > 3) {
      b.issues.push(
        issue(
          'error',
          line,
          1,
          `Dòng cạnh cần 2 hoặc 3 số, đang có ${toks.length}`,
          'Ví dụ: "1 2" hoặc "1 2 5"',
        ),
      )
      continue
    }
    const bad = toks
      .slice(0, 2)
      .find((t) => !isNonNegInt(t.value) || Number(t.value) < lo || Number(t.value) > hi)
    if (bad) {
      b.issues.push(
        issue(
          'error',
          line,
          bad.column,
          `Đỉnh "${bad.value}" không hợp lệ`,
          `Đỉnh phải là số nguyên từ ${lo} đến ${hi}`,
        ),
      )
      continue
    }
    let weight: number | undefined
    if (toks.length === 3) {
      weight = Number(toks[2].value)
      if (!Number.isFinite(weight)) {
        b.issues.push(issue('error', line, toks[2].column, `"${toks[2].value}" không phải là số`))
        continue
      }
    }
    b.edge(ids[Number(toks[0].value) - lo], ids[Number(toks[1].value) - lo], weight)
  }

  if (edgeLines.length < m) {
    const last = lines[lines.length - 1].line
    b.issues.push(
      issue(
        'error',
        last + 1,
        1,
        `Thiếu ${m - edgeLines.length} cạnh: dòng đầu khai báo ${m} cạnh nhưng chỉ có ${edgeLines.length}`,
        'Thêm dòng cạnh hoặc sửa số cạnh ở dòng đầu',
      ),
    )
  } else if (rest.length > m) {
    b.issues.push(
      issue('warning', rest[m].line, 1, `Bỏ qua ${rest.length - m} dòng thừa sau ${m} cạnh đã khai báo`),
    )
  }

  return { graph: b.finish(directed), issues: b.issues }
}

export interface CompetitiveSerializeOptions {
  /** Thêm dòng `# directed` ở đầu. Tắt mặc định để dán thẳng vào bài thi. */
  directive?: boolean
}

export function serializeCompetitive(g: Graph, opts: CompetitiveSerializeOptions = {}): string {
  const n = g.nodes.length
  const labels = g.nodes.map((x) => x.label)
  const sameSet = (start: number) => {
    const want = new Set(Array.from({ length: n }, (_, i) => String(i + start)))
    return labels.every((l) => want.has(l))
  }
  // Giữ số hiệu nếu tên đỉnh đã là 1..n hoặc 0..n-1, nếu không thì đánh số theo thứ tự.
  const number = new Map<string, string>()
  const keep = sameSet(1) || sameSet(0)
  g.nodes.forEach((x, i) => number.set(x.id, keep ? x.label : String(i + 1)))

  const out = opts.directive ? [directiveLine(g.directed)] : []
  out.push(`${n} ${g.edges.length}`)
  for (const e of g.edges) {
    const w = g.weighted ? ` ${formatNumber(e.weight ?? 1)}` : ''
    out.push(`${number.get(e.from)} ${number.get(e.to)}${w}`)
  }
  return out.join('\n') + '\n'
}
