import { use } from 'react'
import { useStore } from 'zustand'
import { GraphStoreContext } from './context.ts'
import type { GraphStore, GraphStoreState } from './graphStore.ts'

export function useGraphStoreApi(): GraphStore {
  const store = use(GraphStoreContext)
  if (!store) throw new Error('Thiếu <GraphStoreProvider>')
  return store
}

export function useGraphStore<T>(selector: (s: GraphStoreState) => T): T {
  return useStore(useGraphStoreApi(), selector)
}

export const useGraph = () => useGraphStore((s) => s.history.present)
