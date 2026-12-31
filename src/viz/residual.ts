// Đồ thị dư của một luồng: mỗi cạnh sinh một cung xuôi (còn tăng được) và một cung ngược (trả bớt được).
import type { EdgeId, Graph, GraphEdge, NodeId } from '../core/types.ts'

export interface ResidualArc extends GraphEdge {
  forward: boolean
  /** Khả năng dư; 0 nghĩa là cung không có mặt trong đồ thị dư. */
  left: number
}

export const arcId = (edge: EdgeId, forward: boolean) => `${edge}${forward ? '+' : '-'}`

/** Trả về cả cung có khả năng dư 0, để độ cong của các cung không nhảy khi luồng đổi. */
export function residualArcs(
  g: Graph,
  capacity: Record<EdgeId, number>,
  flow: Record<EdgeId, number>,
): ResidualArc[] {
  const arc = (edge: EdgeId, forward: boolean, from: NodeId, to: NodeId, left: number) => ({
    id: arcId(edge, forward),
    from,
    to,
    forward,
    left: left > 1e-9 ? left : 0,
  })
  return g.edges
    .filter((e) => capacity[e.id] !== undefined && e.from !== e.to)
    .flatMap((e) => {
      const f = flow[e.id] ?? 0
      return [arc(e.id, true, e.from, e.to, capacity[e.id] - f), arc(e.id, false, e.to, e.from, f)]
    })
}
