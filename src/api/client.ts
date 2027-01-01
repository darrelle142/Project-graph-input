// Gọi backend. Server tắt (ví dụ bản trên GitHub Pages) thì app vẫn chạy mọi thứ trong trình duyệt.
import {
  executeAlgorithm,
  type AlgorithmKey,
  type Execution,
  type ParamValues,
} from '../algorithms/registry.ts'
import { serializeJson, parseJson } from '../core/formats/json.ts'
import { hasErrors } from '../core/formats/shared.ts'
import type { Thumb } from '../core/thumbnail.ts'
import type { Graph } from '../core/types.ts'
import { fromWire, runKey } from './wire.ts'

const BASE = (import.meta.env?.VITE_API_URL ?? 'api').replace(/\/$/, '')

export type ServerStatus = 'checking' | 'online' | 'offline'
let status: ServerStatus = 'checking'
const listeners = new Set<() => void>()

function setStatus(next: ServerStatus) {
  if (next === status) return
  status = next
  listeners.forEach((l) => l())
}

export const serverStatus = {
  get: () => status,
  subscribe(listener: () => void) {
    listeners.add(listener)
    return () => listeners.delete(listener)
  },
}

/** Lỗi do server trả về (dữ liệu sai...), khác với lỗi mạng. */
export class ApiError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response
  try {
    res = await fetch(`${BASE}/${path}`, { ...init, signal: AbortSignal.timeout(15_000) })
  } catch (err) {
    setStatus('offline')
    throw err
  }
  const text = await res.text()
  // GitHub Pages trả trang HTML 404 cho /api/...: coi như không có server.
  if (!(res.headers.get('content-type') ?? '').includes('application/json')) {
    setStatus('offline')
    throw new TypeError('Không có server')
  }
  setStatus('online')
  const data = fromWire<T & { error?: string }>(text)
  if (!res.ok) throw new ApiError(data.error ?? `Lỗi server (${res.status})`, res.status)
  return data
}

const sendJson = <T>(method: string, path: string, body: string, init?: RequestInit) =>
  call<T>(path, { ...init, method, headers: { 'Content-Type': 'application/json' }, body })
const postJson = <T>(path: string, body: string) => sendJson<T>('POST', path, body)

function toGraph(raw: unknown): Graph | null {
  const parsed = parseJson(JSON.stringify(raw))
  return hasErrors(parsed) ? null : parsed.graph
}

// ---------- Tài khoản và các trang (chặng 6) ----------

export interface User {
  id: number
  username: string
}

export interface PageMeta {
  id: string
  title: string
  createdAt: number
  updatedAt: number
  thumb: Thumb
}

export const fetchMe = async () => (await call<{ user: User | null }>('auth/me')).user

export const register = async (username: string, password: string) =>
  (await postJson<{ user: User }>('auth/register', JSON.stringify({ username, password }))).user

export const login = async (username: string, password: string) =>
  (await postJson<{ user: User }>('auth/login', JSON.stringify({ username, password }))).user

export const logout = () => postJson('auth/logout', '{}')

export const listPages = async () => (await call<{ pages: PageMeta[] }>('pages')).pages

export const createPage = async (graph: Graph, title?: string) =>
  (
    await postJson<{ page: PageMeta }>(
      'pages',
      `{${title === undefined ? '' : `"title":${JSON.stringify(title)},`}"graph":${serializeJson(graph)}}`,
    )
  ).page

export async function openPage(id: string): Promise<{ page: PageMeta; graph: Graph }> {
  const { page } = await call<{ page: PageMeta & { graph: unknown } }>(`pages/${encodeURIComponent(id)}`)
  const graph = toGraph(page.graph)
  if (!graph) throw new ApiError('Dữ liệu trang bị hỏng', 500)
  return { page, graph }
}

/** `keepalive` để lần lưu cuối vẫn gửi đi được khi người dùng đóng tab. */
export const updatePage = async (
  id: string,
  change: { title?: string; graph?: Graph },
  opts: { keepalive?: boolean } = {},
) => {
  const parts = [
    change.title === undefined ? '' : `"title":${JSON.stringify(change.title)}`,
    change.graph === undefined ? '' : `"graph":${serializeJson(change.graph)}`,
  ].filter(Boolean)
  return (
    await sendJson<{ page: PageMeta }>('PUT', `pages/${encodeURIComponent(id)}`, `{${parts.join(',')}}`, opts)
  ).page
}

export const deletePage = (id: string) => call(`pages/${encodeURIComponent(id)}`, { method: 'DELETE' })

export async function checkServer() {
  try {
    await call('health')
  } catch {
    // call() đã đặt trạng thái offline.
  }
}

export async function saveGraphOnServer(g: Graph): Promise<string> {
  const { id } = await postJson<{ id: string }>('graphs', `{"graph":${serializeJson(g)}}`)
  return id
}

export async function loadGraphFromServer(id: string): Promise<Graph | null> {
  const { graph } = await call<{ graph: unknown }>(`graphs/${encodeURIComponent(id)}`)
  return toGraph(graph)
}

export type RunSource = 'browser-cache' | 'server-cache' | 'server' | 'local'

// Tầng cache 1: bộ nhớ trình duyệt, mất khi tải lại trang. Giữ tối đa 30 lần chạy gần nhất.
const memory = new Map<string, Execution>()
function remember(key: string, execution: Execution) {
  memory.set(key, execution)
  if (memory.size > 30) memory.delete(memory.keys().next().value!)
}

/** Cache trình duyệt → server (có cache riêng) → chạy ngay trong trình duyệt. */
export async function runWithCache(
  g: Graph,
  key: AlgorithmKey,
  params: ParamValues,
): Promise<{ execution: Execution; source: RunSource; ms: number }> {
  const start = performance.now()
  const done = (execution: Execution, source: RunSource) => ({
    execution,
    source,
    ms: Math.round(performance.now() - start),
  })

  const cacheKey = await runKey(g, key, params)
  const hit = memory.get(cacheKey)
  if (hit) return done(hit, 'browser-cache')

  if (status !== 'offline') {
    try {
      const body = `{"graph":${serializeJson(g)},"algorithm":"${key}","params":${JSON.stringify(params, (_k, v: unknown) => v ?? null)}}`
      const r = await postJson<{ cached: boolean; execution: Execution }>('run', body)
      remember(cacheKey, r.execution)
      return done(r.execution, r.cached ? 'server-cache' : 'server')
    } catch (err) {
      if (err instanceof ApiError) throw err
      // Mất mạng hoặc không có server: chạy trong trình duyệt.
    }
  }
  const execution = await executeAlgorithm(g, key, params)
  remember(cacheKey, execution)
  return done(execution, 'local')
}

/** Chỉ dùng trong test. */
export function resetApiState() {
  memory.clear()
  status = 'checking'
}
