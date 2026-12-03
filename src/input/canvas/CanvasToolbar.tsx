import { useGraphStore, useGraphStoreApi } from '../../store/hooks.ts'
import { relayout } from '../../viz/layout.ts'

export function CanvasToolbar({ onFit }: { onFit: () => void }) {
  const api = useGraphStoreApi()
  const tool = useGraphStore((s) => s.tool)
  const canUndo = useGraphStore((s) => s.history.past.length > 0)
  const canRedo = useGraphStore((s) => s.history.future.length > 0)

  return (
    <div className="canvas-toolbar" role="toolbar" aria-label="Công cụ canvas">
      <div className="segmented" role="group" aria-label="Chế độ">
        <button
          type="button"
          aria-pressed={tool === 'select'}
          onClick={() => api.getState().setTool('select')}
        >
          Chọn và kéo <kbd>V</kbd>
        </button>
        <button
          type="button"
          aria-pressed={tool === 'connect'}
          onClick={() => api.getState().setTool('connect')}
        >
          Nối cạnh <kbd>E</kbd>
        </button>
      </div>
      <button
        type="button"
        onClick={() => {
          api.getState().commit(relayout, 'toolbar', { action: 'relayout' })
          requestAnimationFrame(onFit)
        }}
      >
        Sắp xếp lại
      </button>
      <button type="button" onClick={onFit}>
        Vừa khung
      </button>
      <button type="button" disabled={!canUndo} onClick={() => api.getState().undo()} title="Ctrl+Z">
        Hoàn tác
      </button>
      <button type="button" disabled={!canRedo} onClick={() => api.getState().redo()} title="Ctrl+Y">
        Làm lại
      </button>
    </div>
  )
}
