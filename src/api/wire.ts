// Dùng chung cho frontend và backend: khóa cache của một lần chạy, và JSON giữ được ∞.
import type { AlgorithmKey, ParamValues } from '../algorithms/registry.ts'
import type { Graph } from '../core/types.ts'

/** Tăng lên khi trace của thuật toán đổi, để không dùng lại kết quả cũ trong bảng `results`. */
const TRACE_VERSION = 4

/**
 * Chuỗi mô tả đúng một lần chạy. Bỏ tọa độ nên kéo đỉnh không làm mất cache;
 * giữ id vì trace nhắc tới id đỉnh và cạnh.
 */
export function runKeySource(g: Graph, key: AlgorithmKey, params: ParamValues): string {
  return JSON.stringify([
    TRACE_VERSION,
    key,
    g.directed,
    g.weighted,
    g.nodes.map((n) => [n.id, n.label]),
    g.edges.map((e) => [e.id, e.from, e.to, e.weight ?? null, e.capacity ?? null]),
    Object.keys(params)
      .sort()
      .map((k) => [k, params[k] ?? null]),
  ])
}

export async function sha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

export const runKey = (g: Graph, key: AlgorithmKey, params: ParamValues) =>
  sha256(runKeySource(g, key, params))

// JSON biến Infinity thành null, mà Dijkstra dùng ∞ cho đỉnh chưa tới được.
const INF = '$inf'
export const toWire = (value: unknown) =>
  JSON.stringify(value, (_k, v: unknown) =>
    v === Infinity ? { [INF]: 1 } : v === -Infinity ? { [INF]: -1 } : v,
  )
export const fromWire = <T>(text: string): T =>
  JSON.parse(text, (_k, v: unknown) => {
    if (typeof v === 'object' && v !== null && INF in v && Object.keys(v).length === 1) {
      return (v as Record<string, number>)[INF] * Infinity
    }
    return v
  }) as T
