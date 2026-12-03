// Kiểm tra đồ thị và tham số trước khi chạy thuật toán, báo lỗi bằng lời dễ hiểu.
import { edgeCapacity } from './analysis.ts'
import { findNode } from './operations.ts'
import type { EdgeId, Graph, NodeId } from './types.ts'

export type AlgorithmId = 'dijkstra' | 'max-flow' | 'tarjan-scc' | 'tarjan-bridges'

export interface AlgorithmParams {
  /** Dijkstra: đỉnh nguồn. Luồng: đỉnh phát. Tarjan: đỉnh bắt đầu DFS (tùy chọn). */
  source?: NodeId
  /** Dijkstra: đỉnh đích (tùy chọn). Luồng: đỉnh thu. */
  target?: NodeId
}

export interface ValidationIssue {
  severity: 'error' | 'warning'
  message: string
  hint?: string
  nodeIds?: NodeId[]
  edgeIds?: EdgeId[]
}

export const canRun = (issues: ValidationIssue[]) => issues.every((i) => i.severity !== 'error')

export function validateForAlgorithm(
  g: Graph,
  algo: AlgorithmId,
  params: AlgorithmParams = {},
): ValidationIssue[] {
  const issues: ValidationIssue[] = []
  const label = new Map(g.nodes.map((n) => [n.id, n.label]))
  const arrow = g.directed ? '→' : '–'
  const edgeName = (e: { from: NodeId; to: NodeId }) => `${label.get(e.from)}${arrow}${label.get(e.to)}`
  const error = (message: string, extra: Partial<ValidationIssue> = {}) =>
    issues.push({ severity: 'error', message, ...extra })
  const warn = (message: string, extra: Partial<ValidationIssue> = {}) =>
    issues.push({ severity: 'warning', message, ...extra })

  if (g.nodes.length === 0) {
    error('Đồ thị chưa có đỉnh nào', { hint: 'Hãy nhập đồ thị trước khi chạy thuật toán' })
    return issues
  }

  const requireNode = (id: NodeId | undefined, role: string, optional = false) => {
    if (id === undefined) {
      if (!optional)
        error(`Chưa chọn ${role}`, { hint: `Chọn ${role} trong danh sách hoặc bấm vào đỉnh trên canvas` })
      return
    }
    if (!findNode(g, id))
      error(`${role[0].toUpperCase()}${role.slice(1)} không còn trong đồ thị`, { hint: 'Hãy chọn lại' })
  }

  switch (algo) {
    case 'dijkstra': {
      requireNode(params.source, 'đỉnh nguồn')
      requireNode(params.target, 'đỉnh đích', true)
      const negative = g.edges.filter((e) => (e.weight ?? 1) < 0)
      if (g.weighted && negative.length > 0) {
        error(`Có ${negative.length} cạnh trọng số âm: ${negative.map(edgeName).join(', ')}`, {
          hint: 'Dijkstra cần trọng số không âm. Hãy sửa trọng số hoặc dùng Bellman-Ford',
          edgeIds: negative.map((e) => e.id),
        })
      }
      if (!g.weighted) warn('Đồ thị không có trọng số: mọi cạnh được tính là 1')
      break
    }
    case 'max-flow': {
      requireNode(params.source, 'đỉnh phát')
      requireNode(params.target, 'đỉnh thu')
      if (params.source !== undefined && params.source === params.target) {
        error('Đỉnh phát và đỉnh thu phải khác nhau')
      }
      if (!g.directed) {
        error('Luồng cực đại cần đồ thị có hướng', {
          hint: 'Bật "Có hướng", hoặc thay mỗi cạnh vô hướng bằng hai cạnh ngược chiều',
        })
      }
      const negative = g.edges.filter((e) => edgeCapacity(e) < 0)
      if (negative.length > 0) {
        error(`Có ${negative.length} cạnh khả năng thông qua âm: ${negative.map(edgeName).join(', ')}`, {
          hint: 'Khả năng thông qua (capacity) phải lớn hơn hoặc bằng 0',
          edgeIds: negative.map((e) => e.id),
        })
      }
      if (!g.weighted && g.edges.every((e) => e.capacity === undefined)) {
        warn('Chưa có khả năng thông qua: mọi cạnh được tính là 1')
      }
      break
    }
    case 'tarjan-scc':
      requireNode(params.source, 'đỉnh bắt đầu', true)
      if (!g.directed) {
        error('Thành phần liên thông mạnh chỉ có nghĩa với đồ thị có hướng', {
          hint: 'Bật "Có hướng", hoặc chọn chế độ tìm cầu và khớp',
        })
      }
      break
    case 'tarjan-bridges':
      requireNode(params.source, 'đỉnh bắt đầu', true)
      if (g.directed) {
        error('Cầu và khớp chỉ áp dụng cho đồ thị vô hướng', {
          hint: 'Tắt "Có hướng", hoặc chọn chế độ thành phần liên thông mạnh',
        })
      }
      break
  }
  return issues
}
