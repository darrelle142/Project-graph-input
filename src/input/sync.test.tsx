// Kiểm tra mục tiêu của chặng 2: sửa ở một cách nhập thì các cách khác đổi theo.
import { EditorView } from '@codemirror/view'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it } from 'vitest'
import { canonicalize } from '../core/canonical.ts'
import { parseEdgeList } from '../core/formats/edgeList.ts'
import { addEdge } from '../core/operations.ts'
import { createGraphStore } from '../store/graphStore.ts'
import { GraphStoreProvider } from '../store/GraphStoreProvider.tsx'
import { AdjacencyEditor } from './adjacency/AdjacencyEditor.tsx'
import { GeneratorPanel } from './generator/GeneratorPanel.tsx'
import { ImportPanel } from './import/ImportPanel.tsx'
import { MatrixEditor } from './matrix/MatrixEditor.tsx'
import TextEditor from './text/TextEditor.tsx'

function setup(ui: ReactNode, text = 'A B 4\nB C 1') {
  const store = createGraphStore({ initial: parseEdgeList(text).graph })
  const utils = render(<GraphStoreProvider store={store}>{ui}</GraphStoreProvider>)
  const edges = () => canonicalize(store.getState().history.present).edges
  return { store, edges, ...utils }
}

describe('ma trận kề', () => {
  it('gõ vào ô thì thêm/sửa/xóa cạnh; ô đối xứng đổi theo', () => {
    const { store, edges } = setup(<MatrixEditor />)
    const ac = screen.getByLabelText('Cạnh A tới C')
    fireEvent.change(ac, { target: { value: '7' } })
    fireEvent.blur(ac)
    expect(edges()).toContain('A--C w=7')
    expect(screen.getByLabelText('Cạnh C tới A')).toHaveValue('7')
    expect(store.getState().lastEdit.source).toBe('matrix')

    const ab = screen.getByLabelText('Cạnh A tới B')
    fireEvent.change(ab, { target: { value: '2,5' } })
    fireEvent.blur(ab)
    expect(edges()).toContain('A--B w=2.5')

    fireEvent.change(screen.getByLabelText('Cạnh B tới A'), { target: { value: '0' } })
    fireEvent.blur(screen.getByLabelText('Cạnh B tới A'))
    expect(edges()).not.toContain('A--B w=2.5')
  })

  it('báo lỗi khi ô không phải số', () => {
    const { edges } = setup(<MatrixEditor />)
    const cell = screen.getByLabelText('Cạnh A tới C')
    fireEvent.change(cell, { target: { value: 'abc' } })
    fireEvent.blur(cell)
    expect(screen.getByRole('alert')).toHaveTextContent('không phải là số')
    expect(edges()).toHaveLength(2)
  })

  it('đồ thị không trọng số: bấm ô để bật/tắt; sửa từ nơi khác thì bảng cập nhật', () => {
    const { store } = setup(<MatrixEditor />, '# directed\nA B\nB C')
    const ca = screen.getByLabelText('Cạnh C tới A')
    expect(ca).toHaveAttribute('aria-pressed', 'false')
    fireEvent.click(ca)
    expect(ca).toHaveAttribute('aria-pressed', 'true')
    // Có hướng: ô ngược chiều không đổi.
    expect(screen.getByLabelText('Cạnh A tới C')).toHaveAttribute('aria-pressed', 'false')
    act(() => {
      store.getState().commit((g) => addEdge(g, g.nodes[0].id, g.nodes[2].id), 'canvas')
    })
    expect(screen.getByLabelText('Cạnh A tới C')).toHaveAttribute('aria-pressed', 'true')
  })

  it('cạnh trùng: ô được đánh dấu số cạnh, có thông báo', () => {
    setup(<MatrixEditor />, 'A B 4\nB A 1\nA B 6\nB C 1')
    const ab = screen.getByLabelText('Cạnh A tới B, 3 cạnh trùng')
    expect(ab).toHaveValue('4')
    expect(ab).toHaveAttribute('title', expect.stringContaining('4, 1, 6'))
    expect(screen.getByLabelText('Cạnh B tới A, 3 cạnh trùng')).toBeInTheDocument()
    expect(screen.getAllByText('×3')).toHaveLength(2)
    expect(screen.getByText(/Có 1 cặp đỉnh nối bằng nhiều cạnh trùng/)).toBeInTheDocument()
  })

  it('di chuyển giữa các ô bằng phím mũi tên', () => {
    setup(<MatrixEditor />)
    const start = screen.getByLabelText('Cạnh A tới A')
    start.focus()
    fireEvent.keyDown(start, { key: 'ArrowDown' })
    expect(screen.getByLabelText('Cạnh B tới A')).toHaveFocus()
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' })
    expect(screen.getByLabelText('Cạnh B tới B')).toHaveFocus()
  })
})

