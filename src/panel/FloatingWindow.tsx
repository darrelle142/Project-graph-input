// Khung cửa sổ neo bên trái hoặc bên phải canvas, kéo mép để đổi kích thước.
// Luôn được render, kể cả khi đóng, để mở lại thì vẫn giữ kích thước cũ.
import { useEffect, useId, useState, type CSSProperties, type ReactNode } from 'react'
import { Icon } from '../ui/Icon.tsx'
import { ResizeHandle, type WindowSize } from './ResizeHandle.tsx'

/** Thời gian trượt; khớp với --slide trong tokens.css. */
const SLIDE_MS = 260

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
  const [size, setSize] = useState<WindowSize>({ w: side === 'right' ? 400 : 360, h: null })

  // Đóng thì giữ nội dung lại cho tới khi trượt xong.
  const [mounted, setMounted] = useState(open)
  if (open && !mounted) setMounted(true)
  useEffect(() => {
    if (open) return
    const timer = setTimeout(() => setMounted(false), SLIDE_MS)
    return () => clearTimeout(timer)
  }, [open])
  if (!open && !mounted) return null

  const onResize = (next: Partial<WindowSize>) => setSize((s) => ({ ...s, ...next }))
  return (
    <aside
      className={`panel window window--${side}${open ? '' : ' is-closing'}`}
      inert={!open}
      aria-labelledby={headingId}
      style={{ '--w': `${size.w}px`, '--h': size.h === null ? '100%' : `${size.h}px` } as CSSProperties}
    >
      <ResizeHandle axis="x" side={side} onResize={onResize} />
      <ResizeHandle axis="y" side={side} onResize={onResize} />
      <ResizeHandle axis="xy" side={side} onResize={onResize} />
      <header className="window-head">
        <h2 id={headingId}>{title}</h2>
        <button type="button" className="icon-button" aria-label={`Đóng cửa sổ ${title}`} onClick={onClose}>
          <Icon name="close" />
        </button>
      </header>
      <div className="window-body">{children}</div>
    </aside>
  )
}
