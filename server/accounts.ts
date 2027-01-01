// Tài khoản và các trang (chặng 6): đăng ký, đăng nhập bằng cookie phiên, mỗi người một danh sách trang.
import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import type { IncomingMessage } from 'node:http'
import type { DatabaseSync } from 'node:sqlite'
import { promisify } from 'node:util'
import { parseJson, serializeJson } from '../src/core/formats/json.ts'
import { thumbnail } from '../src/core/thumbnail.ts'
import { HttpError, readBody, readGraph, type ApiResponse } from './http.ts'

export const SESSION_COOKIE = 'gil_session'
const SESSION_SECONDS = 30 * 24 * 3600
const MAX_FAILS = 10
const FAIL_WINDOW_MS = 15 * 60_000
const MAX_PAGES = 200
const USERNAME = /^[\p{L}\p{N}_.-]{3,32}$/u

const scryptAsync = promisify(scrypt) as (password: string, salt: Buffer, len: number) => Promise<Buffer>

async function hashPassword(password: string) {
  const salt = randomBytes(16)
  const hash = await scryptAsync(password, salt, 64)
  return `${salt.toString('hex')}:${hash.toString('hex')}`
}

async function verifyPassword(password: string, stored: string) {
  const [salt, hash] = stored.split(':')
  const got = await scryptAsync(password, Buffer.from(salt, 'hex'), 64)
  return timingSafeEqual(got, Buffer.from(hash, 'hex'))
}

// Không có tài khoản thì vẫn băm một lần, để thời gian trả lời không lộ tên nào đã tồn tại.
const DUMMY_HASH = await hashPassword('không-phải-mật-khẩu-thật')

/** Trong CSDL chỉ lưu mã băm của token: lộ file CSDL cũng không dùng được phiên của ai. */
const tokenHash = (token: string) => createHash('sha256').update(token).digest('hex')

function readCookie(req: IncomingMessage, name: string) {
  for (const part of (req.headers.cookie ?? '').split(';')) {
    const [k, ...v] = part.trim().split('=')
    if (k === name) return v.join('=')
  }
  return undefined
}

// shortcut: chưa đặt cờ Secure vì demo chạy http://localhost; bật khi chạy sau HTTPS.
const sessionCookie = (token: string, maxAge: number) =>
  `${SESSION_COOKIE}=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAge}`

function readCredentials(body: Record<string, unknown>) {
  const username = typeof body.username === 'string' ? body.username.trim() : ''
  const password = typeof body.password === 'string' ? body.password : ''
  return { username, password }
}

function readTitle(raw: unknown): string | undefined {
  if (raw === undefined) return undefined
  const title = typeof raw === 'string' ? raw.trim() : ''
  if (title.length < 1 || title.length > 80) throw new HttpError(400, 'Tên trang cần từ 1 đến 80 ký tự')
  return title
}

interface User {
  id: number
  username: string
}

interface PageRow {
  id: string
  title: string
  body: string
  created_at: number
  updated_at: number
}

const meta = (p: PageRow) => ({
  id: p.id,
  title: p.title,
  createdAt: p.created_at,
  updatedAt: p.updated_at,
  thumb: thumbnail(parseJson(p.body).graph),
})
const EMPTY_GRAPH = serializeJson({ directed: false, weighted: true, nodes: [], edges: [] })

