import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { executeAlgorithm } from '../algorithms/registry.ts'
import { parseEdgeList } from '../core/formats/edgeList.ts'
import { moveNode } from '../core/operations.ts'
import { ApiError, createPage, resetApiState, runWithCache, serverStatus, updatePage } from './client.ts'
import { fromWire, runKey, toWire } from './wire.ts'

const graph = parseEdgeList('A B 4\nA C 1\nC B 2\nB D 5').graph
const params = { source: graph.nodes[0].id, target: undefined }

const json = (body: string, status = 200) =>
  new Response(body, { status, headers: { 'Content-Type': 'application/json' } })

beforeEach(() => resetApiState())
afterEach(() => vi.unstubAllGlobals())

describe('runWithCache', () => {
  it('không có server: chạy trong trình duyệt, lần sau lấy từ cache trình duyệt', async () => {
    const fetch = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'))
    vi.stubGlobal('fetch', fetch)

    const first = await runWithCache(graph, 'dijkstra', params)
    expect(first.source).toBe('local')
    expect(serverStatus.get()).toBe('offline')

    const second = await runWithCache(graph, 'dijkstra', params)
    expect(second.source).toBe('browser-cache')
    expect(second.execution).toBe(first.execution)
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('GitHub Pages trả trang HTML cho /api: coi như không có server', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('<html>404</html>', { status: 404 })))
    expect((await runWithCache(graph, 'dijkstra', params)).source).toBe('local')
    expect(serverStatus.get()).toBe('offline')
  })

  it('có server: gửi đồ thị lên và dùng kết quả server trả về', async () => {
    const execution = await executeAlgorithm(graph, 'dijkstra', params)
    const fetch = vi.fn().mockResolvedValue(json(`{"cached":true,"execution":${toWire(execution)}}`))
    vi.stubGlobal('fetch', fetch)

    const r = await runWithCache(graph, 'dijkstra', params)
    expect(r.source).toBe('server-cache')
    expect(r.execution).toEqual(execution)
    expect(serverStatus.get()).toBe('online')
    const sent = JSON.parse(fetch.mock.calls[0][1].body as string)
    expect(sent).toMatchObject({ algorithm: 'dijkstra', params: { source: params.source, target: null } })
  })

  it('server báo dữ liệu sai thì báo lỗi, không chạy lại trên máy', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json('{"error":"Có cạnh trọng số âm"}', 422)))
    await expect(runWithCache(graph, 'dijkstra', params)).rejects.toThrow(ApiError)
  })
})

describe('wire', () => {
  it('giữ được ∞ khi đi qua JSON', () => {
    const value = { a: Infinity, b: [-Infinity, 1], c: { $inf: 1, other: 2 } }
    expect(fromWire(toWire(value))).toEqual(value)
  })

  it('khóa cache bỏ qua tọa độ nhưng đổi theo trọng số và tham số', async () => {
    const key = await runKey(graph, 'dijkstra', params)
    expect(key).toMatch(/^[0-9a-f]{64}$/)
    expect(await runKey(moveNode(graph, graph.nodes[0].id, 999, 999), 'dijkstra', params)).toBe(key)
    expect(await runKey(graph, 'dijkstra', { ...params, target: graph.nodes[3].id })).not.toBe(key)
    const heavier = { ...graph, edges: graph.edges.map((e, i) => (i === 0 ? { ...e, weight: 40 } : e)) }
    expect(await runKey(heavier, 'dijkstra', params)).not.toBe(key)
  })
})

describe('API trang', () => {
  it('body gửi lên luôn là JSON hợp lệ, kể cả khi không có tên trang', async () => {
    const page = { id: 'p1', title: 'Trang 1', createdAt: 0, updatedAt: 0 }
    const fetch = vi.fn().mockImplementation(async () => json(JSON.stringify({ page })))
    vi.stubGlobal('fetch', fetch)
    await createPage(graph)
    await createPage(graph, 'Đề thi')
    await updatePage('p1', { title: 'Bài 1' })
    await updatePage('p1', { graph })
    const bodies = fetch.mock.calls.map((c) => JSON.parse(c[1].body as string))
    expect(bodies[0]).not.toHaveProperty('title')
    expect(bodies[1].title).toBe('Đề thi')
    expect(bodies[2]).toEqual({ title: 'Bài 1' })
    expect(bodies[3].graph.nodes).toHaveLength(4)
  })
})
