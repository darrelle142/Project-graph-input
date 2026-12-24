import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react'
import { graphSummary } from '../core/analysis.ts'
import { AdjacencyEditor } from '../input/adjacency/AdjacencyEditor.tsx'
import { GraphCanvas } from '../input/canvas/GraphCanvas.tsx'
import { GeneratorPanel } from '../input/generator/GeneratorPanel.tsx'
import { ImportPanel } from '../input/import/ImportPanel.tsx'
import { DrawHelp, InputPanel, type InputMethod } from '../input/InputPanel.tsx'
import { MatrixEditor } from '../input/matrix/MatrixEditor.tsx'
import { AlgorithmPanel } from '../panel/AlgorithmPanel.tsx'
import { GraphStoreProvider } from '../store/GraphStoreProvider.tsx'
import { useGraph } from '../store/hooks.ts'
import { decodeGraph, graphParamFromHash, saveGraph } from '../store/persistence.ts'
import { checkServer, loadGraphFromServer } from '../api/client.ts'
import { createAppStore } from './services.ts'
import { ServerBadge, ShareButton } from './TopbarMenus.tsx'
import { useShortcuts } from './useShortcuts.ts'
import { useTheme } from './useTheme.ts'

// CodeMirror nặng nên chỉ tải khi mở tab "Văn bản".
const TextEditor = lazy(() => import('../input/text/TextEditor.tsx'))

const PANELS: Record<InputMethod, ReactNode> = {
  draw: <DrawHelp />,
  text: (
    <Suspense fallback={<p className="hint">Đang tải trình soạn thảo...</p>}>
      <TextEditor />
    </Suspense>
  ),
  matrix: <MatrixEditor />,
  adjacency: <AdjacencyEditor />,
  import: <ImportPanel />,
  generator: <GeneratorPanel />,
}

function GraphStatus() {
  const graph = useGraph()
  return <p className="graph-status">{graphSummary(graph)}</p>
}

export default function App() {
  const [store] = useState(createAppStore)
  const { theme, toggleTheme } = useTheme()
  useShortcuts(store)

  // Tự lưu vào localStorage sau mỗi lần sửa.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    const unsubscribe = store.subscribe((s, prev) => {
      if (s.history.present === prev.history.present) return
      clearTimeout(timer)
      timer = setTimeout(() => saveGraph(s.history.present), 400)
    })
    return () => {
      clearTimeout(timer)
      unsubscribe()
    }
  }, [store])

  // Mở liên kết chia sẻ: ?id=... (lưu trên server) hoặc #g=... (nén trong URL).
  useEffect(() => {
    const id = new URLSearchParams(location.search).get('id')
    const param = graphParamFromHash(location.hash)
    const load = id ? loadGraphFromServer(id).catch(() => null) : checkServer().then(() => null)
    void load.then(async (fromServer) => {
      const g = fromServer ?? (param ? await decodeGraph(param) : null)
      if (g) store.getState().commit(g, 'storage', { keepPositions: false, action: 'open-shared-link' })
      if (id || param) history.replaceState(null, '', location.pathname)
    })
  }, [store])

  return (
    <GraphStoreProvider store={store}>
      <div className="app">
        <header className="topbar">
          <h1>Graph Input Lab</h1>
          <GraphStatus />
          <div className="topbar-actions">
            <ServerBadge />
            <ShareButton />
            <button type="button" className="topbar-button" onClick={toggleTheme}>
              {theme === 'dark' ? 'Giấy trắng' : 'Bảng đen'}
            </button>
          </div>
        </header>

        <InputPanel panels={PANELS} />

        <main className="canvas" aria-label="Canvas đồ thị">
          <GraphCanvas />
        </main>

        <aside className="panel panel--algo" aria-labelledby="algo-heading">
          <h2 id="algo-heading">Thuật toán</h2>
          <AlgorithmPanel />
        </aside>
      </div>
    </GraphStoreProvider>
  )
}
