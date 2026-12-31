// Hình học của cạnh: thẳng, cong (cạnh trùng / cặp ngược chiều) và khuyên.
import type { EdgeId, Graph } from '../core/types.ts'

export interface Point {
  x: number
  y: number
}

export interface EdgeShape {
  d: string
  label: Point
}

export const NODE_RADIUS = 20
const ARROW_GAP = 7
const SPACING = 30

const r1 = (v: number) => Math.round(v * 10) / 10

/**
 * Độ cong của từng cạnh, tính trong hệ quy chiếu "đỉnh id nhỏ → đỉnh id lớn".
 * Một cạnh đơn thì thẳng (0); nhiều cạnh giữa cùng cặp đỉnh thì tỏa ra hai bên.
 * Khuyên: số thứ tự của khuyên tại đỉnh đó.
 */
export function edgeCurvatures(g: Graph): Map<EdgeId, number> {
  const groups = new Map<string, EdgeId[]>()
  for (const e of g.edges) {
    const key = e.from <= e.to ? `${e.from}\u0000${e.to}` : `${e.to}\u0000${e.from}`
    const list = groups.get(key)
    if (list) list.push(e.id)
    else groups.set(key, [e.id])
  }
  const out = new Map<EdgeId, number>()
  const byId = new Map(g.edges.map((e) => [e.id, e]))
  for (const ids of groups.values()) {
    const first = byId.get(ids[0])!
    if (first.from === first.to) {
      ids.forEach((id, k) => out.set(id, k))
      continue
    }
    ids.forEach((id, k) => {
      const e = byId.get(id)!
      const offset = (k - (ids.length - 1) / 2) * SPACING
      // Cạnh đi ngược hệ quy chiếu thì đảo dấu, để vẫn cong về đúng phía đã định.
      out.set(id, e.from <= e.to ? offset : -offset)
    })
  }
  return out
}

/** Đường cạnh từ a tới b, cắt bớt ở mép đỉnh; `curve` là độ lệch của điểm điều khiển (px). */
export function edgeGeometry(a: Point, b: Point, opts: { directed: boolean; curve: number }): EdgeShape {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const len = Math.hypot(dx, dy) || 1
  const nx = -dy / len
  const ny = dx / len
  // Điểm điều khiển của đường cong bậc hai; đỉnh đường cong lệch đúng `curve` px.
  const c = { x: (a.x + b.x) / 2 + nx * opts.curve * 2, y: (a.y + b.y) / 2 + ny * opts.curve * 2 }
  const toward = (p: Point, q: Point, dist: number) => {
    const l = Math.hypot(q.x - p.x, q.y - p.y) || 1
    return { x: p.x + ((q.x - p.x) / l) * dist, y: p.y + ((q.y - p.y) / l) * dist }
  }
  const start = toward(a, opts.curve === 0 ? b : c, NODE_RADIUS)
  const end = toward(b, opts.curve === 0 ? a : c, NODE_RADIUS + (opts.directed ? ARROW_GAP : 0))
  const label = {
    x: 0.25 * a.x + 0.5 * c.x + 0.25 * b.x,
    y: 0.25 * a.y + 0.5 * c.y + 0.25 * b.y,
  }
  const d =
    opts.curve === 0
      ? `M${r1(start.x)} ${r1(start.y)}L${r1(end.x)} ${r1(end.y)}`
      : `M${r1(start.x)} ${r1(start.y)}Q${r1(c.x)} ${r1(c.y)} ${r1(end.x)} ${r1(end.y)}`
  // Nhãn trọng số đặt lệch khỏi đường thẳng một chút để không đè lên nét.
  const shift = opts.curve === 0 ? 10 : 0
  return { d, label: { x: r1(label.x + nx * shift), y: r1(label.y + ny * shift) } }
}

/** Khuyên vẽ phía trên đỉnh; khuyên thứ k lớn dần để không chồng nhau. */
export function loopGeometry(p: Point, index: number): EdgeShape {
  const size = 46 + index * 18
  const spread = 0.55
  const sx = p.x + NODE_RADIUS * Math.cos(-Math.PI / 2 - spread)
  const sy = p.y + NODE_RADIUS * Math.sin(-Math.PI / 2 - spread)
  const ex = p.x + NODE_RADIUS * Math.cos(-Math.PI / 2 + spread)
  const ey = p.y + NODE_RADIUS * Math.sin(-Math.PI / 2 + spread)
  const d = `M${r1(sx)} ${r1(sy)}C${r1(p.x - size * 0.8)} ${r1(p.y - size * 1.4)} ${r1(p.x + size * 0.8)} ${r1(
    p.y - size * 1.4,
  )} ${r1(ex)} ${r1(ey)}`
  return { d, label: { x: r1(p.x), y: r1(p.y - NODE_RADIUS - size * 0.95) } }
}

/** Bao lồi (thuật toán chuỗi đơn điệu), dùng để khoanh vùng một thành phần liên thông mạnh. */
export function convexHull(points: Point[]): Point[] {
  const ps = [...points].sort((a, b) => a.x - b.x || a.y - b.y)
  if (ps.length < 3) return ps
  const cross = (o: Point, a: Point, b: Point) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x)
  const half = (list: Point[]) => {
    const out: Point[] = []
    for (const p of list) {
      while (out.length >= 2 && cross(out[out.length - 2], out[out.length - 1], p) <= 0) out.pop()
      out.push(p)
    }
    out.pop()
    return out
  }
  return [...half(ps), ...half([...ps].reverse())]
}

/** Đường khép kín qua các điểm của bao lồi; vẽ với nét dày bo tròn để có lề quanh đỉnh. */
export const hullPath = (points: Point[]) =>
  points.map((p, k) => `${k === 0 ? 'M' : 'L'}${r1(p.x)} ${r1(p.y)}`).join('') + 'Z'
