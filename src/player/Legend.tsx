// Chú thích màu của từng thuật toán, luôn hiện trong thanh phát.
import type { AlgorithmResult } from '../algorithms/registry.ts'

type Swatch = 'heat' | 'line' | 'dashed' | 'ring' | 'dashed-ring' | 'fill'
type Item = [swatch: Swatch, color: string, text: string]

const LEGENDS: Record<AlgorithmResult['kind'], Item[]> = {
  dijkstra: [
    ['heat', '', 'Đã chốt: gần nguồn → xa nguồn'],
    ['dashed-ring', 'var(--graphite)', 'Đang trong hàng đợi'],
    ['line', 'var(--tree)', 'Cạnh tốt nhất tới mỗi đỉnh'],
    ['line', 'var(--hl-pink)', 'Đường ngắn nhất tới đích'],
  ],
  'max-flow': [
    ['line', 'var(--ink)', 'Đường tăng luồng'],
    ['line', 'var(--heat-hot)', 'Ống đã đầy'],
    ['dashed', 'var(--hl-mint)', 'Cung ngược (trả bớt luồng)'],
    ['dashed', 'var(--hl-pink)', 'Lát cắt'],
    ['fill', 'var(--side-s)', 'Phía S'],
    ['fill', 'var(--side-t)', 'Phía T'],
  ],
  'tarjan-scc': [
    ['ring', 'var(--ink)', 'Đang xét'],
    ['ring', 'var(--hl-mint)', 'Trong ngăn xếp'],
    ['fill', 'color-mix(in srgb, var(--hl-pink) 20%, var(--paper))', 'Vùng màu: một thành phần'],
  ],
  'tarjan-bridges': [
    ['ring', 'var(--ink)', 'Đang xét'],
    ['dashed', 'var(--hl-pink)', 'Cầu'],
    ['dashed-ring', 'var(--hl-pink)', 'Khớp'],
  ],
}

export function Legend({ kind }: { kind: AlgorithmResult['kind'] }) {
  return (
    <ul className="legend" aria-label="Chú thích màu">
      {LEGENDS[kind].map(([swatch, color, text]) => (
        <li key={text}>
          <i className={`swatch swatch--${swatch}`} style={{ color }} />
          {text}
        </li>
      ))}
    </ul>
  )
}
