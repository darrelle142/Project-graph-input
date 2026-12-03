import { createGraphStore } from '../store/graphStore.ts'
import { loadStoredGraph } from '../store/persistence.ts'
import { createInteractionLog } from '../study/interactionLog.ts'
import { placeMissingNodes } from '../viz/layout.ts'
import { sampleGraph } from './sampleData.ts'

export const interactionLog = createInteractionLog(localStorage)

export function createAppStore() {
  return createGraphStore({
    initial: loadStoredGraph() ?? sampleGraph(),
    layout: placeMissingNodes,
    onEvent: (e) => interactionLog.record(e),
  })
}

export function downloadText(filename: string, text: string, type = 'text/plain') {
  const url = URL.createObjectURL(new Blob([text], { type: `${type};charset=utf-8` }))
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
