// @vitest-environment node
import { mkdtempSync, writeFileSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { DijkstraResult } from '../src/algorithms/dijkstra.ts'
import type { Execution } from '../src/algorithms/registry.ts'
import { fromWire } from '../src/api/wire.ts'
import { parseEdgeList } from '../src/core/formats/edgeList.ts'
import { createApp, MAX_BODY, openDb } from './app.ts'

const graph = parseEdgeList('A B 4\nA C 1\nC B 2\nB D 5\nC D 8\nE F 1').graph
const id = (label: string) => graph.nodes.find((n) => n.label === label)!.id

let server: Server
let base: string
const dist = mkdtempSync(join(tmpdir(), 'gil-dist-'))

beforeAll(async () => {
  writeFileSync(join(dist, 'index.html'), '<!doctype html><title>app</title>')
  server = createServer(createApp(openDb(), { distDir: dist }))
  await new Promise<void>((r) => server.listen(0, r))
  base = `http://localhost:${(server.address() as AddressInfo).port}`
})
afterAll(() => new Promise<void>((r) => server.close(() => r())))

const post = (path: string, body: unknown) =>
  fetch(base + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  })

async function run(params: Record<string, string>) {
  const res = await post('/api/run', { graph, algorithm: 'dijkstra', params })
  const data = fromWire<{ cached: boolean; execution: Execution }>(await res.text())
  return { status: res.status, ...data, result: data.execution.result as DijkstraResult }
}

describe('POST /api/run', () => {
  it('chạy lần đầu, lần hai lấy từ cache và ra cùng kết quả', async () => {
    const first = await run({ source: id('A'), target: id('D') })
    expect(first.status).toBe(200)
    expect(first.cached).toBe(false)
    expect(first.result.path!.length).toBe(8)
    expect(first.execution.events.length).toBeGreaterThan(0)

    const second = await run({ source: id('A'), target: id('D') })
    expect(second.cached).toBe(true)
    expect(second.execution).toEqual(first.execution)
  })

  it('giữ được ∞ cho đỉnh không tới được', async () => {
    const { result } = await run({ source: id('A') })
    expect(result.dist[id('E')]).toBe(Infinity)
  })

  it('tham số khác thì không dùng nhầm cache', async () => {
    const { cached, result } = await run({ source: id('B'), target: id('D') })
    expect(cached).toBe(false)
    expect(result.path!.length).toBe(5)
  })

  it('từ chối dữ liệu sai', async () => {
    expect((await post('/api/run', 'không phải json')).status).toBe(400)
    expect((await post('/api/run', { graph: { nodes: 'x' }, algorithm: 'dijkstra' })).status).toBe(400)
    expect((await post('/api/run', { graph, algorithm: 'bogo-sort' })).status).toBe(400)
    expect((await post('/api/run', { graph, algorithm: 'dijkstra', params: { source: 5 } })).status).toBe(400)

    const negative = parseEdgeList('A B -1').graph
    const res = await post('/api/run', { graph: negative, algorithm: 'dijkstra' })
    expect(res.status).toBe(422)
    expect(((await res.json()) as { error: string }).error).toMatch(/âm/)
  })

  it('từ chối body quá 2 MB', async () => {
    const res = await post('/api/run', { pad: 'x'.repeat(MAX_BODY) })
    expect(res.status).toBe(413)
  })
})

describe('/api/graphs', () => {
  it('lưu rồi lấy lại đúng đồ thị theo mã', async () => {
    const res = await post('/api/graphs', { graph })
    expect(res.status).toBe(201)
    const { id: code } = (await res.json()) as { id: string }
    expect(code).toMatch(/^[\w-]{8}$/)

    const back = await fetch(`${base}/api/graphs/${code}`)
    const body = (await back.json()) as { graph: { nodes: { label: string }[] } }
    expect(body.graph.nodes.map((n) => n.label)).toEqual(graph.nodes.map((n) => n.label))
  })

  it('mã không tồn tại trả 404, đồ thị sai trả 400', async () => {
    expect((await fetch(`${base}/api/graphs/khongco`)).status).toBe(404)
    expect((await post('/api/graphs', { graph: { nodes: [{ id: 'a' }, { id: 'a' }] } })).status).toBe(400)
  })
})

describe('health và file tĩnh', () => {
  it('health đếm số đồ thị và số lần trúng cache', async () => {
    const data = (await (await fetch(`${base}/api/health`)).json()) as Record<string, number | boolean>
    expect(data).toMatchObject({ ok: true })
    expect(data.graphs).toBeGreaterThanOrEqual(1)
    expect(data.cacheHits).toBeGreaterThanOrEqual(1)
  })

  it('phục vụ index.html, không cho đọc file ngoài thư mục build', async () => {
    const page = await fetch(`${base}/`)
    expect(page.headers.get('content-type')).toMatch(/text\/html/)
    expect(await page.text()).toContain('<title>app</title>')
    expect((await fetch(`${base}/..%2fpackage.json`)).status).toBe(404)
    expect((await fetch(`${base}/api/khong-co`)).status).toBe(404)
  })
})
