// Sinh đồ thị mẫu có seed, để cùng một seed luôn ra cùng một đồ thị (test và link chia sẻ ra đúng đồ thị).
import { labelForIndex } from './operations.ts'
import type { Graph, GraphEdge, GraphNode } from './types.ts'

export type GeneratorKind =
  'path' | 'cycle' | 'grid' | 'tree' | 'complete' | 'bipartite' | 'dag' | 'random' | 'flow-network'

export interface GeneratorParams {
  kind: GeneratorKind
  /** Số đỉnh (lưới: số hàng; hai phía: số đỉnh bên trái). */
  n: number
  /** Lưới: số cột. Hai phía: số đỉnh bên phải. */
  m?: number
  /** Xác suất có cạnh, 0..1 (ngẫu nhiên, DAG, hai phía, mạng luồng). */
  density?: number
  directed?: boolean
  weighted?: boolean
  minWeight?: number
  maxWeight?: number
  seed?: number
  /**
   * Hai phía có hướng: true (mặc định) thì mọi cạnh đi từ trái sang phải, dạng hay dùng cho
   * ghép cặp và luồng. false thì mỗi cặp có thể có cạnh theo cả hai chiều.
   */
  leftToRight?: boolean
}

export interface GeneratorInfo {
  name: string
  usesM?: string
  usesDensity?: boolean
  /** Luôn có hướng (DAG, mạng luồng). */
  forcedDirected?: boolean
  maxN: number
}

export const GENERATORS: Record<GeneratorKind, GeneratorInfo> = {
  path: { name: 'Đường đi', maxN: 200 },
  cycle: { name: 'Chu trình', maxN: 200 },
  grid: { name: 'Lưới', usesM: 'Số cột', maxN: 15 },
  tree: { name: 'Cây ngẫu nhiên', maxN: 200 },
  complete: { name: 'Đồ thị đầy đủ', maxN: 30 },
  bipartite: { name: 'Hai phía', usesM: 'Số đỉnh bên phải', usesDensity: true, maxN: 50 },
  dag: { name: 'DAG ngẫu nhiên', usesDensity: true, forcedDirected: true, maxN: 100 },
  random: { name: 'Ngẫu nhiên', usesDensity: true, maxN: 200 },
  'flow-network': { name: 'Mạng luồng', usesDensity: true, forcedDirected: true, maxN: 60 },
}

/** Bộ sinh số giả ngẫu nhiên mulberry32: nhanh, có seed, đủ tốt cho dữ liệu mẫu. */
export function createRng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const clampInt = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, Math.round(v)))
const round = (v: number) => Math.round(v * 10) / 10
/** Khoảng cách tối thiểu giữa hai tâm đỉnh (đường kính đỉnh là 40). */
const GAP = 56

