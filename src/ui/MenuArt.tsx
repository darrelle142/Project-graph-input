// Hình minh họa nhỏ cho từng cách nhập và từng thuật toán (bảng chọn, màn hình chào).
// Nét xám là phần nền, lớp `hi` là phần được nhấn màu.
import type { ReactNode } from 'react'
import type { AlgorithmKey } from '../algorithms/registry.ts'
import type { InputMethod } from '../input/methods.ts'

const dots = (points: [number, number][], hi = false) =>
  points.map(([x, y]) => <circle key={`${x},${y}`} className={hi ? 'hi' : undefined} cx={x} cy={y} r="3.2" />)

const ART: Record<AlgorithmKey | InputMethod, ReactNode> = {
  draw: (
    <>
      <path d="M8 22L18 8" />
      <path className="hi" d="M18 8l14 12" strokeDasharray="3 3.5" />
      {dots([
        [8, 22],
        [18, 8],
      ])}
      {dots([[32, 20]], true)}
    </>
  ),
  text: (
    <>
      <path d="M6 7h4M14 7h4M6 21h4M14 21h4M22 21h8" />
      <path className="hi" d="M6 14h4M14 14h4M22 14h5M32 10v8" />
    </>
  ),
  matrix: (
    <>
      <path className="hi area" d="M15 4h10v6.7H15zM25 10.7h10v6.6H25zM5 17.3h10V24H5z" />
      <path d="M5 4h30v20H5zM15 4v20M25 4v20M5 10.7h30M5 17.3h30" />
    </>
  ),
  adjacency: (
    <>
      <path d="M12 7h5M12 21h5" />
      <path className="hi" d="M21 7h12M21 21h6" />
      {dots([
        [8, 7],
        [8, 21],
      ])}
    </>
  ),
  import: (
    <>
      <path d="M12 3h11l6 6v16H12zM23 3v6h6" />
      <path className="hi" d="M20.5 21v-8M17 16.5l3.5-3.5 3.5 3.5" />
    </>
  ),
  generator: (
    <>
      <path d="M20 4l12 8-5 12H13L8 12z" />
      <path className="hi" d="M20 4l7 20M8 12h24" />
      {dots([
        [20, 4],
        [32, 12],
        [27, 24],
        [13, 24],
        [8, 12],
      ])}
    </>
  ),
  dijkstra: (
    <>
      <path d="M6 14L17 23 34 14" />
      <path className="hi" d="M6 14L15 5l9 6 10 3" />
      {dots([[17, 23]])}
      {dots(
        [
          [6, 14],
          [15, 5],
          [24, 11],
          [34, 14],
        ],
        true,
      )}
    </>
  ),
  'max-flow': (
    <>
      <path d="M6 14C12 26 28 26 34 14" />
      <path className="hi thick" d="M6 14C12 2 28 2 34 14" />
      {dots([
        [6, 14],
        [34, 14],
      ])}
    </>
  ),
  tarjan: (
    <>
      <path d="M16 14h9M25 14l8-7M25 14l8 7" />
      <path className="hi" d="M6 6v16l10-8z" />
      {dots([
        [25, 14],
        [33, 7],
        [33, 21],
      ])}
      {dots(
        [
          [6, 6],
          [6, 22],
          [16, 14],
        ],
        true,
      )}
    </>
  ),
}

export function MenuArt({ name }: { name: keyof typeof ART }) {
  return (
    <svg className="menu-art" viewBox="0 0 40 28" aria-hidden="true">
      {ART[name]}
    </svg>
  )
}
