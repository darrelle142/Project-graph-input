// Màn hình chào khi canvas trống: vẽ, mở file, hoặc lấy một đồ thị mẫu hợp với từng thuật toán.
import type { CSSProperties } from 'react'
import { ALGORITHMS, type AlgorithmKey } from '../../algorithms/registry.ts'
import { sampleGraph } from '../../app/sampleData.ts'
import { useGraphStoreApi } from '../../store/hooks.ts'
import { Icon } from '../../ui/Icon.tsx'
import { MenuArt } from '../../ui/MenuArt.tsx'

export function Welcome({ onDraw, onImport }: { onDraw: () => void; onImport: () => void }) {
  const api = useGraphStoreApi()
  const openSample = (key: AlgorithmKey) => {
    api.getState().commit(sampleGraph(key), 'import')
    api.getState().setAlgorithm(key)
  }
  return (
    <section className="welcome" aria-labelledby="welcome-title">
      <h2 id="welcome-title">Bắt đầu một đồ thị</h2>
      <p>Bấm đúp vào chỗ trống để thêm đỉnh, hoặc chọn một cách dưới đây.</p>
      <div className="welcome-actions">
        <button type="button" className="primary" onClick={onDraw}>
          <Icon name="plus" />
          Thêm đỉnh đầu tiên
        </button>
        <button type="button" className="topbar-button" onClick={onImport}>
          <Icon name="upload" />
          Import file
        </button>
      </div>
      <h3>Đồ thị mẫu</h3>
      <div className="welcome-samples">
        {ALGORITHMS.map((a) => (
          <button
            key={a.key}
            type="button"
            style={{ '--accent': a.color } as CSSProperties}
            onClick={() => openSample(a.key)}
          >
            <MenuArt name={a.key} />
            {a.name}
          </button>
        ))}
      </div>
    </section>
  )
}
