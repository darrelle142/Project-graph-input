// Backend: API JSON trên SQLite, và phục vụ luôn bản build của frontend.
// Dùng lại thuật toán và parser của frontend nên hai bên luôn cho cùng kết quả.
import { randomBytes } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { extname, join, resolve, sep } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { ALGORITHMS, executeAlgorithm, resolveParams, type ParamValues } from '../src/algorithms/registry.ts'
import { TraceLimitError } from '../src/algorithms/trace.ts'
import { runKeySource, sha256, toWire } from '../src/api/wire.ts'
import { parseJson, serializeJson } from '../src/core/formats/json.ts'
import type { Graph } from '../src/core/types.ts'

export const MAX_BODY = 2 * 1024 * 1024
/** Kết quả lớn hơn mức này vẫn trả về nhưng không lưu cache, để file CSDL không phình to. */
const MAX_CACHED = 5 * 1024 * 1024

export function openDb(path = ':memory:') {
  const db = new DatabaseSync(path)
  db.exec(`
    CREATE TABLE IF NOT EXISTS graphs (
      id TEXT PRIMARY KEY,
      body TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS results (
      key TEXT PRIMARY KEY,
      algorithm TEXT NOT NULL,
      body TEXT NOT NULL,
      hits INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL
    );
  `)
  return db
}

class HttpError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)

async function readBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of req as AsyncIterable<Buffer>) {
    size += chunk.length
    if (size > MAX_BODY) throw new HttpError(413, 'Dữ liệu gửi lên quá lớn (tối đa 2 MB)')
    chunks.push(chunk)
  }
  let data: unknown
  try {
    data = JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    throw new HttpError(400, 'Dữ liệu gửi lên không phải JSON hợp lệ')
  }
  if (!isObj(data)) throw new HttpError(400, 'Dữ liệu gửi lên phải là một object')
  return data
}

/** Mọi đồ thị từ ngoài vào đều đi qua parser JSON của app, giống khi import file. */
function readGraph(raw: unknown): Graph {
  const parsed = parseJson(JSON.stringify(raw ?? null))
  const error = parsed.issues.find((i) => i.severity === 'error')
  if (error) throw new HttpError(400, `Đồ thị không hợp lệ: ${error.message}`)
  return parsed.graph
}

function readParams(raw: unknown): ParamValues {
  if (raw === undefined) return {}
  if (!isObj(raw)) throw new HttpError(400, '"params" phải là object')
  const out: ParamValues = {}
  for (const [k, v] of Object.entries(raw)) {
    if (v !== null && typeof v !== 'string') throw new HttpError(400, `Tham số "${k}" phải là chuỗi`)
    out[k] = v ?? undefined
  }
  return out
}

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
}

function send(res: ServerResponse, status: number, body: string, type = 'application/json; charset=utf-8') {
  res.writeHead(status, { 'Content-Type': type })
  res.end(body)
}

// shortcut: không giới hạn số lần gọi và không có CORS; cần thêm khi đưa server lên mạng công khai.
export function createApp(db: DatabaseSync, opts: { distDir?: string } = {}) {
  const insertGraph = db.prepare('INSERT INTO graphs (id, body, created_at) VALUES (?, ?, ?)')
  const getGraph = db.prepare('SELECT body FROM graphs WHERE id = ?')
  const getResult = db.prepare('SELECT body FROM results WHERE key = ?')
  const hitResult = db.prepare('UPDATE results SET hits = hits + 1 WHERE key = ?')
  const putResult = db.prepare(
    'INSERT OR REPLACE INTO results (key, algorithm, body, created_at) VALUES (?, ?, ?, ?)',
  )
  const counts = db.prepare(`SELECT
    (SELECT count(*) FROM graphs) AS graphs,
    (SELECT count(*) FROM results) AS cachedResults,
    (SELECT coalesce(sum(hits), 0) FROM results) AS cacheHits`)

  async function api(req: IncomingMessage, path: string): Promise<[number, string]> {
    if (req.method === 'GET' && path === '/api/health') {
      return [200, JSON.stringify({ ok: true, ...counts.get() })]
    }

    if (req.method === 'POST' && path === '/api/run') {
      const body = await readBody(req)
      const graph = readGraph(body.graph)
      const info = ALGORITHMS.find((a) => a.key === body.algorithm)
      if (!info) throw new HttpError(400, `Không có thuật toán "${String(body.algorithm)}"`)
      const params = resolveParams(info, graph, readParams(body.params))
      const problem = info.validate(graph, params).find((i) => i.severity === 'error')
      if (problem) throw new HttpError(422, problem.message)

      const key = await sha256(runKeySource(graph, info.key, params))
      const hit = getResult.get(key) as { body: string } | undefined
      if (hit) {
        hitResult.run(key)
        return [200, `{"cached":true,"execution":${hit.body}}`]
      }
      let text: string
      try {
        text = toWire(await executeAlgorithm(graph, info.key, params))
      } catch (err) {
        if (err instanceof TraceLimitError) throw new HttpError(422, err.message)
        throw err
      }
      // shortcut: cache không bao giờ hết hạn và không giới hạn số dòng; thêm dọn dẹp nếu file CSDL quá lớn.
      if (text.length <= MAX_CACHED) putResult.run(key, info.key, text, Date.now())
      return [200, `{"cached":false,"execution":${text}}`]
    }

    if (req.method === 'POST' && path === '/api/graphs') {
      const graph = readGraph((await readBody(req)).graph)
      const id = randomBytes(6).toString('base64url')
      insertGraph.run(id, serializeJson(graph), Date.now())
      return [201, JSON.stringify({ id })]
    }

    const match = /^\/api\/graphs\/([\w-]{1,32})$/.exec(path)
    if (req.method === 'GET' && match) {
      const row = getGraph.get(match[1]) as { body: string } | undefined
      if (!row) throw new HttpError(404, 'Không tìm thấy đồ thị, có thể link đã sai')
      return [200, `{"graph":${row.body}}`]
    }

    throw new HttpError(404, 'Không có API này')
  }

  async function serveStatic(path: string, res: ServerResponse): Promise<boolean> {
    if (!opts.distDir) return false
    const root = resolve(opts.distDir)
    let file = resolve(root, '.' + decodeURIComponent(path))
    if (file !== root && !file.startsWith(root + sep)) return false
    if (path.endsWith('/')) file = join(file, 'index.html')
    try {
      const data = await readFile(file)
      res.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream' })
      res.end(data)
      return true
    } catch {
      return false
    }
  }

  return async (req: IncomingMessage, res: ServerResponse) => {
    try {
      const { pathname } = new URL(req.url ?? '/', 'http://localhost')
      if (pathname.startsWith('/api/')) {
        const [status, body] = await api(req, pathname)
        return send(res, status, body)
      }
      if (req.method === 'GET' && (await serveStatic(pathname, res))) return
      send(res, 404, 'Không tìm thấy', 'text/plain; charset=utf-8')
    } catch (err) {
      if (err instanceof HttpError) {
        if (err.status === 413) res.setHeader('Connection', 'close')
        return send(res, err.status, JSON.stringify({ error: err.message }))
      }
      if (err instanceof URIError) return send(res, 400, JSON.stringify({ error: 'Đường dẫn không hợp lệ' }))
      console.error(err)
      send(res, 500, JSON.stringify({ error: 'Lỗi server' }))
    }
  }
}
