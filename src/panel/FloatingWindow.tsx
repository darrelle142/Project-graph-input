// Khung cửa sổ neo bên trái hoặc bên phải canvas, kéo mép để đổi kích thước.
// Luôn được render, kể cả khi đóng, để mở lại thì vẫn giữ kích thước cũ.
import { useId, useState, type CSSProperties, type ReactNode } from 'react'
import { ResizeHandle, type WindowSize } from './ResizeHandle.tsx'

export function FloatingWindow({
  open,
  side,
  title,
  onClose,
  children,
}: {
  open: boolean
  side: 'left' | 'right'
  title: string
  onClose: () => void
  children: ReactNode
}) {
  const headingId = useId()
  const [size, setSize] = useState<WindowSize>({ w: 360, h: null })
  if (!open) return null

  const onResize = (next: Partial<WindowSize>) => setSize((s) => ({ ...s, ...next }))
  return (
    <aside
      className={`panel window window--${side}`}
      aria-labelledby={headingId}
      style={{ '--w': `${size.w}px`, '--h': size.h === null ? '100%' : `${size.h}px` } as CSSProperties}
    >
      <ResizeHandle axis="x" side={side} onResize={onResize} />
      <ResizeHandle axis="y" side={side} onResize={onResize} />
      <ResizeHandle axis="xy" side={side} onResize={onResize} />
      <header className="window-head">
        <h2 id={headingId}>{title}</h2>
        <button type="button" className="icon-button" aria-label={`Đóng cửa sổ ${title}`} onClick={onClose}>
          ✕
        </button>
      </header>
      <div className="window-body">{children}</div>
    </aside>
  )
}
