import { describe, expect, it } from 'vitest'
import { canRedo, canUndo, commit, createHistory, redo, replacePresent, undo } from './history.ts'

describe('history', () => {
  it('undo rồi redo trở về đúng trạng thái', () => {
    let h = createHistory(0)
    h = commit(h, 1)
    h = commit(h, 2)
    h = undo(h)
    expect(h.present).toBe(1)
    expect(canRedo(h)).toBe(true)
    h = undo(h)
    expect(h.present).toBe(0)
    expect(canUndo(h)).toBe(false)
    h = redo(redo(h))
    expect(h.present).toBe(2)
    expect(canRedo(h)).toBe(false)
  })

  it('bước mới xóa nhánh redo', () => {
    let h = commit(commit(createHistory('a'), 'b'), 'c')
    h = commit(undo(h), 'x')
    expect(h.future).toEqual([])
    expect(h.past).toEqual(['a', 'b'])
  })

  it('bỏ qua khi trạng thái không đổi', () => {
    const h = createHistory('a')
    expect(commit(h, 'a')).toBe(h)
  })

  it('undo/redo khi rỗng thì giữ nguyên', () => {
    const h = createHistory(1)
    expect(undo(h)).toBe(h)
    expect(redo(h)).toBe(h)
  })

  it('giới hạn số bước lưu', () => {
    let h = createHistory(0)
    for (let i = 1; i <= 10; i++) h = commit(h, i, 3)
    expect(h.past).toEqual([7, 8, 9])
  })

  it('replacePresent không tạo bước mới', () => {
    let h = commit(createHistory(0), 1)
    h = replacePresent(h, 5)
    expect(h.present).toBe(5)
    expect(undo(h).present).toBe(0)
  })
})
