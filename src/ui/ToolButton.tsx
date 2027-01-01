// Nút chỉ có icon trên canvas: rê chuột hoặc focus thì hiện tên và phím tắt.
import type { ComponentProps } from 'react'
import { Icon } from './Icon.tsx'

export function ToolButton({
  icon,
  label,
  keys,
  ...rest
}: { icon: ComponentProps<typeof Icon>['name']; label: string; keys?: string } & ComponentProps<'button'>) {
  return (
    <button type="button" aria-label={label} data-tip={keys ? `${label} (${keys})` : label} {...rest}>
      <Icon name={icon} />
    </button>
  )
}
