// Undo/redo bằng ảnh chụp trạng thái. Đồ thị là bất biến và các thao tác dùng chung
// phần không đổi (structural sharing), nên giữ 100 ảnh chụp vẫn rẻ.
export interface History<T> {
  past: T[]
  present: T
  future: T[]
}

export const HISTORY_LIMIT = 100

export const createHistory = <T>(present: T): History<T> => ({ past: [], present, future: [] })

/** Ghi một bước mới. Bước mới xóa nhánh redo. */
export function commit<T>(h: History<T>, next: T, limit = HISTORY_LIMIT): History<T> {
  if (Object.is(next, h.present)) return h
  const past = [...h.past, h.present]
  if (past.length > limit) past.splice(0, past.length - limit)
  return { past, present: next, future: [] }
}

/** Thay trạng thái hiện tại mà không tạo bước mới, ví dụ khi đang kéo đỉnh. */
export const replacePresent = <T>(h: History<T>, next: T): History<T> => ({ ...h, present: next })

export function undo<T>(h: History<T>): History<T> {
  if (h.past.length === 0) return h
  return { past: h.past.slice(0, -1), present: h.past[h.past.length - 1], future: [h.present, ...h.future] }
}

export function redo<T>(h: History<T>): History<T> {
  if (h.future.length === 0) return h
  return { past: [...h.past, h.present], present: h.future[0], future: h.future.slice(1) }
}

export const canUndo = (h: History<unknown>) => h.past.length > 0
export const canRedo = (h: History<unknown>) => h.future.length > 0
