import { useGraphStore, useGraphStoreApi } from '../../store/hooks.ts'
import { ToolButton } from '../../ui/ToolButton.tsx'
import { relayout } from '../../viz/layout.ts'

export function CanvasToolbar({ onFit }: { onFit: () => void }) {
  const api = useGraphStoreApi()
  const tool = useGraphStore((s) => s.tool)
  const canUndo = useGraphStore((s) => s.history.past.length > 0)
  const canRedo = useGraphStore((s) => s.history.future.length > 0)
  const { setTool, commit, undo, redo } = api.getState()

  return (
    <div className="tool-group canvas-toolbar" role="toolbar" aria-label="Công cụ canvas">
      <ToolButton
        icon="cursor"
        label="Chọn và kéo"
        keys="V"
        aria-pressed={tool === 'select'}
        onClick={() => setTool('select')}
      />
      <ToolButton
        icon="connect"
        label="Nối cạnh"
        keys="E"
        aria-pressed={tool === 'connect'}
        onClick={() => setTool('connect')}
      />
      <span className="tool-divider" />
      <ToolButton
        icon="layout"
        label="Sắp xếp lại"
        onClick={() => {
          commit(relayout, 'toolbar')
          requestAnimationFrame(onFit)
        }}
      />
      <ToolButton icon="undo" label="Hoàn tác" keys="Ctrl+Z" disabled={!canUndo} onClick={undo} />
      <ToolButton icon="redo" label="Làm lại" keys="Ctrl+Y" disabled={!canRedo} onClick={redo} />
    </div>
  )
}
