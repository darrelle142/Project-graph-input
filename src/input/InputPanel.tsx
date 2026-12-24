import { useState, type ReactNode } from 'react'
import { setDirected, setWeighted } from '../core/operations.ts'
import { useGraphStore, useGraphStoreApi } from '../store/hooks.ts'

export type InputMethod = 'draw' | 'text' | 'matrix' | 'adjacency' | 'import' | 'generator'

const INPUT_METHODS: { id: InputMethod; name: string }[] = [
  { id: 'draw', name: 'Vẽ' },
  { id: 'text', name: 'Văn bản' },
  { id: 'matrix', name: 'Ma trận kề' },
  { id: 'adjacency', name: 'Danh sách kề' },
  { id: 'import', name: 'Import file' },
  { id: 'generator', name: 'Sinh mẫu' },
]

function GraphFlags() {
  const api = useGraphStoreApi()
  const directed = useGraphStore((s) => s.history.present.directed)
  const weighted = useGraphStore((s) => s.history.present.weighted)
  return (
    <div className="flags">
      <label className="switch">
        <input
          type="checkbox"
          checked={directed}
          onChange={(e) =>
            api
              .getState()
              .commit((g) => setDirected(g, e.target.checked), 'toolbar', { action: 'toggle-directed' })
          }
        />
        Có hướng
      </label>
      <label className="switch">
        <input
          type="checkbox"
          checked={weighted}
          onChange={(e) =>
            api
              .getState()
              .commit((g) => setWeighted(g, e.target.checked), 'toolbar', { action: 'toggle-weighted' })
          }
        />
        Có trọng số
      </label>
    </div>
  )
}

export function DrawHelp() {
  return (
    <div className="draw-help">
      <p>Vẽ trực tiếp trên vùng giữa màn hình.</p>
      <dl>
        <dt>Thêm đỉnh</dt>
        <dd>
          Bấm đúp vào chỗ trống, hoặc nhấn <kbd>N</kbd>
        </dd>
        <dt>Nối cạnh</dt>
        <dd>
          Giữ <kbd>Shift</kbd> rồi kéo từ đỉnh này sang đỉnh kia, hoặc bật chế độ <kbd>E</kbd>
        </dd>
        <dt>Sửa tên, trọng số</dt>
        <dd>Bấm đúp vào đỉnh hoặc con số trên cạnh</dd>
        <dt>Xóa</dt>
        <dd>
          Bấm chọn rồi nhấn <kbd>Delete</kbd>
        </dd>
        <dt>Hoàn tác</dt>
        <dd>
          <kbd>Ctrl</kbd> + <kbd>Z</kbd>, làm lại <kbd>Ctrl</kbd> + <kbd>Y</kbd>
        </dd>
        <dt>Di chuyển khung nhìn</dt>
        <dd>Kéo chỗ trống; lăn chuột để phóng to</dd>
      </dl>
    </div>
  )
}

export function InputPanel({ panels }: { panels: Record<InputMethod, ReactNode> }) {
  const [method, setMethod] = useState<InputMethod>('draw')
  const api = useGraphStoreApi()

  return (
    <section className="panel panel--input" aria-labelledby="input-heading">
      <h2 id="input-heading">Nhập đồ thị</h2>
      <GraphFlags />
      <div className="method-tabs" role="tablist" aria-label="Cách nhập">
        {INPUT_METHODS.map((m) => (
          <button
            key={m.id}
            id={`tab-${m.id}`}
            type="button"
            role="tab"
            aria-selected={m.id === method}
            aria-controls="input-tabpanel"
            onClick={() => {
              setMethod(m.id)
              api.getState().report('toolbar', 'open-method', m.id)
            }}
          >
            {m.name}
          </button>
        ))}
      </div>
      <div id="input-tabpanel" role="tabpanel" aria-labelledby={`tab-${method}`} className="method-body">
        {panels[method]}
      </div>
    </section>
  )
}
