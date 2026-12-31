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
  let following = false
  events.forEach((e, i) => {
    if (e.type === 'note') {
      ends.push(i + 1)
      following = true
    } else if (!FOLLOWERS.has(e.type)) following = false
    // Dòng mã giả ở cuối thuộc về bước sau, nên chỉ kéo bước tới sự kiện thật cuối cùng.
    else if (following && e.type !== 'line') ends[ends.length - 1] = i + 1
  })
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

/** Trạng thái tại bước `step`. Canvas và cửa sổ thuật toán cùng hỏi một bước nên giữ lại kết quả gần nhất. */
export function frameAt(events: TraceEvent[], step: number): Frame {
  if (memo && memo.events === events && memo.step === step) return memo.frame
  const ends = stepEnds(events)
  // shortcut: dựng lại từ đầu mỗi bước. Đo được khoảng 140 ms với 317 nghìn sự kiện (gần mức trần);
  // nếu cần phát mượt đồ thị cỡ đó thì lưu trạng thái mốc mỗi 1000 bước.
  const frame = {
    state: replay(events, ends[step]),
    current: events.slice(ends[step - 1] ?? 0, ends[step]),
    last: step === ends.length - 1,
  }
  memo = { events, step, frame }
  return frame
}
