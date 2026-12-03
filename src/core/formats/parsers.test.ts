import { describe, expect, it } from 'vitest'
import { canonicalize, diffGraphs, sameGraph } from '../canonical.ts'
import { parseAdjacencyList } from './adjacencyList.ts'
import { parseCompetitive } from './competitive.ts'
import { parseDot, serializeDot } from './dot.ts'
import { parseEdgeList } from './edgeList.ts'
import { parseJson } from './json.ts'
import { parseMatrix, serializeMatrix } from './matrix.ts'
import { detectFormat, parseAuto } from './registry.ts'
import { formatNumber, hasErrors, readLines, type ParseIssue } from './shared.ts'

const edges = (text: string, parse = parseEdgeList) => canonicalize(parse(text).graph).edges
const pos = (i: ParseIssue) => [i.severity, i.line, i.column]

describe('shared', () => {
  it('readLines bỏ chú thích, dòng trống và đọc chỉ thị', () => {
    const r = readLines('# có hướng\n\nA B # chú thích\n// cả dòng\nC D // cuối')
    expect(r.directed).toBe(true)
    expect(r.lines).toEqual([
      { line: 3, text: 'A B ' },
      { line: 5, text: 'C D ' },
    ])
    expect(readLines('# vô hướng').directed).toBe(false)
  })

  it('formatNumber bỏ sai số dấu phẩy động', () => {
    expect(formatNumber(0.1 + 0.2)).toBe('0.3')
    expect(formatNumber(5)).toBe('5')
  })
})

describe('parseEdgeList', () => {
  it('đọc cạnh, trọng số, đỉnh đứng riêng và dấu phẩy', () => {
    const r = parseEdgeList('A B 5\nB, C, 2.5\nD')
    expect(r.issues).toEqual([])
    expect(r.graph.weighted).toBe(true)
    expect(r.graph.directed).toBe(false)
    expect(canonicalize(r.graph)).toMatchObject({
      nodes: ['A', 'B', 'C', 'D'],
      edges: ['A--B w=5', 'B--C w=2.5'],
    })
  })

  it('dấu -> làm đồ thị thành có hướng, dấu - thì không', () => {
    expect(parseEdgeList('A -> B').graph.directed).toBe(true)
    expect(parseEdgeList('A → B').graph.directed).toBe(true)
    expect(parseEdgeList('A - B').graph.directed).toBe(false)
    expect(parseEdgeList('A -> B', { directed: false }).graph.directed).toBe(false)
    expect(parseEdgeList('# undirected\nA -> B', { directed: true }).graph.directed).toBe(false)
  })

  it('không trọng số khi không có số nào', () => {
    expect(parseEdgeList('A B\nB C').graph.weighted).toBe(false)
  })

  it('báo lỗi đúng dòng, cột và vẫn giữ các dòng đúng', () => {
    const r = parseEdgeList('A B 5\nB C x\nC D 1 2\nE(1) F\nG H')
    expect(r.issues.map(pos)).toEqual([
      ['error', 2, 5],
      ['error', 3, 7],
      ['error', 4, 1],
    ])
    expect(r.issues[0].hint).toMatch('Trọng số phải là số')
    expect(r.issues[1].message).toBe('Dòng có 4 phần, chỉ cần tối đa 3')
    expect(r.issues[2].message).toMatch('"("')
    expect(canonicalize(r.graph).edges).toEqual(['A--B w=5', 'G--H w=1'])
  })

  it('tên đỉnh sai ở cột thứ hai', () => {
    expect(parseEdgeList('A B(2)').issues.map(pos)).toEqual([['error', 1, 3]])
  })
})

