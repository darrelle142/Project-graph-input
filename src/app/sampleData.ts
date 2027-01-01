import type { AlgorithmKey } from '../algorithms/registry.ts'
import { parseEdgeList } from '../core/formats/edgeList.ts'
import { moveNode } from '../core/operations.ts'
import type { Graph } from '../core/types.ts'

type Sample = { text: string; at: Record<string, [number, number]> }

/** Mỗi thuật toán một đồ thị mẫu. */
const SAMPLES: Record<AlgorithmKey, Sample> = {
  dijkstra: {
    text: '# undirected\nA B 4\nA C 2\nB C 1\nB D 5\nC D 8\nD E 3',
    at: { A: [140, 180], B: [320, 100], C: [330, 300], D: [520, 180], E: [650, 330] },
  },
  'max-flow': {
    text: '# directed\ns A 10\ns B 8\nA B 3\nA C 7\nB D 9\nD C 4\nC t 10\nD t 6',
    at: { s: [100, 220], A: [280, 100], B: [280, 340], C: [500, 100], D: [500, 340], t: [680, 220] },
  },
  // Ba thành phần liên thông mạnh: {A, B, C}, {D, E}, {F}.
  tarjan: {
    text: '# directed\nA B\nB C\nC A\nB D\nD E\nE D\nE F',
    at: { A: [120, 120], B: [280, 220], C: [120, 320], D: [440, 120], E: [440, 320], F: [620, 320] },
  },
}

/** Đồ thị mẫu, đi qua đúng parser của lõi để canvas cũng kiểm tra lõi. */
export function sampleGraph(key: AlgorithmKey = 'dijkstra'): Graph {
  const { text, at } = SAMPLES[key]
  const g = parseEdgeList(text).graph
  return g.nodes.reduce((acc, n) => moveNode(acc, n.id, ...at[n.label]), g)
}
