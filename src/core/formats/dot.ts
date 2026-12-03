// Tập con của ngôn ngữ DOT (Graphviz): graph/digraph, chuỗi cạnh `a -> b -> c`,
// thuộc tính weight/label/capacity. Chưa hỗ trợ subgraph và port.
import type { Graph } from '../types.ts'
import { formatNumber, GraphBuilder, issue, type ParseIssue, type ParseResult } from './shared.ts'

interface DotToken {
  kind: 'id' | 'op' | 'punct' | 'eof'
  value: string
  line: number
  column: number
  quoted?: boolean
}

const ID = /^(?:[A-Za-z_\u0080-\uffff][\w\u0080-\uffff]*|-?(?:\.\d+|\d+(?:\.\d*)?))/u
const KEYWORDS = new Set(['node', 'edge', 'graph', 'digraph', 'subgraph', 'strict'])

function lex(text: string, issues: ParseIssue[]): DotToken[] {
  const toks: DotToken[] = []
  let i = 0
  let line = 1
  let column = 1
  const advance = (n: number) => {
    for (let k = 0; k < n && i < text.length; k++, i++) {
      if (text[i] === '\n') {
        line++
        column = 1
      } else column++
    }
  }
  const push = (
    kind: DotToken['kind'],
    value: string,
    at: { line: number; column: number },
    quoted = false,
  ) => toks.push(quoted ? { kind, value, ...at, quoted } : { kind, value, ...at })

  while (i < text.length) {
    const c = text[i]
    const at = { line, column }
    if (/\s/.test(c)) advance(1)
    else if (c === '#' || text.startsWith('//', i)) {
      const end = text.indexOf('\n', i)
      advance((end === -1 ? text.length : end) - i)
    } else if (text.startsWith('/*', i)) {
      const end = text.indexOf('*/', i + 2)
      if (end === -1) {
        issues.push(issue('error', line, column, 'Chú thích /* chưa được đóng bằng */'))
        advance(text.length - i)
      } else advance(end + 2 - i)
    } else if (text.startsWith('--', i) || text.startsWith('->', i)) {
      push('op', text.slice(i, i + 2), at)
      advance(2)
    } else if ('{}[]=;,:'.includes(c)) {
      push('punct', c, at)
      advance(1)
    } else if (c === '"') {
      let j = i + 1
      let value = ''
      while (j < text.length && text[j] !== '"') {
        if (text[j] === '\\' && text[j + 1] === '"') j++
        value += text[j]
        j++
      }
      if (j >= text.length) issues.push(issue('error', line, column, 'Chuỗi trong dấu nháy chưa được đóng'))
      push('id', value, at, true)
      advance(j + 1 - i)
    } else {
      const m = ID.exec(text.slice(i))
      if (m) {
        push('id', m[0], at)
        advance(m[0].length)
      } else {
        issues.push(issue('error', line, column, `Ký tự "${c}" không hợp lệ trong DOT`))
        advance(1)
      }
    }
  }
  toks.push({ kind: 'eof', value: '', line, column })
  return toks
}

class Stop extends Error {}

