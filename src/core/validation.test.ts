import { describe, expect, it } from 'vitest'
import { parseEdgeList } from './formats/edgeList.ts'
import { createGraph } from './operations.ts'
import type { Graph } from './types.ts'
import { canRun, validateForAlgorithm, type AlgorithmId } from './validation.ts'

const g = (text: string) => parseEdgeList(text).graph
const id = (graph: Graph, label: string) => graph.nodes.find((n) => n.label === label)!.id
const messages = (graph: Graph, algo: AlgorithmId, params = {}) =>
  validateForAlgorithm(graph, algo, params).map((i) => `${i.severity}: ${i.message}`)

describe('validateForAlgorithm', () => {
  it('đồ thị rỗng không chạy được thuật toán nào', () => {
    for (const algo of ['dijkstra', 'max-flow', 'tarjan-scc', 'tarjan-bridges'] as const) {
      expect(canRun(validateForAlgorithm(createGraph(), algo))).toBe(false)
    }
  })

  describe('dijkstra', () => {
    const graph = g('A B 4\nB C 1')
    it('hợp lệ khi có nguồn và trọng số không âm', () => {
      expect(validateForAlgorithm(graph, 'dijkstra', { source: id(graph, 'A') })).toEqual([])
    })

    it('thiếu nguồn, nguồn hoặc đích đã bị xóa', () => {
      expect(messages(graph, 'dijkstra')).toEqual(['error: Chưa chọn đỉnh nguồn'])
      expect(messages(graph, 'dijkstra', { source: 'zz', target: 'yy' })).toEqual([
        'error: Đỉnh nguồn không còn trong đồ thị',
        'error: Đỉnh đích không còn trong đồ thị',
      ])
    })

    it('trọng số âm là lỗi và chỉ rõ cạnh', () => {
      const neg = g('A B -2\nB C 1')
      const [issue] = validateForAlgorithm(neg, 'dijkstra', { source: id(neg, 'A') })
      expect(issue.message).toBe('Có 1 cạnh trọng số âm: A–B')
      expect(issue.hint).toMatch('Bellman-Ford')
      expect(issue.edgeIds).toEqual(['e1'])
    })

    it('không trọng số chỉ là cảnh báo', () => {
      const plain = g('A B')
      const issues = validateForAlgorithm(plain, 'dijkstra', { source: id(plain, 'A') })
      expect(canRun(issues)).toBe(true)
      expect(issues[0].severity).toBe('warning')
    })
  })

  describe('max-flow', () => {
    const net = g('s -> a 5\na -> t 3')
    const s = id(net, 's')
    const t = id(net, 't')

    it('hợp lệ với mạng có hướng', () => {
      expect(validateForAlgorithm(net, 'max-flow', { source: s, target: t })).toEqual([])
    })

    it('thiếu đỉnh, trùng đỉnh, vô hướng, capacity âm', () => {
      expect(messages(net, 'max-flow')).toEqual(['error: Chưa chọn đỉnh phát', 'error: Chưa chọn đỉnh thu'])
      expect(messages(net, 'max-flow', { source: s, target: s })).toEqual([
        'error: Đỉnh phát và đỉnh thu phải khác nhau',
      ])
      const undirected = g('s a 5\na t 3')
      expect(
        messages(undirected, 'max-flow', { source: id(undirected, 's'), target: id(undirected, 't') }),
      ).toEqual(['error: Luồng cực đại cần đồ thị có hướng'])
      const neg = g('s -> t -1')
      expect(messages(neg, 'max-flow', { source: id(neg, 's'), target: id(neg, 't') })[0]).toMatch('âm: s→t')
    })

    it('cảnh báo khi chưa có capacity', () => {
      const plain = g('s -> t')
      expect(messages(plain, 'max-flow', { source: id(plain, 's'), target: id(plain, 't') })).toEqual([
        'warning: Chưa có khả năng thông qua: mọi cạnh được tính là 1',
      ])
    })
  })

  describe('tarjan', () => {
    it('SCC cần có hướng, cầu/khớp cần vô hướng', () => {
      const directed = g('A -> B')
      const undirected = g('A B')
      expect(validateForAlgorithm(directed, 'tarjan-scc')).toEqual([])
      expect(validateForAlgorithm(undirected, 'tarjan-bridges')).toEqual([])
      expect(canRun(validateForAlgorithm(undirected, 'tarjan-scc'))).toBe(false)
      expect(canRun(validateForAlgorithm(directed, 'tarjan-bridges'))).toBe(false)
    })

    it('đỉnh bắt đầu là tùy chọn nhưng phải tồn tại', () => {
      expect(messages(g('A -> B'), 'tarjan-scc', { source: 'zz' })).toEqual([
        'error: Đỉnh bắt đầu không còn trong đồ thị',
      ])
    })
  })
})
