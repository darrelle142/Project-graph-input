import { useEffect } from 'react'
import { addNode } from '../core/operations.ts'
import type { GraphStore } from '../store/graphStore.ts'

/** Ô nhập đang có focus thì để phím cho ô nhập (CodeMirror có undo riêng). */
function isTyping(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false
  // Thanh tua không nhận chữ: để Space và mũi tên vẫn điều khiển trình phát.
  if (target instanceof HTMLInputElement && target.type === 'range') return false
  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)
}

export function useShortcuts(store: GraphStore) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e.target)) return
      const s = store.getState()
      const mod = e.ctrlKey || e.metaKey
      const key = e.key.toLowerCase()
      // Trình phát đang mở: Space phát/dừng, mũi tên lùi/tới một bước.
      if (s.player && !mod && !e.altKey) {
        const { step, playing } = s.player
        if (key === ' ' && !(e.target instanceof HTMLButtonElement)) {
          s.setPlaying(!playing)
          return e.preventDefault()
        }
        if (key === 'arrowleft' || key === 'arrowright') {
          s.setStep(step + (key === 'arrowleft' ? -1 : 1))
          return e.preventDefault()
        }
      }
      if (mod && key === 'z' && !e.shiftKey) s.undo()
      else if (mod && (key === 'y' || (key === 'z' && e.shiftKey))) s.redo()
      else if (mod || e.altKey) return
      else if (key === 'delete' || key === 'backspace') s.deleteSelection()
      else if (key === 'n') s.commit((g) => addNode(g), 'canvas')
      else if (key === 'e') s.setTool(s.tool === 'connect' ? 'select' : 'connect')
      else if (key === 'v') s.setTool('select')
      else if (key === 'escape') {
        s.clearSelection()
        s.setTool('select')
        s.setPicking(null)
        // Không preventDefault: trình duyệt cần phím Esc này để đóng bảng chọn thuật toán.
        return
      } else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [store])
}