export function createAccounts(db: DatabaseSync) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE COLLATE NOCASE,
      password_hash TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS pages (
      id TEXT PRIMARY KEY,
      owner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS pages_owner ON pages (owner_id, created_at);
  `)

  const findUser = db.prepare('SELECT id, username, password_hash FROM users WHERE username = ?')
  const insertUser = db.prepare('INSERT INTO users (username, password_hash, created_at) VALUES (?, ?, ?)')
  const insertSession = db.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)')
  const deleteSession = db.prepare('DELETE FROM sessions WHERE token_hash = ?')
  const deleteExpired = db.prepare('DELETE FROM sessions WHERE expires_at < ?')
  const sessionUser = db.prepare(`SELECT users.id, users.username FROM sessions
    JOIN users ON users.id = sessions.user_id WHERE token_hash = ? AND expires_at > ?`)
  const listPages = db.prepare('SELECT * FROM pages WHERE owner_id = ? ORDER BY created_at, rowid')
  const countPages = db.prepare('SELECT count(*) AS n FROM pages WHERE owner_id = ?')
  const getPage = db.prepare('SELECT * FROM pages WHERE id = ? AND owner_id = ?')
  const insertPage = db.prepare(
    'INSERT INTO pages (id, owner_id, title, body, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
  )
  const updatePage = db.prepare(
    'UPDATE pages SET title = ?, body = ?, updated_at = ? WHERE id = ? AND owner_id = ?',
  )
  const removePage = db.prepare('DELETE FROM pages WHERE id = ? AND owner_id = ?')

  // shortcut: đếm lần đăng nhập sai trong bộ nhớ, mất khi khởi động lại; đủ cho một server.
  const fails = new Map<string, { count: number; since: number }>()

  function currentUser(req: IncomingMessage): User | null {
    const token = readCookie(req, SESSION_COOKIE)
    if (!token) return null
    return (sessionUser.get(tokenHash(token), Date.now()) as User | undefined) ?? null
  }

  function requireUser(req: IncomingMessage): User {
    const user = currentUser(req)
    if (!user) throw new HttpError(401, 'Bạn cần đăng nhập, hoặc phiên đăng nhập đã hết hạn')
    return user
  }

  function startSession(user: User, status: number): ApiResponse {
    const token = randomBytes(32).toString('base64url')
    const now = Date.now()
    deleteExpired.run(now)
    insertSession.run(tokenHash(token), user.id, now + SESSION_SECONDS * 1000)
    return [status, JSON.stringify({ user }), { 'Set-Cookie': sessionCookie(token, SESSION_SECONDS) }]
  }

  function ownPage(req: IncomingMessage, id: string) {
    const user = requireUser(req)
    const page = getPage.get(id, user.id) as PageRow | undefined
    // Trang của người khác cũng báo "không tìm thấy", để không lộ trang nào tồn tại.
    if (!page) throw new HttpError(404, 'Không tìm thấy trang này')
    return { user, page }
  }

  return async function handle(req: IncomingMessage, path: string): Promise<ApiResponse | null> {
    const method = req.method

    if (method === 'GET' && path === '/api/auth/me') {
      return [200, JSON.stringify({ user: currentUser(req) })]
    }

    if (method === 'POST' && path === '/api/auth/register') {
      const { username, password } = readCredentials(await readBody(req))
      if (!USERNAME.test(username)) {
        throw new HttpError(400, 'Tên đăng nhập cần 3–32 ký tự: chữ, số, dấu chấm, gạch dưới, gạch ngang')
      }
      if (password.length < 8 || password.length > 200)
        throw new HttpError(400, 'Mật khẩu cần ít nhất 8 ký tự')
      if (findUser.get(username)) throw new HttpError(409, 'Tên đăng nhập này đã có người dùng')
      const { lastInsertRowid } = insertUser.run(username, await hashPassword(password), Date.now())
      return startSession({ id: Number(lastInsertRowid), username }, 201)
    }

    if (method === 'POST' && path === '/api/auth/login') {
      const { username, password } = readCredentials(await readBody(req))
      const key = `${req.socket.remoteAddress}|${username.toLowerCase()}`
      const now = Date.now()
      const fail = fails.get(key)
      if (fail && now - fail.since < FAIL_WINDOW_MS && fail.count >= MAX_FAILS) {
        throw new HttpError(429, 'Đăng nhập sai quá nhiều lần. Hãy thử lại sau 15 phút')
      }
      const row = findUser.get(username) as (User & { password_hash: string }) | undefined
      const ok = await verifyPassword(password, row?.password_hash ?? DUMMY_HASH)
      if (!row || !ok) {
        const fresh = !fail || now - fail.since >= FAIL_WINDOW_MS
        fails.set(key, fresh ? { count: 1, since: now } : { count: fail.count + 1, since: fail.since })
        throw new HttpError(401, 'Sai tên đăng nhập hoặc mật khẩu')
      }
      fails.delete(key)
      return startSession({ id: row.id, username: row.username }, 200)
    }

    if (method === 'POST' && path === '/api/auth/logout') {
      const token = readCookie(req, SESSION_COOKIE)
      if (token) deleteSession.run(tokenHash(token))
      return [200, '{"ok":true}', { 'Set-Cookie': sessionCookie('', 0) }]
    }

    if (path === '/api/pages') {
      const user = requireUser(req)
      if (method === 'GET') {
        const pages = (listPages.all(user.id) as unknown as PageRow[]).map(meta)
        return [200, JSON.stringify({ pages })]
      }
      if (method === 'POST') {
        const body = await readBody(req)
        const { n } = countPages.get(user.id) as { n: number }
        if (n >= MAX_PAGES) throw new HttpError(400, `Mỗi tài khoản có tối đa ${MAX_PAGES} trang`)
        const title = readTitle(body.title) ?? `Trang ${n + 1}`
        const graph = body.graph === undefined ? EMPTY_GRAPH : serializeJson(readGraph(body.graph))
        const id = randomBytes(9).toString('base64url')
        const now = Date.now()
        insertPage.run(id, user.id, title, graph, now, now)
        return [
          201,
          JSON.stringify({ page: meta({ id, title, body: graph, created_at: now, updated_at: now }) }),
        ]
      }
    }

    const match = /^\/api\/pages\/([\w-]{1,32})$/.exec(path)
    if (match) {
      const { user, page } = ownPage(req, match[1])
      if (method === 'GET') {
        return [200, JSON.stringify({ page: { ...meta(page), graph: JSON.parse(page.body) as unknown } })]
      }
      if (method === 'PUT') {
        const body = await readBody(req)
        const title = readTitle(body.title) ?? page.title
        const graph = body.graph === undefined ? page.body : serializeJson(readGraph(body.graph))
        const now = Date.now()
        updatePage.run(title, graph, now, page.id, user.id)
        return [200, JSON.stringify({ page: meta({ ...page, title, body: graph, updated_at: now }) })]
      }
      if (method === 'DELETE') {
        removePage.run(page.id, user.id)
        return [200, '{"ok":true}']
      }
    }

    return null
  }
}
