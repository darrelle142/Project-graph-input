import { createGraphStore } from '../store/graphStore.ts'
import { loadStoredGraph } from '../store/persistence.ts'
import { placeMissingNodes } from '../viz/layout.ts'
import { sampleGraph } from './sampleData.ts'

export function createAppStore() {
  return createGraphStore({
    initial: loadStoredGraph() ?? sampleGraph(),
    layout: placeMissingNodes,
  })
}
