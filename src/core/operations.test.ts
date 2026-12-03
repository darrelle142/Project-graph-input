import { describe, expect, it } from 'vitest'
import {
  addEdge,
  carryPositions,
  addNode,
  createGraph,
  findEdge,
  findNodeByLabel,
  labelForIndex,
  labelProblem,
  moveNode,
  nextLabel,
  removeEdge,
  removeNode,
  reverseEdge,
  setDirected,
  setWeighted,
  updateEdge,
  updateNode,
} from './operations.ts'
import { GraphError } from './types.ts'

const triangle = () => {
  let g = createGraph()
  g = addNode(g)
  g = addNode(g)
  g = addNode(g)
  g = addEdge(g, 'n1', 'n2', { weight: 4 })
  g = addEdge(g, 'n2', 'n3')
  return addEdge(g, 'n3', 'n1', { weight: 2, capacity: 7 })
}

describe('labelForIndex', () => {
  it.each([
    [0, 'A'],
    [25, 'Z'],
    [26, 'AA'],
    [27, 'AB'],
    [701, 'ZZ'],
    [702, 'AAA'],
  ])('%i → %s', (i, label) => expect(labelForIndex(i)).toBe(label))
})

describe('labelProblem', () => {
  it('chấp nhận tên thường, số và tiếng Việt', () => {
    for (const ok of ['A', 'x1', '42', 'Hà_Nội', 's-t']) expect(labelProblem(ok)).toBeNull()
  })
  it('từ chối tên rỗng, có khoảng trắng hoặc ký hiệu cú pháp', () => {
    expect(labelProblem('')).toMatch('trống')
    expect(labelProblem('A B')).toMatch('khoảng trắng')
    expect(labelProblem('A(5)')).toMatch('"("')
    expect(labelProblem('A:')).toMatch('":"')
  })
})

describe('thao tác đỉnh', () => {
  it('tự sinh id và tên theo thứ tự', () => {
    const g = triangle()
    expect(g.nodes.map((n) => [n.id, n.label])).toEqual([
      ['n1', 'A'],
      ['n2', 'B'],
      ['n3', 'C'],
    ])
  })

  it('tên mới lấp chỗ trống sau khi xóa', () => {
    const g = removeNode(triangle(), 'n1')
    expect(nextLabel(g)).toBe('A')
    expect(addNode(g).nodes.at(-1)).toMatchObject({ id: 'n4', label: 'A' })
  })

  it('không sửa đồ thị cũ', () => {
    const g = triangle()
    const before = JSON.stringify(g)
    addNode(g)
    moveNode(g, 'n1', 10, 20)
    removeNode(g, 'n2')
    expect(JSON.stringify(g)).toBe(before)
  })

  it('xóa đỉnh thì xóa luôn cạnh nối với nó', () => {
    const g = removeNode(triangle(), 'n1')
    expect(g.nodes).toHaveLength(2)
    expect(g.edges.map((e) => e.id)).toEqual(['e2'])
  })

  it('đổi tên và di chuyển đỉnh', () => {
    let g = updateNode(triangle(), 'n1', { label: 'S' })
    g = moveNode(g, 'n1', 5, 6)
    expect(findNodeByLabel(g, 'S')).toEqual({ id: 'n1', label: 'S', x: 5, y: 6 })
  })

  it('báo lỗi khi tên trùng, tên sai hoặc id không tồn tại', () => {
    const g = triangle()
    expect(() => addNode(g, { label: 'A' })).toThrow(GraphError)
    expect(() => addNode(g, { id: 'n1' })).toThrow('đã tồn tại')
    expect(() => updateNode(g, 'n1', { label: 'B' })).toThrow('đã được dùng')
    expect(() => updateNode(g, 'n1', { label: 'A B' })).toThrow('khoảng trắng')
    expect(() => updateNode(g, 'zz', { x: 1 })).toThrow('Không có đỉnh')
    expect(() => removeNode(g, 'zz')).toThrow(GraphError)
  })

  it('giữ nguyên tên của chính nó khi cập nhật', () => {
    expect(() => updateNode(triangle(), 'n1', { label: 'A' })).not.toThrow()
  })
})

describe('thao tác cạnh', () => {
  it('chỉ lưu thuộc tính được truyền vào', () => {
    const g = triangle()
    expect(findEdge(g, 'e2')).toEqual({ id: 'e2', from: 'n2', to: 'n3' })
    expect(findEdge(g, 'e3')).toEqual({ id: 'e3', from: 'n3', to: 'n1', weight: 2, capacity: 7 })
  })

  it('sửa, đảo chiều và xóa cạnh', () => {
    let g = updateEdge(triangle(), 'e1', { weight: 9 })
    g = reverseEdge(g, 'e1')
    expect(findEdge(g, 'e1')).toEqual({ id: 'e1', from: 'n2', to: 'n1', weight: 9 })
    g = removeEdge(g, 'e1')
    expect(findEdge(g, 'e1')).toBeUndefined()
    expect(addEdge(g, 'n1', 'n2').edges.at(-1)?.id).toBe('e4')
  })

  it('báo lỗi khi đỉnh hoặc cạnh không tồn tại', () => {
    const g = triangle()
    expect(() => addEdge(g, 'n1', 'zz')).toThrow('Không có đỉnh')
    expect(() => addEdge(g, 'n1', 'n2', { id: 'e1' })).toThrow('đã tồn tại')
    expect(() => updateEdge(g, 'zz', { weight: 1 })).toThrow('Không có cạnh')
    expect(() => reverseEdge(g, 'zz')).toThrow(GraphError)
    expect(() => removeEdge(g, 'zz')).toThrow(GraphError)
  })
})

describe('cờ của đồ thị', () => {
  it('trả lại đúng đồ thị cũ nếu không đổi gì', () => {
    const g = triangle()
    expect(setDirected(g, false)).toBe(g)
    expect(setWeighted(g, false)).toBe(g)
    expect(setDirected(g, true).directed).toBe(true)
    expect(setWeighted(g, true).weighted).toBe(true)
  })
})

describe('carryPositions', () => {
  it('chép tọa độ theo tên cho đỉnh chưa có tọa độ', () => {
    const prev = addNode(addNode(createGraph(), { label: 'A', x: 1, y: 2 }), { label: 'B', x: 3, y: 4 })
    const next = addNode(addNode(addNode(createGraph(), { label: 'B' }), { label: 'A', x: 9, y: 9 }), {
      label: 'C',
    })
    const out = carryPositions(prev, next)
    expect(out.nodes.map((n) => [n.label, n.x, n.y])).toEqual([
      ['B', 3, 4],
      ['A', 9, 9],
      ['C', undefined, undefined],
    ])
    expect(carryPositions(prev, createGraph())).toEqual(createGraph())
  })
})
