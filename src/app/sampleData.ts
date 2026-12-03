import { parseEdgeList } from '../core/formats/edgeList.ts'
import { moveNode } from '../core/operations.ts'
import type { Graph } from '../core/types.ts'

const SAMPLE_TEXT = `# undirected
A B 4
A C 2
B C 1
B D 5
C D 8
D E 3`

const POSITIONS: Record<string, [number, number]> = {
  A: [140, 180],
  B: [320, 100],
  C: [330, 300],
  D: [520, 180],
  E: [650, 330],
}

/** Đồ thị mẫu, đi qua đúng parser của lõi để canvas tạm cũng kiểm tra lõi. */
export function sampleGraph(): Graph {
  let g = parseEdgeList(SAMPLE_TEXT).graph
  for (const n of g.nodes) {
    const [x, y] = POSITIONS[n.label]
    g = moveNode(g, n.id, x, y)
  }
  return g
}
