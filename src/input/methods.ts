// Các cách nhập đồ thị, hiện trong bảng chọn của nút "Nhập đồ thị".
import type { MenuItem } from '../panel/TopbarMenu.tsx'

export type InputMethod = 'draw' | 'text' | 'matrix' | 'adjacency' | 'import' | 'generator'

export const INPUT_METHODS: MenuItem<InputMethod>[] = [
  { key: 'draw', name: 'Vẽ', desc: 'Thao tác chuột và phím tắt trên canvas' },
  { key: 'text', name: 'Văn bản', desc: 'Gõ danh sách cạnh, DOT hoặc JSON' },
  { key: 'matrix', name: 'Ma trận kề', desc: 'Điền trọng số vào bảng' },
  { key: 'adjacency', name: 'Danh sách kề', desc: 'Liệt kê các đỉnh kề của từng đỉnh' },
  { key: 'import', name: 'Import file', desc: 'Mở đồ thị từ file trên máy' },
  { key: 'generator', name: 'Sinh mẫu', desc: 'Tạo đồ thị ngẫu nhiên hoặc theo dạng có sẵn' },
]
