import { createContext } from 'react'
import type { GraphStore } from './graphStore.ts'

export const GraphStoreContext = createContext<GraphStore | null>(null)
