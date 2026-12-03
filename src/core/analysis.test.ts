import { describe, expect, it } from 'vitest'
import { adjacency, analyzeGraph, edgeCapacity, edgeWeight, graphSummary } from './analysis.ts'
import { addEdge, addNode, createGraph } from './operations.ts'
import type { Graph } from './types.ts'

function build(directed: boolean, labels: string[], edges: [string, string, number?][]): Graph {
  let g = createGraph({ directed })
  for (const label of labels) g = addNode(g, { id: label, label })
  for (const [a, b, w] of edges) g = addEdge(g, a, b, w === undefined ? {} : { weight: w })
  return g
}

describe('analyzeGraph', () => {
  it('đồ thị bình thường không có cảnh báo', () => {
    expect(analyzeGraph(build(false, ['A', 'B'], [['A', 'B']]))).toEqual([])
  })

  it('phát hiện khuyên, cạnh trùng và đỉnh cô lập', () => {
    const g = build(
      false,
      ['A', 'B', 'C'],
      [
        ['A', 'A'],
        ['A', 'B'],
        ['B', 'A'],
      ],
    )
    const kinds = analyzeGraph(g).map((w) => w.kind)
    expect(kinds).toEqual(['self-loop', 'parallel-edge', 'isolated-node'])
    expect(analyzeGraph(g)[1].message).toBe('Có 2 cạnh trùng A–B')
  })

  it('đồ thị có hướng: A→B và B→A không trùng', () => {
    const g = build(
      true,
      ['A', 'B'],
      [
        ['A', 'B'],
        ['B', 'A'],
      ],
    )
    expect(analyzeGraph(g)).toEqual([])
  })

  it('một đỉnh duy nhất không bị coi là cô lập', () => {
    expect(analyzeGraph(build(false, ['A'], []))).toEqual([])
  })
})

describe('adjacency', () => {
  it('vô hướng: cạnh có ở cả hai đầu, khuyên chỉ một lần', () => {
    const adj = adjacency(
      build(
        false,
        ['A', 'B'],
        [
          ['A', 'B'],
          ['B', 'B'],
        ],
      ),
    )
    expect(adj.get('A')?.map((n) => n.to)).toEqual(['B'])
    expect(adj.get('B')?.map((n) => n.to)).toEqual(['A', 'B'])
  })

  it('có hướng: chỉ theo chiều cạnh', () => {
    const adj = adjacency(build(true, ['A', 'B'], [['A', 'B']]))
    expect(adj.get('A')).toHaveLength(1)
    expect(adj.get('B')).toEqual([])
  })
})

describe('trọng số và tóm tắt', () => {
  it('trọng số mặc định là 1, capacity lấy theo weight nếu thiếu', () => {
    expect(edgeWeight({ id: 'e', from: 'a', to: 'b' })).toBe(1)
    expect(edgeCapacity({ id: 'e', from: 'a', to: 'b', weight: 3 })).toBe(3)
    expect(edgeCapacity({ id: 'e', from: 'a', to: 'b', weight: 3, capacity: 8 })).toBe(8)
  })

  it('graphSummary', () => {
    const g = { ...build(true, ['A', 'B'], [['A', 'B', 2]]), weighted: true }
    expect(graphSummary(g)).toBe('2 đỉnh, 1 cạnh, có hướng, có trọng số')
  })
})
