// Định dạng JSON của app. Giữ đủ id, tọa độ và capacity để lưu/khôi phục chính xác.
import { labelProblem } from '../operations.ts'
import type { Graph, GraphEdge, GraphNode } from '../types.ts'
import { issue, type ParseIssue, type ParseResult } from './shared.ts'

export const JSON_FORMAT = 'graph-input-lab'
export const JSON_VERSION = 1

export function serializeJson(g: Graph): string {
  return (
    JSON.stringify(
      {
        format: JSON_FORMAT,
        version: JSON_VERSION,
        directed: g.directed,
        weighted: g.weighted,
        nodes: g.nodes,
        edges: g.edges,
      },
      null,
      2,
    ) + '\n'
  )
}

function offsetToLineColumn(text: string, offset: number) {
  const before = text.slice(0, offset).split(/\r?\n/)
  return { line: before.length, column: before[before.length - 1].length + 1 }
}

/** Lấy vị trí lỗi từ thông báo của JSON.parse (khác nhau giữa các trình duyệt). */
function errorOffset(text: string, msg: string): number | null {
  const lc = /line (\d+) column (\d+)/.exec(msg)
  if (lc) {
    const lines = text.split('\n')
    return lines.slice(0, Number(lc[1]) - 1).reduce((sum, l) => sum + l.length + 1, 0) + Number(lc[2]) - 1
  }
  const pos = /position (\d+)/.exec(msg)
  if (pos) return Number(pos[1])
  if (/end of JSON input/i.test(msg)) return text.length
  // V8: Unexpected token 'x', ..."<10 ký tự trước>x<sau>"... is not valid JSON
  const tok = /Unexpected token '([^']*)', (\.\.\.)?"([\s\S]*?)"(?:\.\.\.)? is not valid JSON/.exec(msg)
  if (tok) {
    const start = text.indexOf(tok[3])
    if (start !== -1) return start + (tok[2] ? 10 : Math.max(0, tok[3].indexOf(tok[1])))
  }
  return null
}

function syntaxIssue(text: string, err: unknown): ParseIssue {
  const msg = err instanceof Error ? err.message : String(err)
  const offset = errorOffset(text, msg)
  const { line, column } = offset === null ? { line: 1, column: 1 } : offsetToLineColumn(text, offset)
  return issue(
    'error',
    line,
    column,
    'JSON sai cú pháp',
    'Kiểm tra dấu phẩy, ngoặc và dấu nháy kép quanh tên thuộc tính',
  )
}

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)
const optNum = (v: unknown) => v === undefined || (typeof v === 'number' && Number.isFinite(v))

export function parseJson(text: string): ParseResult {
  const empty: Graph = { directed: false, weighted: false, nodes: [], edges: [] }
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch (err) {
    return { graph: empty, issues: [syntaxIssue(text, err)] }
  }

  const issues: ParseIssue[] = []
  const fail = (message: string, hint?: string) => issues.push(issue('error', 1, 1, message, hint))

  if (!isObj(data)) {
    fail('Dữ liệu JSON phải là một object', '{ "directed": false, "nodes": [...], "edges": [...] }')
    return { graph: empty, issues }
  }
  if (typeof data.version === 'number' && data.version > JSON_VERSION) {
    issues.push(issue('warning', 1, 1, `File được tạo bởi phiên bản mới hơn (version ${data.version})`))
  }
  const rawNodes = Array.isArray(data.nodes) ? data.nodes : (fail('Thiếu mảng "nodes"'), [])
  const rawEdges =
    data.edges === undefined
      ? []
      : Array.isArray(data.edges)
        ? data.edges
        : (fail('"edges" phải là mảng'), [])

  const nodes: GraphNode[] = []
  const byId = new Map<string, string>()
  const byLabel = new Map<string, string>()
  rawNodes.forEach((raw: unknown, i: number) => {
    const where = `nodes[${i}]`
    const value = isObj(raw) ? raw : typeof raw === 'string' || typeof raw === 'number' ? { id: raw } : null
    if (!value || (typeof value.id !== 'string' && typeof value.id !== 'number')) {
      return fail(`${where} thiếu "id"`)
    }
    const id = String(value.id)
    const label = value.label === undefined ? id : String(value.label)
    const problem = labelProblem(label)
    if (problem) return fail(`${where}: ${problem}`)
    if (byId.has(id)) return fail(`${where}: id "${id}" bị trùng`)
    if (byLabel.has(label)) return fail(`${where}: tên "${label}" bị trùng`)
    if (!optNum(value.x) || !optNum(value.y)) return fail(`${where}: x, y phải là số`)
    const node: GraphNode = { id, label }
    if (value.x !== undefined) node.x = value.x as number
    if (value.y !== undefined) node.y = value.y as number
    nodes.push(node)
    byId.set(id, id)
    byLabel.set(label, id)
  })

  const edges: GraphEdge[] = []
  const edgeIds = new Set<string>()
  rawEdges.forEach((raw: unknown, i: number) => {
    const where = `edges[${i}]`
    if (!isObj(raw)) return fail(`${where} phải là object`)
    // from/to nhận id, hoặc tên đỉnh nếu không có id trùng.
    const resolve = (v: unknown) =>
      v === undefined ? undefined : (byId.get(String(v)) ?? byLabel.get(String(v)))
    const from = resolve(raw.from)
    const to = resolve(raw.to)
    if (!from || !to) return fail(`${where}: không tìm thấy đỉnh "${String(from ? raw.to : raw.from)}"`)
    if (!optNum(raw.weight) || !optNum(raw.capacity)) return fail(`${where}: weight, capacity phải là số`)
    let id = raw.id === undefined ? '' : String(raw.id)
    if (!id || edgeIds.has(id)) id = `e${i + 1}`
    while (edgeIds.has(id)) id += '_'
    edgeIds.add(id)
    const edge: GraphEdge = { id, from, to }
    if (raw.weight !== undefined) edge.weight = raw.weight as number
    if (raw.capacity !== undefined) edge.capacity = raw.capacity as number
    edges.push(edge)
  })

  const directed = data.directed === true
  const weighted =
    typeof data.weighted === 'boolean' ? data.weighted : edges.some((e) => e.weight !== undefined)
  return { graph: { directed, weighted, nodes, edges }, issues }
}
