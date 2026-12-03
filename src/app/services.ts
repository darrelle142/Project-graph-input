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
