// Mép kéo để đổi kích thước cửa sổ thuật toán. Cửa sổ neo ở góc trên bên phải nên kéo sang trái là rộng ra.
import { useRef, type KeyboardEvent, type PointerEvent } from 'react'

export interface WindowSize {
  w: number
  /** null = cao hết cỡ. */
  h: number | null
}

const MIN = { w: 280, h: 240 }
const KEY_STEP = 24

const LABEL = { x: 'Đổi chiều rộng', y: 'Đổi chiều cao', xy: undefined }

export function ResizeHandle({
  axis,
  onResize,
}: {
  axis: 'x' | 'y' | 'xy'
  onResize: (size: Partial<WindowSize>) => void
}) {
  const start = useRef<{ x: number; y: number; w: number; h: number } | null>(null)

  const measure = (el: HTMLElement) => el.parentElement!.getBoundingClientRect()
  const resize = (from: { w: number; h: number }, dw: number, dh: number) =>
    onResize({
      ...(axis !== 'y' && { w: Math.max(MIN.w, Math.min(window.innerWidth / 2, from.w + dw)) }),
      ...(axis !== 'x' && { h: Math.max(MIN.h, from.h + dh) }),
    })

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    const { width: w, height: h } = measure(e.currentTarget)
    start.current = { x: e.clientX, y: e.clientY, w, h }
  }
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const dw = { ArrowLeft: KEY_STEP, ArrowRight: -KEY_STEP }[e.key] ?? 0
    const dh = { ArrowDown: KEY_STEP, ArrowUp: -KEY_STEP }[e.key] ?? 0
    if (!dw && !dh) return
    // Không để mũi tên lọt tới phím tắt lùi/tới của trình phát.
    e.preventDefault()
    e.stopPropagation()
    const { width: w, height: h } = measure(e.currentTarget)
    resize({ w, h }, dw, dh)
  }

  return (
    <div
      className={`resize-handle resize-handle--${axis}`}
      role={axis === 'xy' ? undefined : 'separator'}
      aria-orientation={axis === 'x' ? 'vertical' : axis === 'y' ? 'horizontal' : undefined}
      aria-label={LABEL[axis]}
      tabIndex={axis === 'xy' ? undefined : 0}
      onKeyDown={onKeyDown}
      onPointerDown={onPointerDown}
      onPointerMove={(e) => {
        const s = start.current
        if (s) resize(s, s.x - e.clientX, e.clientY - s.y)
      }}
      onLostPointerCapture={() => (start.current = null)}
    />
  )
}
