// Tự bố trí đỉnh bằng d3-force. Chỉ dùng phần tính toán, phần vẽ do canvas tự làm.
import {
  forceCollide,
  forceLink,
  forceManyBody,
  forceSimulation,
  forceX,
  forceY,
  type SimulationLinkDatum,
  type SimulationNodeDatum,
} from 'd3-force'
import type { Graph } from '../core/types.ts'

/** Hệ tọa độ "thế giới" của canvas; canvas tự co giãn để vừa khung. */
export const WORLD = { width: 800, height: 500, margin: 50 }

interface SimNode extends SimulationNodeDatum {
  id: string
}

const round = (v: number) => Math.round(v * 10) / 10
const hasPos = (n: { x?: number; y?: number }) => n.x !== undefined && n.y !== undefined

function simulate(g: Graph, nodes: SimNode[], ticks: number) {
  const links: SimulationLinkDatum<SimNode>[] = g.edges
    .filter((e) => e.from !== e.to)
    .map((e) => ({ source: e.from, target: e.to }))
  const sim = forceSimulation(nodes)
    .force(
      'link',
      forceLink<SimNode, SimulationLinkDatum<SimNode>>(links)
        .id((d) => d.id)
        .distance(110),
    )
    .force('charge', forceManyBody().strength(-420))
    .force('collide', forceCollide(38))
    .force('x', forceX(WORLD.width / 2).strength(0.05))
    .force('y', forceY(WORLD.height / 2).strength(0.08))
    .stop()
  sim.tick(ticks)
}

/**
 * Đưa đồ thị vào giữa khung WORLD. Đồ thị nhỏ được giãn ra cho vừa khung, nhưng không bao giờ
 * bị ép nhỏ lại: ép nhỏ làm các đỉnh chồng lên nhau. Đồ thị lớn tràn ra ngoài khung,
 * canvas tự thu nhỏ khi hiển thị.
 */
function fitToWorld(nodes: SimNode[]) {
  if (nodes.length === 0) return
  const xs = nodes.map((n) => n.x!)
  const ys = nodes.map((n) => n.y!)
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  const w = WORLD.width - 2 * WORLD.margin
  const h = WORLD.height - 2 * WORLD.margin
  const k = Math.max(1, Math.min(1.5, w / Math.max(1, maxX - minX), h / Math.max(1, maxY - minY)))
  const cx = (minX + maxX) / 2
  const cy = (minY + maxY) / 2
  for (const n of nodes) {
    n.x = WORLD.width / 2 + (n.x! - cx) * k
    n.y = WORLD.height / 2 + (n.y! - cy) * k
  }
}

function withPositions(g: Graph, nodes: SimNode[]): Graph {
  const pos = new Map(nodes.map((n) => [n.id, n]))
  return {
    ...g,
    nodes: g.nodes.map((n) => {
      const p = pos.get(n.id)!
      return { ...n, x: round(p.x!), y: round(p.y!) }
    }),
  }
}

/**
 * Đặt chỗ cho các đỉnh chưa có tọa độ; đỉnh đã có tọa độ đứng yên.
 * Nếu không đỉnh nào có tọa độ thì bố trí toàn bộ và co vào khung.
 */
export function placeMissingNodes(g: Graph): Graph {
  const missing = g.nodes.filter((n) => !hasPos(n))
  if (missing.length === 0) return g
  const fixedCount = g.nodes.length - missing.length
  const center = { x: WORLD.width / 2, y: WORLD.height / 2 }
  const byId = new Map(g.nodes.map((n) => [n.id, n]))

  const nodes: SimNode[] = g.nodes.map((n, i) => {
    if (hasPos(n)) return { id: n.id, x: n.x, y: n.y, fx: n.x, fy: n.y }
    // Bắt đầu gần trung bình các đỉnh kề đã có chỗ, nếu không thì theo vòng xoắn quanh tâm.
    const anchors = g.edges
      .flatMap((e) => (e.from === n.id ? [e.to] : e.to === n.id ? [e.from] : []))
      .map((id) => byId.get(id)!)
      .filter(hasPos)
    const a = i * 2.39996
    const r = 30 + 12 * Math.sqrt(i)
    const base =
      anchors.length > 0
        ? {
            x: anchors.reduce((s, p) => s + p.x!, 0) / anchors.length,
            y: anchors.reduce((s, p) => s + p.y!, 0) / anchors.length,
          }
        : center
    return { id: n.id, x: base.x + r * Math.cos(a), y: base.y + r * Math.sin(a) }
  })

  simulate(g, nodes, fixedCount === 0 ? 300 : 120)
  if (fixedCount === 0) fitToWorld(nodes)
  return withPositions(g, nodes)
}

/** Bố trí lại toàn bộ, bắt đầu từ vị trí hiện tại để hình không nhảy lung tung. */
export function relayout(g: Graph): Graph {
  const nodes: SimNode[] = g.nodes.map((n, i) => ({
    id: n.id,
    x: n.x ?? WORLD.width / 2 + 40 * Math.cos(i),
    y: n.y ?? WORLD.height / 2 + 40 * Math.sin(i),
  }))
  simulate(g, nodes, 300)
  fitToWorld(nodes)
  return withPositions(g, nodes)
}
