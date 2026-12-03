import type { Graph } from '../types.ts'
import { parseAdjacencyList, serializeAdjacencyList } from './adjacencyList.ts'
import { parseCompetitive, serializeCompetitive } from './competitive.ts'
import { parseDot, serializeDot } from './dot.ts'
import { parseEdgeList, serializeEdgeList } from './edgeList.ts'
import { parseJson, serializeJson } from './json.ts'
import { parseMatrix, serializeMatrix } from './matrix.ts'
import { isNumber, NO_EDGE, readLines, tokenize, type ParseOptions, type ParseResult } from './shared.ts'

export type GraphFormat = 'edge-list' | 'competitive' | 'matrix' | 'adjacency-list' | 'json' | 'dot'

export interface FormatInfo {
  name: string
  example: string
  extensions: string[]
  parse: (text: string, opts?: ParseOptions) => ParseResult
  serialize: (g: Graph) => string
}

export const FORMATS: Record<GraphFormat, FormatInfo> = {
  'edge-list': {
    name: 'Danh sách cạnh',
    example: 'A B 5\nB C 2',
    extensions: ['.txt', '.edges'],
    parse: parseEdgeList,
    serialize: serializeEdgeList,
  },
  competitive: {
    name: 'Định dạng thi lập trình',
    example: '3 2\n1 2 5\n2 3 2',
    extensions: ['.in', '.inp'],
    parse: parseCompetitive,
    serialize: (g) => serializeCompetitive(g),
  },
  matrix: {
    name: 'Ma trận kề',
    example: '  A B C\nA 0 5 0\nB 5 0 2\nC 0 2 0',
    extensions: ['.csv', '.mat'],
    parse: parseMatrix,
    serialize: serializeMatrix,
  },
  'adjacency-list': {
    name: 'Danh sách kề',
    example: 'A: B(5)\nB: A(5), C(2)\nC: B(2)',
    extensions: ['.adj'],
    parse: parseAdjacencyList,
    serialize: serializeAdjacencyList,
  },
  json: {
    name: 'JSON',
    example: '{ "nodes": ["A", "B"], "edges": [{ "from": "A", "to": "B", "weight": 5 }] }',
    extensions: ['.json'],
    parse: (text) => parseJson(text),
    serialize: serializeJson,
  },
  dot: {
    name: 'DOT (Graphviz)',
    example: 'graph { A -- B [weight=5]; B -- C [weight=2] }',
    extensions: ['.dot', '.gv'],
    parse: (text) => parseDot(text),
    serialize: serializeDot,
  },
}

const isCell = (s: string) => NO_EDGE.has(s) || isNumber(s)
const isNonNegInt = (s: string) => /^\d+$/.test(s)

/** Đoán định dạng từ nội dung, dùng khi người dùng dán hoặc kéo thả file. */
export function detectFormat(text: string): GraphFormat {
  const trimmed = text.trim()
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) return 'json'
  const { lines } = readLines(text)
  if (lines.length === 0) return 'edge-list'
  if (/^\s*(?:strict\s+)?(?:di)?graph\b/i.test(lines[0].text)) return 'dot'
  if (lines.some((l) => l.text.includes(':'))) return 'adjacency-list'

  const rows = lines.map((l) => tokenize(l.text).map((t) => t.value))
  const [head, ...rest] = rows

  if (head.length === 2 && head.every(isNonNegInt)) {
    const n = Number(head[0])
    const m = Number(head[1])
    const fits = rest.every(
      (r) =>
        (r.length === 2 || r.length === 3) && r.slice(0, 2).every((v) => isNonNegInt(v) && Number(v) <= n),
    )
    if (rest.length === m && fits) return 'competitive'
  }

  if (rows.length >= 2 && rows.every((r) => r.length === rows.length && r.every(isCell))) return 'matrix'
  if (!head.every(isCell) || (rest.length > 0 && rest.every((r) => r.length === head.length + 1))) {
    const n = head.length
    const body = rest.every(
      (r) => (r.length === n && r.every(isCell)) || (r.length === n + 1 && r.slice(1).every(isCell)),
    )
    if (n >= 2 && rest.length === n && body) return 'matrix'
  }
  return 'edge-list'
}

export function parseAuto(text: string, opts?: ParseOptions): ParseResult & { format: GraphFormat } {
  const format = detectFormat(text)
  return { ...FORMATS[format].parse(text, opts), format }
}
