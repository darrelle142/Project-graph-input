// Kết luận ngắn của một lần chạy. Bảng chi tiết nằm trong các tab của cửa sổ thuật toán.
import { namer, num } from '../algorithms/trace.ts'
import type { AlgorithmRunState } from '../store/graphStore.ts'

export function ResultSummary({ run: { graph, result: r } }: { run: AlgorithmRunState }) {
  const { node } = namer(graph)
  switch (r.kind) {
    case 'dijkstra':
      if (r.target === undefined) {
        return (
          <p className="result-headline">
            Tới được <strong>{r.settled.length}</strong>/{graph.nodes.length} đỉnh từ {node(r.source)}
          </p>
        )
      }
      return r.path ? (
        <>
          <p className="result-headline">
            Đường ngắn nhất <strong>{r.path.nodes.map(node).join(' → ')}</strong>, dài{' '}
            <strong>{num(r.path.length)}</strong>
          </p>
          {r.settled.length < graph.nodes.length && (
            <p className="hint">
              Thuật toán dừng khi tới đích nên các đỉnh chưa chốt có thể chưa đúng khoảng cách.
            </p>
          )}
        </>
      ) : (
        <p className="result-headline">
          Không có đường từ {node(r.source)} tới {node(r.target)}
        </p>
      )
    case 'max-flow':
      return (
        <>
          <p className="result-headline">
            Luồng cực đại từ {node(r.source)} tới {node(r.target)}: <strong>{num(r.value)}</strong>
          </p>
          <p className="hint">
            Lát cắt hẹp nhất: S = {`{${r.cut.sSide.map(node).join(', ')}}`}, gồm {r.cut.edges.length} cạnh.
            Tìm được sau {r.augmentations} lần tăng luồng.
          </p>
        </>
      )
    case 'tarjan-scc':
      return (
        <>
          <p className="result-headline">
            <strong>{r.components.length}</strong> thành phần liên thông mạnh
          </p>
          <p className="hint">
            Đồ thị nén: {r.components.length} đỉnh, {r.condensation.length} cạnh.
          </p>
        </>
      )
    case 'tarjan-bridges':
      return (
        <p className="result-headline">
          <strong>{r.bridges.length}</strong> cầu, <strong>{r.articulationPoints.length}</strong> khớp
        </p>
      )
  }
}
