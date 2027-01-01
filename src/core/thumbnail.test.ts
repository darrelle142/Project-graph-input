import { expect, it } from 'vitest'
import { parseEdgeList } from './formats/edgeList.ts'
import { thumbnail } from './thumbnail.ts'

const at = (positions: [number, number][]) => {
  const g = parseEdgeList('A B').graph
  return { ...g, nodes: g.nodes.map((n, i) => ({ ...n, x: positions[i][0], y: positions[i][1] })) }
}

it('ảnh thu nhỏ co đồ thị vào giữa khung, giữ tỉ lệ', () => {
  expect(
    thumbnail(
      at([
        [0, 0],
        [440, 0],
      ]),
    ),
  ).toEqual({ edges: 'M6.0 20.0L50.0 20.0', nodes: 'M6.0 20.0h0M50.0 20.0h0' })
})

it('đồ thị rỗng, đỉnh trùng chỗ hoặc thiếu tọa độ không ra NaN', () => {
  const g = parseEdgeList('A B').graph
  expect(thumbnail({ ...g, nodes: [], edges: [] })).toEqual({ edges: '', nodes: '' })
  expect(thumbnail(g).nodes).toBe('M28.0 20.0h0M28.0 20.0h0')
})
