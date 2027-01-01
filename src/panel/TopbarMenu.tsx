// Nút có bảng chọn trên thanh trên. Dùng popover của trình duyệt: bấm ra ngoài hoặc Esc là tự đóng.
import { useId, useState, type CSSProperties } from 'react'

export interface MenuItem<K extends string> {
  key: K
  name: string
  desc: string
  /** Chấm màu đứng trước tên. */
  color?: string
}

export function TopbarMenu<K extends string>({
  label,
  items,
  current,
  onPick,
}: {
  label: string
  items: readonly MenuItem<K>[]
  current: K | null
  onPick: (key: K) => void
}) {
  const id = useId()
  const [at, setAt] = useState({ left: 0, bottom: 0 })
  return (
    <>
      <button
        type="button"
        className="topbar-button menu-button"
        popoverTarget={id}
        onClick={(e) => setAt(e.currentTarget.getBoundingClientRect())}
      >
        {label} <span aria-hidden="true">▾</span>
      </button>
      <div
        id={id}
        popover="auto"
        className="topbar-menu"
        style={{ '--left': `${at.left}px`, '--top': `${at.bottom}px` } as CSSProperties}
      >
        {items.map((item) => (
          <button
            key={item.key}
            type="button"
            popoverTarget={id}
            popoverTargetAction="hide"
            aria-pressed={item.key === current}
            className={item.color ? 'menu-item has-dot' : 'menu-item'}
            style={{ '--dot': item.color } as CSSProperties}
            onClick={() => onPick(item.key)}
          >
            <strong>{item.name}</strong>
            <span>{item.desc}</span>
          </button>
        ))}
      </div>
    </>
  )
}
