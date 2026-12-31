// Mã giả của từng thuật toán. Để riêng khỏi mã thuật toán vì cửa sổ thuật toán cần hiện nó trước khi chạy.
import type { AlgorithmResult } from './registry.ts'

/** Sự kiện `line` trong trace trỏ tới các dòng này, đánh số từ 1. */
export const PSEUDOCODE: Record<AlgorithmResult['kind'], string[]> = {
  dijkstra: [
    'dist[s] ← 0; dist của mọi đỉnh khác ← ∞',
    'Đưa s vào hàng đợi ưu tiên Q',
    'Trong khi Q chưa rỗng:',
    '    Lấy ra u có dist nhỏ nhất trong Q',
    '    Nếu u đã chốt rồi thì bỏ qua',
    '    Chốt dist[u]; nếu u là đỉnh đích thì dừng',
    '    Với mỗi cạnh u → v có trọng số w:',
    '        Nếu dist[u] + w < dist[v]:',
    '            dist[v] ← dist[u] + w; prev[v] ← cạnh u → v',
    '            Đưa v vào Q',
  ],
  'max-flow': [
    'Luồng trên mọi cạnh ← 0',
    'Lặp:',
    '    BFS trong đồ thị dư tìm đường ít cạnh nhất từ s tới t',
    '    Nếu không có đường thì dừng',
    '    δ ← khả năng dư nhỏ nhất trên đường',
    '    Tăng luồng δ dọc đường (đi ngược cạnh thì trả bớt luồng)',
    'Lát cắt hẹp nhất: S = các đỉnh lần BFS cuối tới được',
  ],
  'tarjan-scc': [
    'Với mỗi đỉnh v chưa thăm: DFS(v)',
    'DFS(u): num[u] ← low[u] ← bộ đếm++; đẩy u vào ngăn xếp',
    '    Với mỗi cạnh u → v:',
    '        Nếu v chưa thăm: DFS(v); low[u] ← min(low[u], low[v])',
    '        Nếu v còn trong ngăn xếp: low[u] ← min(low[u], num[v])',
    '    Nếu low[u] = num[u]:',
    '        Lấy khỏi ngăn xếp tới u: các đỉnh đó là một thành phần liên thông mạnh',
  ],
  'tarjan-bridges': [
    'Với mỗi đỉnh v chưa thăm: DFS(v)',
    'DFS(u): num[u] ← low[u] ← bộ đếm++',
    '    Với mỗi cạnh u – v, trừ cạnh vừa đi tới u:',
    '        Nếu v chưa thăm: DFS(v); low[u] ← min(low[u], low[v])',
    '            Nếu low[v] > num[u]: cạnh u – v là cầu',
    '            Nếu u không phải gốc và low[v] ≥ num[u]: u là khớp',
    '        Ngược lại: low[u] ← min(low[u], num[v])',
    'Gốc DFS là khớp nếu có từ 2 nhánh con trở lên',
  ],
}