export function generateGraph(p: GeneratorParams): Graph {
  const info = GENERATORS[p.kind]
  const rng = createRng(p.seed ?? 1)
  const n = clampInt(p.n, 1, info.maxN)
  const m = clampInt(p.m ?? n, 1, info.maxN)
  const density = Math.max(0, Math.min(1, p.density ?? 0.3))
  const directed = info.forcedDirected ? true : (p.directed ?? false)
  const weighted = p.kind === 'flow-network' ? true : (p.weighted ?? false)
  const lo = Math.min(p.minWeight ?? 1, p.maxWeight ?? 9)
  const hi = Math.max(p.minWeight ?? 1, p.maxWeight ?? 9)

  const nodes: GraphNode[] = []
  const edges: GraphEdge[] = []
  const addNode = (label: string, x?: number, y?: number) => {
    const node: GraphNode = { id: `n${nodes.length + 1}`, label }
    if (x !== undefined && y !== undefined) {
      node.x = round(x)
      node.y = round(y)
    }
    nodes.push(node)
    return node.id
  }
  const addEdge = (from: string, to: string) => {
    const edge: GraphEdge = { id: `e${edges.length + 1}`, from, to }
    if (weighted) edge.weight = lo + Math.floor(rng() * (hi - lo + 1))
    edges.push(edge)
  }
  // Vòng tròn đủ lớn để hai đỉnh kề nhau cách nhau ít nhất GAP.
  const circle = (count: number, cx = 400, cy = 250) => {
    const r = Math.max(Math.min(200, 40 + count * 12), (count * GAP) / (2 * Math.PI))
    return Array.from({ length: count }, (_, i) => {
      const a = (2 * Math.PI * i) / count - Math.PI / 2
      return addNode(labelForIndex(i), cx + r * Math.cos(a), cy + r * Math.sin(a))
    })
  }

  switch (p.kind) {
    case 'path': {
      // Đường dài thì gấp khúc thành nhiều hàng (kiểu rắn bò) thay vì một hàng dài vô tận.
      const cols = n <= 8 ? n : Math.ceil(Math.sqrt(2 * n))
      const step = 100
      const ids = Array.from({ length: n }, (_, i) => {
        const row = Math.floor(i / cols)
        const k = i % cols
        const col = row % 2 === 0 ? k : cols - 1 - k
        return addNode(labelForIndex(i), 50 + col * step, 250 + row * 90 + (n <= 8 ? (i % 2) * 40 : 0))
      })
      for (let i = 0; i + 1 < n; i++) addEdge(ids[i], ids[i + 1])
      break
    }
    case 'cycle': {
      const ids = circle(n)
      for (let i = 0; i < n && n > 1; i++) addEdge(ids[i], ids[(i + 1) % n])
      break
    }
    case 'grid': {
      const ids: string[][] = []
      for (let r = 0; r < n; r++) {
        ids.push([])
        for (let c = 0; c < m; c++) ids[r].push(addNode(labelForIndex(r * m + c), 80 + c * 90, 60 + r * 90))
      }
      for (let r = 0; r < n; r++)
        for (let c = 0; c < m; c++) {
          if (c + 1 < m) addEdge(ids[r][c], ids[r][c + 1])
          if (r + 1 < n) addEdge(ids[r][c], ids[r + 1][c])
        }
      break
    }
    case 'tree': {
      const parent = [-1]
      const depth = [0]
      for (let i = 1; i < n; i++) {
        parent.push(Math.floor(rng() * i))
        depth.push(depth[parent[i]] + 1)
      }
      const perLevel = new Map<number, number>()
      const levelSize = new Map<number, number>()
      for (const d of depth) levelSize.set(d, (levelSize.get(d) ?? 0) + 1)
      const ids = depth.map((d, i) => {
        const k = perLevel.get(d) ?? 0
        perLevel.set(d, k + 1)
        const width = levelSize.get(d)!
        return addNode(
          labelForIndex(i),
          400 + (k - (width - 1) / 2) * Math.max(GAP, Math.min(90, 760 / width)),
          50 + d * 90,
        )
      })
      for (let i = 1; i < n; i++) addEdge(ids[parent[i]], ids[i])
      break
    }
    case 'complete': {
      const ids = circle(n)
      for (let i = 0; i < n; i++)
        for (let j = i + 1; j < n; j++) {
          addEdge(ids[i], ids[j])
          if (directed) addEdge(ids[j], ids[i])
        }
      break
    }
    case 'bipartite': {
      const gap = (count: number) => Math.max(GAP, Math.min(70, 440 / Math.max(1, count)))
      const left = Array.from({ length: n }, (_, i) => addNode(labelForIndex(i), 200, 40 + i * gap(n)))
      const right = Array.from({ length: m }, (_, j) => addNode(labelForIndex(n + j), 600, 40 + j * gap(m)))
      for (const a of left)
        for (const b of right) {
          if (rng() < density) addEdge(a, b)
          // Hai phía có hướng tổng quát: mỗi cặp có thể có cả cạnh phải → trái.
          if (directed && !(p.leftToRight ?? true) && rng() < density) addEdge(b, a)
        }
      break
    }
    case 'dag': {
      const ids = Array.from({ length: n }, (_, i) => addNode(labelForIndex(i)))
      const level = Array<number>(n).fill(0)
      for (let j = 1; j < n; j++) {
        // Mỗi đỉnh có ít nhất một cạnh vào từ đỉnh trước nó, nên DAG liên thông yếu.
        const forced = Math.floor(rng() * j)
        for (let i = 0; i < j; i++) {
          if (i === forced || rng() < density / 2) {
            addEdge(ids[i], ids[j])
            level[j] = Math.max(level[j], level[i] + 1)
          }
        }
      }
      placeLayers(nodes, level)
      break
    }
    case 'random': {
      circle(n)
      for (let i = 0; i < n; i++)
        for (let j = directed ? 0 : i + 1; j < n; j++) {
          if (i !== j && rng() < density) addEdge(nodes[i].id, nodes[j].id)
        }
      // Để bộ bố trí tự sắp xếp: đồ thị ngẫu nhiên đặt trên vòng tròn rất rối.
      for (const node of nodes) {
        delete node.x
        delete node.y
      }
      break
    }
    case 'flow-network': {
      const middle = Math.max(0, n - 2)
      const layers = Math.max(1, Math.round(Math.sqrt(middle)))
      const s = addNode('s')
      const groups: string[][] = Array.from({ length: layers }, () => [])
      for (let i = 0; i < middle; i++)
        groups[Math.floor((i * layers) / middle)].push(addNode(labelForIndex(i)))
      const t = addNode('t')
      const all = [[s], ...groups.filter((g) => g.length > 0), [t]]
      for (let k = 0; k + 1 < all.length; k++) {
        const from = all[k]
        const to = all[k + 1]
        const hasIn = new Set<string>()
        for (const a of from) {
          // Mỗi đỉnh có ít nhất một cạnh ra và một cạnh vào: luồng đi được từ s tới t.
          const forced = to[Math.floor(rng() * to.length)]
          for (const b of to) {
            if (b === forced || rng() < density) {
              addEdge(a, b)
              hasIn.add(b)
            }
          }
        }
        for (const b of to) if (!hasIn.has(b)) addEdge(from[Math.floor(rng() * from.length)], b)
      }
      const level = new Map<string, number>()
      all.forEach((group, k) => group.forEach((id) => level.set(id, k)))
      placeLayers(
        nodes,
        nodes.map((x) => level.get(x.id)!),
      )
      break
    }
  }
  return { directed, weighted, nodes, edges }
}

/** Đặt đỉnh theo cột từ trái sang phải theo tầng. */
function placeLayers(nodes: GraphNode[], level: number[]) {
  const maxLevel = Math.max(0, ...level)
  const count = new Map<number, number>()
  const seen = new Map<number, number>()
  for (const l of level) count.set(l, (count.get(l) ?? 0) + 1)
  nodes.forEach((node, i) => {
    const l = level[i]
    const k = seen.get(l) ?? 0
    seen.set(l, k + 1)
    const c = count.get(l)!
    node.x = round(60 + (maxLevel === 0 ? 340 : l * Math.max(1.5 * GAP, 680 / maxLevel)))
    node.y = round(250 + (k - (c - 1) / 2) * Math.max(GAP, Math.min(90, 440 / c)))
  })
}