describe('danh sách kề', () => {
  it('thêm nhiều đỉnh kề, tự tạo đỉnh mới, xóa cạnh', () => {
    const { store, edges } = setup(<AdjacencyEditor />)
    const input = screen.getByLabelText('Thêm đỉnh kề cho A')
    fireEvent.change(input, { target: { value: 'C 3, D(7)' } })
    expect(screen.getByText('Nhấn Enter để tạo đỉnh mới: D')).toBeInTheDocument()
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(edges()).toEqual(['A--B w=4', 'A--C w=3', 'A--D w=7', 'B--C w=1'])
    expect(input).toHaveValue('')
    // Vô hướng: cạnh A–D hiện cả ở dòng của D.
    fireEvent.click(screen.getByRole('button', { name: 'Xóa cạnh D–A' }))
    expect(edges()).not.toContain('A--D w=7')
    expect(store.getState().lastEdit.source).toBe('adjacency')
  })

  it('báo lỗi khi gõ sai, sửa trọng số trên chip', () => {
    const { edges } = setup(<AdjacencyEditor />)
    const input = screen.getByLabelText('Thêm đỉnh kề cho B')
    fireEvent.change(input, { target: { value: 'C x' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(screen.getByRole('alert')).toHaveTextContent('Trọng số "x" không phải là số')
    const weight = screen.getAllByLabelText('Trọng số cạnh A–B')[0]
    fireEvent.change(weight, { target: { value: '9' } })
    fireEvent.blur(weight)
    expect(edges()).toContain('A--B w=9')
  })

  it('thêm đỉnh mới theo tên, không cho trùng', () => {
    const { store } = setup(<AdjacencyEditor />)
    const name = screen.getByLabelText('Tên đỉnh mới')
    fireEvent.change(name, { target: { value: 'A' } })
    fireEvent.keyDown(name, { key: 'Enter' })
    expect(screen.getByRole('alert')).toHaveTextContent('đã có')
    fireEvent.change(name, { target: { value: 'Z' } })
    fireEvent.keyDown(name, { key: 'Enter' })
    expect(store.getState().history.present.nodes.map((n) => n.label)).toContain('Z')
  })
})

describe('import và sinh mẫu', () => {
  it('dán văn bản, tự nhận diện, thay đồ thị', () => {
    const { store, edges } = setup(<ImportPanel />)
    fireEvent.change(screen.getByLabelText('Hoặc dán nội dung'), { target: { value: '3 2\n1 2 5\n2 3 6' } })
    expect(
      screen.getByRole('option', { name: /Tự nhận diện \(Định dạng thi lập trình\)/ }),
    ).toBeInTheDocument()
    expect(screen.getByText('3 đỉnh, 2 cạnh, vô hướng, có trọng số')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Thay bằng đồ thị này' }))
    expect(edges()).toEqual(['1--2 w=5', '2--3 w=6'])
    expect(store.getState().lastEdit.source).toBe('import')
  })

  it('không cho dùng đồ thị còn lỗi', () => {
    setup(<ImportPanel />)
    fireEvent.change(screen.getByLabelText('Hoặc dán nội dung'), { target: { value: 'A B x' } })
    expect(screen.getByRole('button', { name: 'Thay bằng đồ thị này' })).toBeDisabled()
    expect(screen.getByText(/Sửa 1 lỗi/)).toBeInTheDocument()
  })

  it('sinh đồ thị theo tham số', () => {
    const { store } = setup(<GeneratorPanel />)
    fireEvent.change(screen.getByLabelText('Loại đồ thị'), { target: { value: 'cycle' } })
    fireEvent.change(screen.getByLabelText('Số đỉnh'), { target: { value: '7' } })
    fireEvent.click(screen.getByRole('button', { name: 'Tạo đồ thị' }))
    const g = store.getState().history.present
    expect([g.nodes.length, g.edges.length]).toEqual([7, 7])
    expect(store.getState().lastEdit.source).toBe('generator')
  })
})

describe('văn bản (CodeMirror)', () => {
  const content = () => document.querySelector('.cm-content')!.textContent
  const view = () => EditorView.findFromDOM(document.querySelector('.cm-editor') as HTMLElement)!

  it('hiện đồ thị dưới dạng văn bản và đổi theo khi sửa ở nơi khác', () => {
    const { store } = setup(<TextEditor />)
    expect(content()).toContain('A B 4')
    act(() => {
      store.getState().commit((g) => addEdge(g, g.nodes[0].id, g.nodes[2].id, { weight: 8 }), 'matrix')
    })
    expect(content()).toContain('A C 8')
  })

  it('gõ văn bản thì đồ thị đổi theo, lỗi hiện kèm dòng và cột', async () => {
    const { edges } = setup(<TextEditor />)
    const v = view()
    act(() => v.dispatch({ changes: { from: v.state.doc.length, insert: 'C D 6\nD E x\n' } }))
    await waitFor(() => expect(edges()).toContain('C--D w=6'))
    expect(screen.getByRole('button', { name: /Dòng 5, cột 5: "x" không phải là số/ })).toBeInTheDocument()
    // Văn bản người dùng đang gõ không bị ghi đè sau khi đồ thị cập nhật.
    expect(content()).toContain('D E x')
  })

  it('JSON sai cú pháp thì giữ nguyên đồ thị', async () => {
    const { edges } = setup(<TextEditor />)
    fireEvent.change(screen.getByLabelText('Định dạng'), { target: { value: 'json' } })
    expect(content()).toContain('"format": "graph-input-lab"')
    const v = view()
    act(() => v.dispatch({ changes: { from: 0, insert: '}' } }))
    await waitFor(() => expect(screen.getByRole('button', { name: /JSON sai cú pháp/ })).toBeInTheDocument())
    expect(edges()).toEqual(['A--B w=4', 'B--C w=1'])
  })
})
