// Phần dùng chung của các API: lỗi HTTP, đọc body JSON, kiểm tra đồ thị gửi lên.
import type { IncomingMessage } from 'node:http'
import { parseJson } from '../src/core/formats/json.ts'
import type { Graph } from '../src/core/types.ts'

export const MAX_BODY = 2 * 1024 * 1024

/** [mã trạng thái, body JSON, header thêm (ví dụ Set-Cookie)] */
export type ApiResponse = [number, string, Record<string, string>?]

export class HttpError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

export const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)

export async function readBody(req: IncomingMessage): Promise<Record<string, unknown>> {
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
export function readGraph(raw: unknown): Graph {
  const parsed = parseJson(JSON.stringify(raw ?? null))
  const error = parsed.issues.find((i) => i.severity === 'error')
  if (error) throw new HttpError(400, `Đồ thị không hợp lệ: ${error.message}`)
  return parsed.graph
}
