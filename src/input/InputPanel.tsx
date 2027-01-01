import type { ReactNode } from 'react'
import { setDirected, setWeighted } from '../core/operations.ts'
import { useGraphStore, useGraphStoreApi } from '../store/hooks.ts'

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
          onChange={(e) => api.getState().commit((g) => setDirected(g, e.target.checked), 'toolbar')}
        />
        Có hướng
      </label>
      <label className="switch">
        <input
          type="checkbox"
          checked={weighted}
          onChange={(e) => api.getState().commit((g) => setWeighted(g, e.target.checked), 'toolbar')}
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

export function InputPanel({ children }: { children: ReactNode }) {
  return (
    <>
      <GraphFlags />
      <div className="method-body">{children}</div>
    </>
  )
}
