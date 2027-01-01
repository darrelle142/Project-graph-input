// Ảnh thu nhỏ của một trang: hai chuỗi `d` cho SVG, khung THUMB_W × THUMB_H.
import type { Graph } from './types.ts'

export interface Thumb {
  edges: string
  nodes: string
}

export const THUMB_W = 56
export const THUMB_H = 40
const PAD = 6
/** shortcut: hình chỉ cỡ con tem nên vẽ tối đa chừng này đỉnh và cạnh; tăng lên nếu phóng to ảnh. */
const MAX_ITEMS = 300

export function thumbnail(g: Graph): Thumb {
  const nodes = g.nodes.slice(0, MAX_ITEMS).map((n) => ({ id: n.id, x: n.x ?? 0, y: n.y ?? 0 }))
  if (nodes.length === 0) return { edges: '', nodes: '' }
  const xs = nodes.map((n) => n.x)
  const ys = nodes.map((n) => n.y)
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  const k = Math.min(
    (THUMB_W - 2 * PAD) / Math.max(1, maxX - minX),
    (THUMB_H - 2 * PAD) / Math.max(1, maxY - minY),
  )
  const at = new Map(
    nodes.map((n) => [
      n.id,
      `${(THUMB_W / 2 + (n.x - (minX + maxX) / 2) * k).toFixed(1)} ${(THUMB_H / 2 + (n.y - (minY + maxY) / 2) * k).toFixed(1)}`,
    ]),
  )
  return {
    edges: g.edges
      .slice(0, MAX_ITEMS)
      .filter((e) => at.has(e.from) && at.has(e.to))
      .map((e) => `M${at.get(e.from)}L${at.get(e.to)}`)
      .join(''),
    // Nét dài bằng 0 với đầu tròn cho ra một chấm.
    nodes: [...at.values()].map((p) => `M${p}h0`).join(''),
  }
}