describe('parseCompetitive', () => {
  it('đọc n m và m cạnh', () => {
    const r = parseCompetitive('4 3\n1 2 7\n2 3 1\n3 4 2')
    expect(r.issues).toEqual([])
    expect(canonicalize(r.graph).nodes).toEqual(['1', '2', '3', '4'])
    expect(canonicalize(r.graph).edges).toEqual(['1--2 w=7', '2--3 w=1', '3--4 w=2'])
  })

  it('tự nhận đỉnh đánh số từ 0', () => {
    const r = parseCompetitive('3 2\n0 1\n1 2')
    expect(r.issues.map((i) => i.severity)).toEqual(['warning'])
    expect(canonicalize(r.graph).nodes).toEqual(['0', '1', '2'])
    expect(parseCompetitive('3 1\n0 1', { zeroIndexed: true }).issues).toEqual([])
  })

  it('báo lỗi dòng đầu, đỉnh ngoài khoảng, số token sai, trọng số sai', () => {
    expect(parseCompetitive('A B').issues[0]).toMatchObject({
      line: 1,
      hint: 'Ví dụ: "5 6" nghĩa là 5 đỉnh, 6 cạnh',
    })
    const r = parseCompetitive('3 4\n1 5\n1\n1 2 x\n2 3')
    expect(r.issues.map(pos)).toEqual([
      ['error', 2, 3],
      ['error', 3, 1],
      ['error', 4, 5],
    ])
    expect(r.issues[0].hint).toBe('Đỉnh phải là số nguyên từ 1 đến 3')
    expect(r.graph.edges).toHaveLength(1)
  })

  it('thiếu cạnh là lỗi, thừa dòng là cảnh báo', () => {
    expect(parseCompetitive('3 3\n1 2\n2 3').issues[0]).toMatchObject({ severity: 'error', line: 4 })
    expect(parseCompetitive('3 1\n1 2\n2 3').issues[0]).toMatchObject({ severity: 'warning', line: 3 })
  })

  it('văn bản rỗng cho đồ thị rỗng', () => {
    expect(parseCompetitive('').graph.nodes).toEqual([])
  })
})

describe('parseMatrix', () => {
  it('ma trận không tiêu đề: tên A, B, C; đối xứng thì vô hướng', () => {
    const r = parseMatrix('0 4 0\n4 0 1\n0 1 0')
    expect(r.issues).toEqual([])
    expect(r.graph.directed).toBe(false)
    expect(canonicalize(r.graph).edges).toEqual(['A--B w=4', 'B--C w=1'])
  })

  it('không đối xứng thì có hướng; toàn 0/1 thì không trọng số', () => {
    const r = parseMatrix('0 1\n0 0')
    expect(r.graph.directed).toBe(true)
    expect(r.graph.weighted).toBe(false)
  })

  it('đọc hàng tiêu đề, cột tên và ký hiệu không có cạnh', () => {
    const r = parseMatrix('  x y\nx - 2\ny 2 .')
    expect(r.issues).toEqual([])
    expect(canonicalize(r.graph)).toMatchObject({ nodes: ['x', 'y'], edges: ['x--y w=2'] })
  })

  it('chỉ có cột tên, không có hàng tiêu đề', () => {
    expect(canonicalize(parseMatrix('p 0 1\nq 1 0').graph).nodes).toEqual(['p', 'q'])
  })

  it('báo hàng thiếu ô, ô không phải số, thiếu hàng', () => {
    const r = parseMatrix('0 1 0\n1 0\n0 y 0')
    expect(r.issues.map(pos)).toEqual([
      ['error', 2, 1],
      ['error', 3, 3],
    ])
    expect(r.issues[0].message).toBe('Hàng 2 có 2 ô, cần 3 ô')
    expect(parseMatrix('0 1 1\n1 0 1').issues[0].message).toBe('Có 2 hàng nhưng cần 3 hàng')
  })

  it('cảnh báo khi ép vô hướng mà ma trận không đối xứng, hoặc tên hàng lệch tiêu đề', () => {
    expect(parseMatrix('0 1\n0 0', { directed: false }).issues[0].severity).toBe('warning')
    expect(parseMatrix('  a b\nz 0 1\nb 1 0').issues[0].message).toMatch('khác tên cột')
  })

  it('serializeMatrix căn thẳng cột', () => {
    expect(serializeMatrix(parseMatrix('0 10\n10 0').graph)).toBe(
      '# undirected\n    A  B\n A  0 10\n B 10  0\n',
    )
  })
})