export function parseDot(text: string): ParseResult {
  const b = new GraphBuilder()
  const toks = lex(text, b.issues)
  let p = 0
  let directed = false
  const peek = () => toks[p]
  const next = () => toks[Math.min(p++, toks.length - 1)]
  const isKw = (t: DotToken, kw: string) => t.kind === 'id' && !t.quoted && t.value.toLowerCase() === kw
  const isPunct = (t: DotToken, v: string) => t.kind === 'punct' && t.value === v
  const describe = (t: DotToken) => (t.kind === 'eof' ? 'cuối file' : `"${t.value}"`)
  const fail = (t: DotToken, message: string, hint?: string): never => {
    b.issues.push(issue('error', t.line, t.column, message, hint))
    throw new Stop()
  }
  const expect = (v: string) => {
    const t = next()
    if (!isPunct(t, v)) fail(t, `Cần "${v}" nhưng gặp ${describe(t)}`)
  }

  const readAttrs = () => {
    const attrs = new Map<string, DotToken>()
    while (isPunct(peek(), '[')) {
      next()
      for (;;) {
        const t = next()
        if (isPunct(t, ']')) break
        if (isPunct(t, ',') || isPunct(t, ';')) continue
        if (t.kind !== 'id') fail(t, `Cần tên thuộc tính nhưng gặp ${describe(t)}`, 'Ví dụ: [weight=5]')
        expect('=')
        const v = next()
        if (v.kind !== 'id') fail(v, 'Thiếu giá trị thuộc tính')
        attrs.set(t.value.toLowerCase(), v)
      }
    }
    return attrs
  }

  const num = (attrs: Map<string, DotToken>, key: string) => {
    const v = attrs.get(key)
    if (!v) return undefined
    const n = Number(v.value)
    if (v.value.trim() !== '' && Number.isFinite(n)) return n
    if (key !== 'label')
      b.issues.push(issue('warning', v.line, v.column, `${key}="${v.value}" không phải số, bỏ qua`))
    return undefined
  }

  try {
    if (isKw(peek(), 'strict')) next()
    const head = next()
    if (isKw(head, 'digraph')) directed = true
    else if (!isKw(head, 'graph')) {
      fail(head, 'File DOT phải bắt đầu bằng "graph" hoặc "digraph"', 'Ví dụ: graph { A -- B }')
    }
    if (peek().kind === 'id') next()
    expect('{')
    for (;;) {
      const t = peek()
      if (t.kind === 'eof') fail(t, 'Thiếu dấu "}" để đóng đồ thị')
      if (isPunct(t, '}')) {
        next()
        break
      }
      if (isPunct(t, ';') || isPunct(t, ',')) {
        next()
        continue
      }
      if (isKw(t, 'subgraph') || isPunct(t, '{')) {
        fail(t, 'Chưa hỗ trợ subgraph', 'Viết các cạnh trực tiếp trong khối chính')
      }
      if (isKw(t, 'node') || isKw(t, 'edge') || isKw(t, 'graph')) {
        next()
        readAttrs()
        continue
      }
      if (t.kind !== 'id') fail(t, `Không mong đợi ${describe(t)}`)
      next()
      if (isPunct(peek(), '=')) {
        next()
        if (next().kind !== 'id') fail(t, `Thiếu giá trị cho "${t.value}"`)
        continue
      }
      if (isPunct(peek(), ':')) fail(peek(), 'Chưa hỗ trợ cổng (port) của đỉnh')

      const chain = [t]
      while (peek().kind === 'op') {
        const op = next()
        const want = directed ? '->' : '--'
        if (op.value !== want) {
          fail(
            op,
            `Đồ thị ${directed ? 'có hướng (digraph)' : 'vô hướng (graph)'} phải dùng "${want}"`,
            directed ? 'Đổi "--" thành "->"' : 'Đổi "->" thành "--", hoặc đổi "graph" thành "digraph"',
          )
        }
        const target = next()
        if (target.kind !== 'id') fail(target, 'Thiếu tên đỉnh sau mũi tên')
        chain.push(target)
      }
      const attrs = readAttrs()
      const ids = chain.map((c) => b.node(c.value, c.line, c.column))
      const weight = num(attrs, 'weight') ?? num(attrs, 'label')
      const capacity = num(attrs, 'capacity')
      for (let k = 0; k + 1 < ids.length; k++) {
        const from = ids[k]
        const to = ids[k + 1]
        if (from !== null && to !== null) b.edge(from, to, weight, capacity)
      }
    }
    const rest = peek()
    if (rest.kind !== 'eof')
      b.issues.push(issue('warning', rest.line, rest.column, 'Bỏ qua phần sau dấu "}"'))
  } catch (err) {
    if (!(err instanceof Stop)) throw err
  }
  return { graph: b.finish(directed), issues: b.issues }
}

const PLAIN = new RegExp(`${ID.source}$`, 'u')
const quote = (s: string) =>
  PLAIN.test(s) && !KEYWORDS.has(s.toLowerCase()) ? s : `"${s.replace(/["\\]/g, '\\$&')}"`

export function serializeDot(g: Graph): string {
  const label = new Map(g.nodes.map((n) => [n.id, quote(n.label)]))
  const op = g.directed ? '->' : '--'
  const out = [`${g.directed ? 'digraph' : 'graph'} {`]
  for (const n of g.nodes) out.push(`  ${label.get(n.id)};`)
  for (const e of g.edges) {
    const attrs: string[] = []
    if (g.weighted) attrs.push(`weight=${formatNumber(e.weight ?? 1)}`)
    if (e.capacity !== undefined) attrs.push(`capacity=${formatNumber(e.capacity)}`)
    const tail = attrs.length ? ` [${attrs.join(', ')}]` : ''
    out.push(`  ${label.get(e.from)} ${op} ${label.get(e.to)}${tail};`)
  }
  out.push('}')
  return out.join('\n') + '\n'
}
