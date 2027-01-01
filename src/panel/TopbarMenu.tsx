// Nút có bảng chọn trên thanh trên. Dùng popover của trình duyệt: bấm ra ngoài hoặc Esc là tự đóng.
import { useId, useState, type ComponentProps, type CSSProperties } from 'react'
import { Icon } from '../ui/Icon.tsx'
import { MenuArt } from '../ui/MenuArt.tsx'

export interface MenuItem<K extends string> {
  key: K
  name: string
  desc: string
  /** Màu nhấn của hình minh họa; mặc định là màu nhấn của app. */
  color?: string
}

export function TopbarMenu<K extends ComponentProps<typeof MenuArt>['name']>({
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
        {label}
        <Icon name="down" />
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
            className="menu-item"
            style={{ '--accent': item.color } as CSSProperties}
            onClick={() => onPick(item.key)}
          >
            <MenuArt name={item.key} />
            <strong>{item.name}</strong>
            <span>{item.desc}</span>
          </button>
        ))}
      </div>
    </>
  )
}