describe('parseAdjacencyList', () => {
  it('ghép A:B và B:A thành một cạnh vô hướng', () => {
    const r = parseAdjacencyList('A: B(5), C\nB: A(5)\nC: A')
    expect(r.issues).toEqual([])
    expect(r.graph.directed).toBe(false)
    expect(edges('A: B(5), C\nB: A(5)\nC: A', parseAdjacencyList)).toEqual(['A--B w=5', 'A--C w=1'])
  })

  it('không đối xứng thì có hướng', () => {
    const r = parseAdjacencyList('A: B C\nB: C')
    expect(r.graph.directed).toBe(true)
    expect(r.graph.weighted).toBe(false)
    expect(r.graph.edges).toHaveLength(3)
  })

  it('chấp nhận khoảng trắng trong ngoặc và đỉnh không có cạnh', () => {
    const r = parseAdjacencyList('A: B( 2 )\nB: A(2)\nD\nE:')
    expect(r.issues).toEqual([])
    expect(canonicalize(r.graph).nodes).toEqual(['A', 'B', 'D', 'E'])
  })

  it('báo lỗi thiếu dấu hai chấm, ngoặc lạc, trọng số sai', () => {
    const r = parseAdjacencyList('A B C\nA: B(5\nA: B(x)\nA B: C\nA: B)')
    expect(r.issues.map(pos)).toEqual([
      ['error', 1, 1],
      ['error', 2, 5],
      ['error', 3, 4],
      ['error', 4, 1],
      ['error', 5, 5],
    ])
  })
})

describe('parseJson', () => {
  it('chấp nhận đỉnh viết tắt và cạnh tham chiếu theo tên', () => {
    const r = parseJson(
      '{ "nodes": ["A", {"id": "b", "label": "B"}], "edges": [{"from": "A", "to": "B", "weight": 2}] }',
    )
    expect(r.issues).toEqual([])
    expect(r.graph.weighted).toBe(true)
    expect(canonicalize(r.graph).edges).toEqual(['A--B w=2'])
  })

  it('lỗi cú pháp có dòng và cột', () => {
    const r = parseJson('{\n  "nodes": [\n    "A",\n  ]\n}')
    expect(r.issues).toHaveLength(1)
    expect(r.issues[0]).toMatchObject({ line: 4, column: 3 })
    expect(parseJson('{"a":1,}').issues[0]).toMatchObject({ line: 1, column: 8 })
    expect(parseJson('{"a": [1,').issues[0]).toMatchObject({ line: 1, column: 10 })
  })

  it('báo lỗi cấu trúc', () => {
    expect(parseJson('[1]').issues[0].message).toMatch('object')
    expect(parseJson('{}').issues[0].message).toMatch('nodes')
    const r = parseJson(
      JSON.stringify({
        version: 99,
        nodes: [{}, 'A', 'A', { id: 'b', label: 'A' }, { id: 'c', label: 'x y' }, { id: 'd', x: 'no' }],
        edges: [1, { from: 'A', to: 'Z' }, { from: 'A', to: 'A', weight: 'nặng' }],
      }),
    )
    expect(r.issues.map((i) => i.message)).toEqual([
      'File được tạo bởi phiên bản mới hơn (version 99)',
      'nodes[0] thiếu "id"',
      'nodes[2]: id "A" bị trùng',
      'nodes[3]: tên "A" bị trùng',
      'nodes[4]: Tên đỉnh "x y" chứa khoảng trắng',
      'nodes[5]: x, y phải là số',
      'edges[0] phải là object',
      'edges[1]: không tìm thấy đỉnh "Z"',
      'edges[2]: weight, capacity phải là số',
    ])
    expect(parseJson('{"nodes": [], "edges": 3}').issues[0].message).toMatch('edges')
  })

  it('tự sửa id cạnh bị trùng', () => {
    const r = parseJson(
      '{"nodes":["A","B"],"edges":[{"id":"x","from":"A","to":"B"},{"id":"x","from":"B","to":"A"}]}',
    )
    expect(r.graph.edges.map((e) => e.id)).toEqual(['x', 'e2'])
  })
})

