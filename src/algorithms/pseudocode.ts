// Mã giả của từng thuật toán. Để riêng khỏi mã thuật toán vì cửa sổ thuật toán cần hiện nó trước khi chạy.
import type { AlgorithmResult } from './registry.ts'

/**
 * Sự kiện `line` trong trace trỏ tới các dòng này, đánh số từ 1.
 * Mỗi dòng tối đa 40 ký tự để vừa cửa sổ ở kích thước mặc định.
 */
export const PSEUDOCODE: Record<AlgorithmResult['kind'], string[]> = {
  dijkstra: [
    'dist[s] ← 0; dist của đỉnh khác ← ∞',
    'Đưa s vào hàng đợi ưu tiên Q',
    'Trong khi Q chưa rỗng:',
    '  Lấy ra u có dist nhỏ nhất trong Q',
    '  Nếu u đã chốt rồi thì bỏ qua',
    '  Chốt dist[u]; dừng nếu u là đích',
    '  Với mỗi cạnh u → v có trọng số w:',
    '    Nếu dist[u] + w < dist[v]:',
    '      dist[v] ← dist[u] + w; prev[v] ← u',
    '      Đưa v vào Q',
  ],
  'max-flow': [
    'Luồng trên mọi cạnh ← 0',
    'Lặp:',
    '  BFS trên đồ thị dư tìm đường s → t',
    '  Nếu không có đường thì dừng',
    '  δ ← khả năng dư nhỏ nhất trên đường',
    '  Cộng δ dọc đường (cung ngược thì trừ)',
    'Lát cắt: S = các đỉnh BFS cuối tới được',
  ],
  'tarjan-scc': [
    'Với mỗi đỉnh v chưa thăm: DFS(v)',
    'DFS(u): đẩy u vào ngăn xếp',
    '  num[u] ← low[u] ← bộ đếm++',
    '  Với mỗi cạnh u → v:',
    '    Nếu v chưa thăm: DFS(v), rồi',
    '      low[u] ← min(low[u], low[v])',
    '    Ngược lại, nếu v trong ngăn xếp:',
    '      low[u] ← min(low[u], num[v])',
    '  Nếu low[u] = num[u]:',
    '    Lấy các đỉnh khỏi ngăn xếp tới u',
    '    → một thành phần liên thông mạnh',
  ],
  'tarjan-bridges': [
    'Với mỗi đỉnh v chưa thăm: DFS(v)',
    'DFS(u): num[u] ← low[u] ← bộ đếm++',
    '  Với mỗi cạnh u – v (trừ cạnh tới u):',
    '    Nếu v chưa thăm: DFS(v), rồi',
    '      low[u] ← min(low[u], low[v])',
    '      Nếu low[v] > num[u]: u – v là cầu',
    '      Nếu u khác gốc và low[v] ≥ num[u]:',
    '        u là khớp',
    '    Ngược lại:',
    '      low[u] ← min(low[u], num[v])',
    'Gốc có từ 2 nhánh con trở lên là khớp',
  ],
}
