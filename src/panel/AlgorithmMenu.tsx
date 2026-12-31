// Nút "Thuật toán" trên thanh trên. Dùng popover của trình duyệt: bấm ra ngoài hoặc Esc là tự đóng.
import { useState, type CSSProperties } from 'react'
import { ALGORITHMS } from '../algorithms/registry.ts'
import { useGraphStore, useGraphStoreApi } from '../store/hooks.ts'

export function AlgorithmMenu() {
  const api = useGraphStoreApi()
  const current = useGraphStore((s) => (s.algorithmOpen ? s.algorithm : null))
  const [left, setLeft] = useState(0)
  return (
    <>
      <button
        type="button"
        className="topbar-button algo-menu-button"
        popoverTarget="algo-menu"
        onClick={(e) => setLeft(e.currentTarget.getBoundingClientRect().left)}
      >
        Thuật toán <span aria-hidden="true">▾</span>
      </button>
      <div
        id="algo-menu"
        popover="auto"
        className="algo-menu"
        style={{ '--left': `${left}px` } as CSSProperties}
      >
        {ALGORITHMS.map((a) => (
          <button
            key={a.key}
            type="button"
            popoverTarget="algo-menu"
            popoverTargetAction="hide"
            aria-pressed={a.key === current}
            className="algo-card"
            style={{ '--algo-color': a.color } as CSSProperties}
            onClick={() => api.getState().setAlgorithm(a.key)}
          >
            <strong>{a.name}</strong>
            <span>{a.desc}</span>
          </button>
        ))}
      </div>
    </>
  )
}
