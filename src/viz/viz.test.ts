import { describe, expect, it } from 'vitest'
import { parseEdgeList } from '../core/formats/edgeList.ts'
import { edgeCurvatures, edgeGeometry, loopGeometry } from './geometry.ts'
import { placeMissingNodes, relayout, WORLD } from './layout.ts'

const inWorld = (n: { x?: number; y?: number }) =>
  n.x! >= 0 && n.x! <= WORLD.width && n.y! >= 0 && n.y! <= WORLD.height

describe('layout', () => {
  it('bố trí toàn bộ khi chưa đỉnh nào có tọa độ, nằm trong khung', () => {
    const g = placeMissingNodes(parseEdgeList('A B\nB C\nC D\nD A\nA C').graph)
    expect(g.nodes.every(inWorld)).toBe(true)
    const [a, b] = g.nodes
    expect(Math.hypot(a.x! - b.x!, a.y! - b.y!)).toBeGreaterThan(40)
  })

  it('giữ nguyên đỉnh đã có tọa độ, chỉ đặt đỉnh mới', () => {
    let g = parseEdgeList('A B\nB C').graph
    g = { ...g, nodes: g.nodes.map((n, i) => (i < 2 ? { ...n, x: 100 + i * 100, y: 100 } : n)) }
    const out = placeMissingNodes(g)
    expect(out.nodes.slice(0, 2).map((n) => [n.x, n.y])).toEqual([
      [100, 100],
      [200, 100],
    ])
    expect(out.nodes[2].x).toBeDefined()
  })

  it('không làm gì nếu mọi đỉnh đã có tọa độ', () => {
    const g = placeMissingNodes(parseEdgeList('A B').graph)
    expect(placeMissingNodes(g)).toBe(g)
  })

  it('relayout co đồ thị vào khung', () => {
    const g = parseEdgeList('A B\nB C').graph
    const far = { ...g, nodes: g.nodes.map((n, i) => ({ ...n, x: i * 5000, y: -3000 })) }
    expect(relayout(far).nodes.every(inWorld)).toBe(true)
  })
})

describe('geometry', () => {
  it('cạnh đơn thẳng, cạnh trùng và cặp ngược chiều tỏa ra hai bên', () => {
    const g = parseEdgeList('A -> B\nB -> A\nA -> C\nC -> C\nC -> C').graph
    const c = edgeCurvatures(g)
    expect(c.get('e1')).toBe(-15)
    // B→A đảo dấu trong hệ quy chiếu của chính nó nên cong về phía đối diện A→B.
    expect(c.get('e2')).toBe(-15)
    expect(c.get('e3')).toBe(0)
    expect([c.get('e4'), c.get('e5')]).toEqual([0, 1])
  })

  it('đường thẳng cắt ở mép đỉnh, có chừa chỗ cho mũi tên', () => {
    const s = edgeGeometry({ x: 0, y: 0 }, { x: 100, y: 0 }, { directed: true, curve: 0 })
    expect(s.d).toBe('M20 0L73 0')
    expect(s.label).toEqual({ x: 50, y: 10 })
    expect(edgeGeometry({ x: 0, y: 0 }, { x: 100, y: 0 }, { directed: false, curve: 0 }).d).toBe('M20 0L80 0')
  })

  it('đường cong có đỉnh lệch đúng độ cong', () => {
    const s = edgeGeometry({ x: 0, y: 0 }, { x: 100, y: 0 }, { directed: false, curve: 15 })
    expect(s.d.startsWith('M')).toBe(true)
    expect(s.d).toContain('Q50 30')
    expect(s.label).toEqual({ x: 50, y: 15 })
  })

  it('khuyên nằm trên đỉnh, khuyên sau lớn hơn', () => {
    const a = loopGeometry({ x: 0, y: 0 }, 0)
    const b = loopGeometry({ x: 0, y: 0 }, 1)
    expect(a.label.y).toBeLessThan(0)
    expect(b.label.y).toBeLessThan(a.label.y)
  })
})
