// Chia trace thành các bước để phát: mỗi bước kết thúc ở một lời giải thích (`note`), cộng thêm
// các sự kiện đi liền sau là hệ quả trực tiếp (đưa đỉnh vào hàng đợi, ghi luồng mới...).
import { replay, type ReplayState } from '../algorithms/replay.ts'
import type { TraceEvent } from '../algorithms/trace.ts'

const FOLLOWERS = new Set<TraceEvent['type']>(['line', 'pq-push', 'discover', 'push-stack', 'flow'])
const cache = new WeakMap<TraceEvent[], number[]>()

/** `ends[k]` = số sự kiện đã áp sau bước k. Bước 0 là lúc chưa chạy gì. */
export function stepEnds(events: TraceEvent[]): number[] {
  const hit = cache.get(events)
  if (hit) return hit
  const ends = [0]
  let i = 0
  while (i < events.length) {
    if (events[i].type !== 'note') {
      i++
      continue
    }
    let end = i + 1
    for (let j = i + 1; j < events.length && FOLLOWERS.has(events[j].type); j++) {
      // Dòng mã giả ở cuối thuộc về bước sau, nên chỉ kéo `end` tới sự kiện thật cuối cùng.
      if (events[j].type !== 'line') end = j + 1
    }
    ends.push(end)
    i = end
  }
  if (ends[ends.length - 1] !== events.length) ends.push(events.length)
  cache.set(events, ends)
  return ends
}

export interface Frame {
  state: ReplayState
  /** Các sự kiện của riêng bước này, để biết cạnh và đỉnh nào vừa được xét. */
  current: TraceEvent[]
  last: boolean
}

let memo: { events: TraceEvent[]; step: number; frame: Frame } | null = null

/** Trạng thái tại bước `step`. Canvas và cột phải cùng hỏi một bước nên giữ lại kết quả gần nhất. */
export function frameAt(events: TraceEvent[], step: number): Frame {
  if (memo && memo.events === events && memo.step === step) return memo.frame
  const ends = stepEnds(events)
  const k = Math.max(0, Math.min(step, ends.length - 1))
  // shortcut: dựng lại từ đầu mỗi bước, O(số sự kiện). Trace tối đa 400 nghìn sự kiện vẫn dưới vài ms;
  // nếu chậm thì lưu trạng thái mốc mỗi 1000 bước.
  const frame = {
    state: replay(events, ends[k]),
    current: events.slice(k === 0 ? 0 : ends[k - 1], ends[k]),
    last: k === ends.length - 1,
  }
  memo = { events, step, frame }
  return frame
}
