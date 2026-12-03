import { describe, expect, it } from 'vitest'
import { canonicalize } from '../canonical.ts'
import { addEdge, addNode, createGraph } from '../operations.ts'
import type { Graph } from '../types.ts'
import { parseCompetitive, serializeCompetitive } from './competitive.ts'
import { FORMATS, type GraphFormat } from './registry.ts'
import { hasErrors } from './shared.ts'

type EdgeSpec = [string, string, number?, number?]

function build(directed: boolean, weighted: boolean, labels: string[], edges: EdgeSpec[]): Graph {
  let g = createGraph({ directed, weighted })
  labels.forEach((label, i) => (g = addNode(g, { label, x: i * 10, y: i * 5 })))
  const id = (l: string) => g.nodes.find((n) => n.label === l)!.id
  for (const [a, b, w, c] of edges) {
    g = addEdge(g, id(a), id(b), {
      ...(w === undefined ? {} : { weight: w }),
      ...(c === undefined ? {} : { capacity: c }),
    })
  }
  return g
}

const SAMPLES: Record<string, Graph> = {
  'vô hướng có trọng số + đỉnh cô lập': build(
    false,
    true,
    ['A', 'B', 'C', 'D', 'E', 'F'],
    [
      ['A', 'B', 4],
      ['A', 'C', 2],
      ['B', 'C', 1],
      ['B', 'D', 5],
      ['C', 'D', 8],
      ['D', 'E', 3],
    ],
  ),
  'có hướng không trọng số, có cặp cạnh ngược': build(
    true,
    false,
    ['1', '2', '3', '4', '5'],
    [
      ['1', '2'],
      ['2', '3'],
      ['3', '1'],
      ['3', '4'],
      ['4', '5'],
      ['5', '4'],
    ],
  ),
  'có hướng, trọng số âm và số thập phân': build(
    true,
    true,
    ['s', 't', 'Hà_Nội'],
    [
      ['s', 't', -2.5],
      ['t', 'Hà_Nội', 0.001],
      ['Hà_Nội', 's', 7],
    ],
  ),
  'chỉ một đỉnh': build(false, false, ['X'], []),
  rỗng: createGraph(),
}

// Đồ thị có khuyên và cạnh trùng: ma trận kề không biểu diễn được cạnh trùng.
const MULTI = build(
  false,
  true,
  ['A', 'B'],
  [
    ['A', 'A', 2],
    ['A', 'B', 3],
    ['A', 'B', 3],
  ],
)

const TEXT_FORMATS: GraphFormat[] = ['edge-list', 'matrix', 'adjacency-list', 'json', 'dot']

describe.each(TEXT_FORMATS)('round-trip %s', (format) => {
  const { parse, serialize } = FORMATS[format]

  it.each(Object.entries(SAMPLES))('%s', (_, g) => {
    // DOT luôn khai báo graph/digraph; các định dạng khác ghi `# directed`.
    const result = parse(serialize(g))
    expect(result.issues).toEqual([])
    const expected = canonicalize(g)
    // Ma trận kề không phân biệt "không trọng số" với "mọi trọng số bằng 1".
    expect(canonicalize(result.graph)).toEqual(expected)
  })

  if (format !== 'matrix') {
    it('khuyên và cạnh trùng', () => {
      expect(canonicalize(parse(serialize(MULTI)).graph)).toEqual(canonicalize(MULTI))
    })
  }
})

describe('round-trip giữ thêm thông tin', () => {
  const withCapacity = build(
    true,
    true,
    ['s', 'a', 't'],
    [
      ['s', 'a', 1, 10],
      ['a', 't', 2, 4],
    ],
  )

  it('JSON giữ nguyên id, tọa độ, capacity', () => {
    const { graph } = FORMATS.json.parse(FORMATS.json.serialize(withCapacity))
    expect(graph).toEqual(withCapacity)
  })

  it('DOT giữ capacity', () => {
    expect(canonicalize(FORMATS.dot.parse(FORMATS.dot.serialize(withCapacity)).graph)).toEqual(
      canonicalize(withCapacity),
    )
  })
})

describe('round-trip định dạng thi lập trình', () => {
  it.each(['có hướng không trọng số, có cặp cạnh ngược', 'chỉ một đỉnh'])('%s', (name) => {
    const g = SAMPLES[name]
    // Đỉnh "X" sẽ thành "1": so sánh cấu trúc sau khi đọc lại hai lần.
    const once = parseCompetitive(serializeCompetitive(g), { directed: g.directed })
    expect(hasErrors(once)).toBe(false)
    const twice = parseCompetitive(serializeCompetitive(once.graph), { directed: g.directed })
    expect(canonicalize(twice.graph)).toEqual(canonicalize(once.graph))
    expect(once.graph.edges).toHaveLength(g.edges.length)
  })

  it('giữ số hiệu khi tên đỉnh là 1..n', () => {
    const g = SAMPLES['có hướng không trọng số, có cặp cạnh ngược']
    const text = serializeCompetitive(g, { directive: true })
    expect(text.split('\n')[0]).toBe('# directed')
    expect(canonicalize(parseCompetitive(text).graph)).toEqual(canonicalize(g))
  })

  it('đánh số lại khi tên đỉnh là chữ', () => {
    expect(serializeCompetitive(SAMPLES['vô hướng có trọng số + đỉnh cô lập'])).toBe(
      '6 6\n1 2 4\n1 3 2\n2 3 1\n2 4 5\n3 4 8\n4 5 3\n',
    )
  })
})
