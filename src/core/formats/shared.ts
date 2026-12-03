import { labelProblem } from '../operations.ts'
import type { Graph, GraphEdge, GraphNode, NodeId } from '../types.ts'

export interface ParseIssue {
  severity: 'error' | 'warning'
  /** Bắt đầu từ 1. */
  line: number
  /** Bắt đầu từ 1. */
  column: number
  message: string
  /** Gợi ý cách sửa, viết cho người dùng. */
  hint?: string
}

/**
 * Parser luôn trả về đồ thị dựng từ những dòng đọc được, kèm danh sách lỗi.
 * Nhờ vậy ô nhập văn bản vẫn vẽ được phần đúng trong khi người dùng đang gõ.
 */
export interface ParseResult {
  graph: Graph
  issues: ParseIssue[]
}

export interface ParseOptions {
  /** Ép có hướng / vô hướng. Dòng `# directed` trong văn bản được ưu tiên hơn. */
  directed?: boolean
}

export const hasErrors = (r: ParseResult) => r.issues.some((i) => i.severity === 'error')

export interface Token {
  value: string
  column: number
}

export interface SourceLine {
  line: number
  /** Nội dung đã bỏ chú thích. */
  text: string
}

const DIRECTIVE = /^\s*(?:#|\/\/)\s*(directed|undirected|có hướng|vô hướng)\s*$/iu

/**
 * Tách dòng, bỏ chú thích (`#` hoặc `//`) và đọc chỉ thị `# directed` / `# undirected`.
 * Bỏ qua dòng trống.
 */
export function readLines(text: string): { lines: SourceLine[]; directed?: boolean } {
  const lines: SourceLine[] = []
  let directed: boolean | undefined
  text.split(/\r?\n/).forEach((raw, i) => {
    const directive = DIRECTIVE.exec(raw)
    if (directive) {
      const word = directive[1].toLowerCase()
      directed = word === 'directed' || word === 'có hướng'
      return
    }
    const cut = raw.search(/#|\/\//)
    const content = cut === -1 ? raw : raw.slice(0, cut)
    if (content.trim() !== '') lines.push({ line: i + 1, text: content })
  })
  return { lines, directed }
}

/** Tách token theo khoảng trắng, dấu phẩy, dấu chấm phẩy; giữ vị trí cột. */
export function tokenize(text: string, pattern = /[^\s,;]+/gu): Token[] {
  return [...text.matchAll(pattern)].map((m) => ({ value: m[0], column: (m.index ?? 0) + 1 }))
}

export function directiveLine(directed: boolean) {
  return directed ? '# directed' : '# undirected'
}

/** Ký hiệu "không có cạnh" trong ma trận kề. */
export const NO_EDGE = new Set(['0', '-', '.', '∞', 'inf', 'INF'])

export const isNumber = (s: string) => s.trim() !== '' && Number.isFinite(Number(s))

export function formatNumber(n: number): string {
  return Number.isInteger(n) ? String(n) : String(Number(n.toPrecision(12)))
}

export function issue(
  severity: ParseIssue['severity'],
  line: number,
  column: number,
  message: string,
  hint?: string,
): ParseIssue {
  return hint === undefined ? { severity, line, column, message } : { severity, line, column, message, hint }
}

/** Dựng đồ thị theo tên đỉnh, dùng cho các định dạng văn bản. */
export class GraphBuilder {
  private nodes: GraphNode[] = []
  private edges: GraphEdge[] = []
  private byLabel = new Map<string, NodeId>()
  private anyWeight = false
  readonly issues: ParseIssue[] = []

  /** Trả về id của đỉnh, hoặc null và ghi lỗi nếu tên không hợp lệ. */
  node(label: string, line = 0, column = 0): NodeId | null {
    const existing = this.byLabel.get(label)
    if (existing) return existing
    const problem = labelProblem(label)
    if (problem) {
      this.issues.push(issue('error', line, column, problem, 'Tên đỉnh chỉ gồm chữ, số, "_" hoặc "-"'))
      return null
    }
    const id = `n${this.nodes.length + 1}`
    this.nodes.push({ id, label })
    this.byLabel.set(label, id)
    return id
  }

  edge(from: NodeId, to: NodeId, weight?: number, capacity?: number) {
    const edge: GraphEdge = { id: `e${this.edges.length + 1}`, from, to }
    if (weight !== undefined) {
      edge.weight = weight
      this.anyWeight = true
    }
    if (capacity !== undefined) edge.capacity = capacity
    this.edges.push(edge)
  }

  finish(directed: boolean, weighted = this.anyWeight): Graph {
    return { directed, weighted, nodes: this.nodes, edges: this.edges }
  }
}