describe('parseDot', () => {
  it('đọc chuỗi cạnh, thuộc tính, chú thích và tên có dấu nháy', () => {
    const text = `/* mạng */ strict digraph G {
      rankdir = LR; node [shape=circle]
      s -> a -> "t_1" [weight=3, capacity=9] // hai cạnh
      # dòng chú thích
      lone;
      a -> s [label=4];
      t_1 -> s [label="xa"]
    }`
    const r = parseDot(text)
    expect(r.issues).toEqual([])
    expect(r.graph.directed).toBe(true)
    expect(canonicalize(r.graph).edges).toEqual(['a->s w=4', 'a->t_1 w=3 c=9', 's->a w=3 c=9', 't_1->s w=1'])
    expect(canonicalize(r.graph).nodes).toContain('lone')
  })

  it.each([
    ['A -- B', 1, 1, 'phải bắt đầu'],
    ['graph { A -> B }', 1, 11, 'phải dùng "--"'],
    ['digraph { A -- B }', 1, 13, 'phải dùng "->"'],
    ['graph { A -- }', 1, 14, 'Thiếu tên đỉnh'],
    ['graph { A -- B', 1, 15, 'Thiếu dấu "}"'],
    ['graph { subgraph x { A } }', 1, 9, 'subgraph'],
    ['graph { A:n -- B }', 1, 10, 'port'],
    ['graph { A [weight 3] }', 1, 19, 'Cần "="'],
    ['graph { A [=3] }', 1, 12, 'tên thuộc tính'],
    ['graph { A [w=] }', 1, 14, 'Thiếu giá trị'],
    ['graph { a = }', 1, 9, 'Thiếu giá trị'],
    ['graph { ] }', 1, 9, 'Không mong đợi'],
    ['graph', 1, 6, 'Cần "{"'],
  ])('%s → lỗi tại %i:%i', (text, line, column, msg) => {
    const errors = parseDot(text).issues.filter((i) => i.severity === 'error')
    expect(errors[0]).toMatchObject({ line, column })
    expect(errors[0].message).toMatch(msg)
  })

  it('lỗi của bộ tách token', () => {
    expect(parseDot('graph { A -- B } /* mở').issues[0].message).toMatch('/*')
    expect(parseDot('graph { "A -- B }').issues[0].message).toMatch('dấu nháy')
    expect(parseDot('graph { A @ B }').issues[0].message).toMatch('"@"')
  })

  it('cảnh báo trọng số không phải số và phần thừa', () => {
    const r = parseDot('graph { A -- B [weight=nặng] } x')
    expect(r.issues.map((i) => i.severity)).toEqual(['warning', 'warning'])
  })

  it('serializeDot đặt tên khó trong dấu nháy', () => {
    const r = parseDot('graph { "node" -- "1a" }')
    expect(serializeDot(r.graph)).toBe('graph {\n  "node";\n  "1a";\n  "node" -- "1a";\n}\n')
  })
})

describe('detectFormat', () => {
  it.each([
    ['{"nodes":[]}', 'json'],
    ['# chú thích\ndigraph { a -> b }', 'dot'],
    ['A: B, C', 'adjacency-list'],
    ['3 2\n1 2\n2 3', 'competitive'],
    ['1 2\n2 3\n3 1', 'edge-list'],
    ['0 1\n1 0', 'matrix'],
    ['  A B\nA 0 1\nB 1 0', 'matrix'],
    ['  1 2\n1 0 1\n2 1 0', 'matrix'],
    ['A B\nB C', 'edge-list'],
    ['', 'edge-list'],
  ])('%j → %s', (text, format) => expect(detectFormat(text)).toBe(format))

  it('parseAuto trả kèm định dạng đã đoán', () => {
    const r = parseAuto('3 2\n1 2\n2 3')
    expect(r.format).toBe('competitive')
    expect(hasErrors(r)).toBe(false)
  })
})

describe('canonical', () => {
  it('sameGraph bỏ qua id, thứ tự và chiều cạnh vô hướng', () => {
    expect(sameGraph(parseEdgeList('A B 1\nB C 2').graph, parseEdgeList('C B 2\nB A 1').graph)).toBe(true)
    expect(sameGraph(parseEdgeList('A B').graph, parseEdgeList('A -> B').graph)).toBe(false)
  })

  it('diffGraphs chỉ ra phần thiếu và thừa', () => {
    const expected = parseEdgeList('A B 1\nB C 2\nC D 3').graph
    const actual = parseEdgeList('A B 1\nB C 5\nC E 3\nC D 3').graph
    expect(diffGraphs(expected, actual)).toEqual({
      missingNodes: [],
      extraNodes: ['E'],
      missingEdges: ['B--C w=2'],
      extraEdges: ['B--C w=5', 'C--E w=3'],
    })
  })
})
