// Gọi backend. Server tắt (ví dụ bản trên GitHub Pages) thì app vẫn chạy mọi thứ trong trình duyệt.
import {
  executeAlgorithm,
  type AlgorithmKey,
  type Execution,
  type ParamValues,
} from '../algorithms/registry.ts'
import { serializeJson, parseJson } from '../core/formats/json.ts'
import { hasErrors } from '../core/formats/shared.ts'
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
export class ApiError extends Error {}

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
  if (!res.ok) throw new ApiError(data.error ?? `Lỗi server (${res.status})`)
  return data
}

const postJson = <T>(path: string, body: string) =>
  call<T>(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body })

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
  const parsed = parseJson(JSON.stringify(graph))
  return hasErrors(parsed) ? null : parsed.graph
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
