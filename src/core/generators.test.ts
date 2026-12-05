import { describe, expect, it } from 'vitest'
import { adjacency } from './analysis.ts'
import { createRng, generateGraph, GENERATORS, type GeneratorKind } from './generators.ts'
import type { Graph, NodeId } from './types.ts'

function reachable(g: Graph, from: NodeId): Set<NodeId> {
  const adj = adjacency(g)
  const seen = new Set([from])
  const stack = [from]
  while (stack.length)
    for (const { to } of adj.get(stack.pop()!)!) {
      if (seen.has(to)) continue
      seen.add(to)
      stack.push(to)
    }
  return seen
}

function isAcyclic(g: Graph): boolean {
  const indeg = new Map(g.nodes.map((n) => [n.id, 0]))
  for (const e of g.edges) indeg.set(e.to, indeg.get(e.to)! + 1)
  const queue = g.nodes.filter((n) => indeg.get(n.id) === 0).map((n) => n.id)
  let seen = 0
  const adj = adjacency(g)
  while (queue.length) {
    const v = queue.shift()!
    seen++
    for (const { to } of adj.get(v)!) {
      indeg.set(to, indeg.get(to)! - 1)
      if (indeg.get(to) === 0) queue.push(to)
    }
  }
  return seen === g.nodes.length
}

describe('createRng', () => {
  it('cùng seed cho cùng dãy số, nằm trong [0, 1)', () => {
    const a = createRng(42)
    const b = createRng(42)
    const xs = Array.from({ length: 100 }, () => a())
    expect(xs).toEqual(Array.from({ length: 100 }, () => b()))
    expect(xs.every((x) => x >= 0 && x < 1)).toBe(true)
  })
})

describe('generateGraph', () => {
  it.each<[GeneratorKind, number, number | undefined, number]>([
    ['path', 6, undefined, 5],
    ['cycle', 6, undefined, 6],
    ['grid', 3, 4, 3 * 3 + 2 * 4],
    ['tree', 20, undefined, 19],
    ['complete', 6, undefined, 15],
  ])('%s: số cạnh đúng', (kind, n, m, edges) => {
    const g = generateGraph({ kind, n, m, seed: 7 })
    expect(g.edges).toHaveLength(edges)
    expect(g.nodes.every((x) => x.x !== undefined && x.y !== undefined)).toBe(true)
  })

  it('complete có hướng có hai chiều', () => {
    expect(generateGraph({ kind: 'complete', n: 4, directed: true }).edges).toHaveLength(12)
  })

  it('cây liên thông', () => {
    const g = generateGraph({ kind: 'tree', n: 30, seed: 3 })
    expect(reachable(g, g.nodes[0].id).size).toBe(30)
  })

  it('DAG luôn có hướng, không có chu trình, liên thông yếu', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const g = generateGraph({ kind: 'dag', n: 12, density: 0.6, seed, directed: false })
      expect(g.directed).toBe(true)
      expect(isAcyclic(g)).toBe(true)
      expect(reachable({ ...g, directed: false }, g.nodes[0].id).size).toBe(12)
    }
  })

  it('mạng luồng: mọi đỉnh đi tới được từ s và đi tới được t', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const g = generateGraph({ kind: 'flow-network', n: 10, density: 0.2, seed })
      const s = g.nodes.find((x) => x.label === 's')!.id
      const t = g.nodes.find((x) => x.label === 't')!.id
      expect(reachable(g, s).size).toBe(10)
      const reversed = { ...g, edges: g.edges.map((e) => ({ ...e, from: e.to, to: e.from })) }
      expect(reachable(reversed, t).size).toBe(10)
      expect(g.weighted).toBe(true)
      expect(g.edges.every((e) => e.weight! >= 1 && e.weight! <= 9)).toBe(true)
    }
  })

  it('hai phía: chỉ có cạnh giữa hai bên', () => {
    const g = generateGraph({ kind: 'bipartite', n: 4, m: 5, density: 0.5, seed: 9 })
    const left = new Set(g.nodes.slice(0, 4).map((x) => x.id))
    expect(g.nodes).toHaveLength(9)
    expect(g.edges.every((e) => left.has(e.from) && !left.has(e.to))).toBe(true)
  })

  it('hai phía có hướng: mặc định trái → phải, tắt đi thì có cạnh cả hai chiều', () => {
    const base = { kind: 'bipartite', n: 3, m: 3, density: 1, directed: true } as const
    expect(generateGraph(base).edges).toHaveLength(9)
    const both = generateGraph({ ...base, leftToRight: false })
    const left = new Set(both.nodes.slice(0, 3).map((x) => x.id))
    expect(both.edges).toHaveLength(18)
    expect(both.edges.every((e) => left.has(e.from) !== left.has(e.to))).toBe(true)
    // Vô hướng thì cờ này không có tác dụng.
    expect(generateGraph({ ...base, directed: false, leftToRight: false }).edges).toHaveLength(9)
  })

  it('nhiều đỉnh thì các đỉnh vẫn cách nhau, không đè lên nhau', () => {
    const kinds = ['path', 'cycle', 'tree', 'bipartite', 'dag', 'flow-network', 'complete'] as const
    for (const kind of kinds) {
      const g = generateGraph({ kind, n: 200, m: 50, density: 0.1, seed: 3 })
      // Đỉnh có bán kính 20: hai tâm cách nhau dưới 40 là hai đỉnh đè lên nhau.
      let close = 0
      for (let i = 0; i < g.nodes.length; i++)
        for (let j = i + 1; j < g.nodes.length; j++) {
          const [a, b] = [g.nodes[i], g.nodes[j]]
          if (Math.hypot(a.x! - b.x!, a.y! - b.y!) < 40) close++
        }
      expect(close, kind).toBe(0)
    }
  })

  it('ngẫu nhiên: mật độ 0 và 1, để bộ bố trí tự đặt chỗ', () => {
    expect(generateGraph({ kind: 'random', n: 8, density: 0 }).edges).toHaveLength(0)
    expect(generateGraph({ kind: 'random', n: 8, density: 1 }).edges).toHaveLength(28)
    expect(generateGraph({ kind: 'random', n: 5, density: 1, directed: true }).edges).toHaveLength(20)
    expect(generateGraph({ kind: 'random', n: 5 }).nodes[0].x).toBeUndefined()
  })

  it('trọng số nằm trong khoảng, cùng seed thì giống hệt', () => {
    const p = {
      kind: 'random' as const,
      n: 12,
      density: 0.5,
      weighted: true,
      minWeight: 3,
      maxWeight: 5,
      seed: 11,
    }
    const g = generateGraph(p)
    expect(g.edges.every((e) => e.weight! >= 3 && e.weight! <= 5)).toBe(true)
    expect(generateGraph(p)).toEqual(g)
    expect(generateGraph({ ...p, seed: 12 })).not.toEqual(g)
  })

  it('giới hạn số đỉnh theo từng loại', () => {
    expect(generateGraph({ kind: 'complete', n: 1000 }).nodes).toHaveLength(GENERATORS.complete.maxN)
    expect(generateGraph({ kind: 'path', n: 0 }).nodes).toHaveLength(1)
    expect(generateGraph({ kind: 'flow-network', n: 2 }).edges).toHaveLength(1)
  })
})
