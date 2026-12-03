import type { ReactNode } from 'react'
import { GraphStoreContext } from './context.ts'
import type { GraphStore } from './graphStore.ts'

/** Mỗi Provider giữ một đồ thị riêng; chặng 4 có thể đặt hai Provider cạnh nhau để so sánh. */
export function GraphStoreProvider({ store, children }: { store: GraphStore; children: ReactNode }) {
  return <GraphStoreContext value={store}>{children}</GraphStoreContext>
}
