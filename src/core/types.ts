export type NodeId = string
export type EdgeId = string

export interface GraphNode {
  id: NodeId
  /** Tên hiển thị, duy nhất trong đồ thị. Các định dạng văn bản dùng tên này. */
  label: string
  x?: number
  y?: number
}

export interface GraphEdge {
  id: EdgeId
  from: NodeId
  to: NodeId
  /** Trọng số. Thiếu thì coi là 1. Luồng cực đại dùng `capacity ?? weight`. */
  weight?: number
  capacity?: number
}

export interface Graph {
  directed: boolean
  weighted: boolean
  nodes: GraphNode[]
  edges: GraphEdge[]
}

/** Lỗi do gọi thao tác sai (đỉnh không tồn tại, tên trùng...). */
export class GraphError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'GraphError'
  }
}
