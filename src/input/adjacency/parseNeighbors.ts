import { labelProblem } from '../../core/operations.ts'

export interface NeighborItem {
  label: string
  weight?: number
}

const ITEM = /^([^\s(),:]+)\s*(?:\(\s*([^)]*?)\s*\)|[\s:]\s*(\S+))?$/u

/**
 * Đọc ô "thêm đỉnh kề": `C`, `C 5`, `C(5)`, `C:5`, nhiều mục cách nhau bằng dấu phẩy.
 * Trả về lỗi đầu tiên gặp phải, viết cho người dùng.
 */
export function parseNeighborInput(text: string): { items: NeighborItem[]; error?: string } {
  const parts = text
    .split(/[,;]/)
    .map((p) => p.trim())
    .filter(Boolean)
  const items: NeighborItem[] = []
  for (const part of parts) {
    const m = ITEM.exec(part)
    if (!m) return { items: [], error: `Không hiểu "${part}". Ví dụ: C, C 5 hoặc C(5)` }
    const problem = labelProblem(m[1])
    if (problem) return { items: [], error: problem }
    const raw = m[2] ?? m[3]
    if (raw === undefined) {
      items.push({ label: m[1] })
      continue
    }
    const weight = Number(raw.replace(',', '.'))
    if (raw === '' || !Number.isFinite(weight))
      return { items: [], error: `Trọng số "${raw}" không phải là số` }
    items.push({ label: m[1], weight })
  }
  return { items }
}
