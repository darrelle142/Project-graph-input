// @vitest-environment node
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import type { DatabaseSync } from 'node:sqlite'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { parseEdgeList } from '../src/core/formats/edgeList.ts'
import { createApp, openDb } from './app.ts'

let server: Server
let base: string
let db: DatabaseSync

beforeAll(async () => {
  db = openDb()
  server = createServer(createApp(db))
  await new Promise<void>((r) => server.listen(0, r))
  base = `http://localhost:${(server.address() as AddressInfo).port}`
})
afterAll(() => new Promise<void>((r) => server.close(() => r())))

/** Một "trình duyệt" giữ cookie phiên giữa các lần gọi. */
function client() {
  let cookie = ''
  return async (method: string, path: string, body?: unknown) => {
    const res = await fetch(base + path, {
      method,
      headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    const set = res.headers.get('set-cookie')
    if (set) cookie = set.split(';')[0]
    return { status: res.status, set, data: (await res.json()) as Record<string, any> }
  }
}

const graph = parseEdgeList('A B 4\nB C 2').graph

describe('đăng ký, đăng nhập, đăng xuất', () => {
  it('đăng ký xong là đã đăng nhập; cookie HttpOnly; CSDL không lưu mật khẩu hay token gốc', async () => {
    const call = client()
    const r = await call('POST', '/api/auth/register', { username: 'an.nguyen', password: 'matkhau123' })
    expect(r.status).toBe(201)
    expect(r.set).toMatch(/HttpOnly/)
    expect(r.set).toMatch(/SameSite=Lax/)
    expect((await call('GET', '/api/auth/me')).data.user.username).toBe('an.nguyen')

    const row = db.prepare('SELECT password_hash FROM users WHERE username = ?').get('an.nguyen') as {
      password_hash: string
    }
    expect(row.password_hash).not.toContain('matkhau123')
    const token = r.set!.split(';')[0].split('=')[1]
    expect(db.prepare('SELECT 1 FROM sessions WHERE token_hash = ?').get(token)).toBeUndefined()
  })

  it('kiểm tra tên, mật khẩu, tên trùng (không phân biệt hoa thường)', async () => {
    const call = client()
    expect((await call('POST', '/api/auth/register', { username: 'a', password: 'matkhau123' })).status).toBe(
      400,
    )
    expect((await call('POST', '/api/auth/register', { username: 'binh', password: 'ngan' })).status).toBe(
      400,
    )
    const dup = await call('POST', '/api/auth/register', { username: 'AN.NGUYEN', password: 'matkhau123' })
    expect(dup.status).toBe(409)
  })

  it('đăng nhập đúng, sai; đăng xuất thì phiên cũ hết hiệu lực', async () => {
    const call = client()
    expect((await call('POST', '/api/auth/login', { username: 'an.nguyen', password: 'sai' })).status).toBe(
      401,
    )
    expect((await call('POST', '/api/auth/login', { username: 'khongco', password: 'x' })).status).toBe(401)
    expect(
      (await call('POST', '/api/auth/login', { username: 'an.nguyen', password: 'matkhau123' })).status,
    ).toBe(200)
    expect((await call('GET', '/api/pages')).status).toBe(200)
    await call('POST', '/api/auth/logout')
    expect((await call('GET', '/api/auth/me')).data.user).toBeNull()
    expect((await call('GET', '/api/pages')).status).toBe(401)
  })

  it('khóa đăng nhập sau 10 lần sai', async () => {
    const call = client()
    await call('POST', '/api/auth/register', { username: 'chi', password: 'matkhau123' })
    for (let i = 0; i < 10; i++)
      await call('POST', '/api/auth/login', { username: 'chi', password: 'sai' + i })
    const r = await call('POST', '/api/auth/login', { username: 'chi', password: 'matkhau123' })
    expect(r.status).toBe(429)
  })
})

describe('các trang', () => {
  it('tạo, mở, lưu, đổi tên, xóa trang của mình', async () => {
    const call = client()
    await call('POST', '/api/auth/register', { username: 'dung', password: 'matkhau123' })

    const created = await call('POST', '/api/pages', { graph })
    expect(created.status).toBe(201)
    expect(created.data.page.title).toBe('Trang 1')
    const id = created.data.page.id as string
    await call('POST', '/api/pages', { title: 'Đề thi' })

    const list = await call('GET', '/api/pages')
    expect(list.data.pages.map((p: { title: string }) => p.title)).toEqual(['Trang 1', 'Đề thi'])

    expect(list.data.pages.map((p: { thumb: { edges: string } }) => p.thumb.edges !== '')).toEqual([
      true,
      false,
    ])

    const moved = { ...graph, nodes: graph.nodes.map((n) => ({ ...n, x: 10, y: 20 })) }
    expect((await call('PUT', `/api/pages/${id}`, { graph: moved, title: 'Bài Dijkstra' })).status).toBe(200)
    const opened = await call('GET', `/api/pages/${id}`)
    expect(opened.data.page.title).toBe('Bài Dijkstra')
    expect(opened.data.page.graph.nodes[0]).toMatchObject({ label: 'A', x: 10, y: 20 })

    expect((await call('PUT', `/api/pages/${id}`, { title: '   ' })).status).toBe(400)
    expect((await call('PUT', `/api/pages/${id}`, { graph: { nodes: 1 } })).status).toBe(400)

    expect((await call('DELETE', `/api/pages/${id}`)).status).toBe(200)
    expect((await call('GET', `/api/pages/${id}`)).status).toBe(404)
  })

  it('không xem, sửa, xóa được trang của người khác', async () => {
    const owner = client()
    await owner('POST', '/api/auth/register', { username: 'em.ha', password: 'matkhau123' })
    const id = (await owner('POST', '/api/pages', { graph })).data.page.id as string

    const other = client()
    await other('POST', '/api/auth/register', { username: 'giang', password: 'matkhau123' })
    expect((await other('GET', `/api/pages/${id}`)).status).toBe(404)
    expect((await other('PUT', `/api/pages/${id}`, { title: 'của tôi' })).status).toBe(404)
    expect((await other('DELETE', `/api/pages/${id}`)).status).toBe(404)
    expect((await other('GET', '/api/pages')).data.pages).toEqual([])
    expect((await owner('GET', `/api/pages/${id}`)).data.page.title).toBe('Trang 1')

    const guest = client()
    expect((await guest('GET', `/api/pages/${id}`)).status).toBe(401)
  })
})
