// Mục tiêu chặng 3: chọn thuật toán, nhập tham số (cả bằng cách bấm đỉnh trên canvas), chạy và xem kết quả.
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useShortcuts } from '../app/useShortcuts.ts'
import { parseEdgeList } from '../core/formats/edgeList.ts'
import { addNode } from '../core/operations.ts'
import { GraphCanvas } from '../input/canvas/GraphCanvas.tsx'
import { createGraphStore, type GraphStore } from '../store/graphStore.ts'
import { GraphStoreProvider } from '../store/GraphStoreProvider.tsx'
import { STEP_MS } from '../player/PlayerBar.tsx'
import { AlgorithmMenu } from './AlgorithmMenu.tsx'
import { AlgorithmWindow } from './AlgorithmWindow.tsx'
import { ResizeHandle } from './ResizeHandle.tsx'

afterEach(cleanup)

function Shortcuts({ store }: { store: GraphStore }) {
  useShortcuts(store)
  return null
}

function setup(text: string, canvas = false) {
  const store = createGraphStore({ initial: parseEdgeList(text).graph })
  store.getState().setAlgorithm('dijkstra')
  render(
    <GraphStoreProvider store={store}>
      <Shortcuts store={store} />
      {canvas && <GraphCanvas />}
      <AlgorithmMenu />
      <AlgorithmWindow onResize={() => {}} />
    </GraphStoreProvider>,
  )
  return store
}

/** Bảng chọn là popover; jsdom không có popover nên tìm cả phần tử ẩn. */
const pick = (name: RegExp) =>
  fireEvent.click(
    screen.getAllByRole('button', { name, hidden: true }).find((b) => b.className === 'algo-card')!,
  )
const openTab = (name: string) => {
  fireEvent.click(screen.getByRole('tab', { name }))
  return screen.getByRole('tabpanel', { name })
}
const result = () => screen.findByRole('region', { name: 'Kết quả' })

describe('cửa sổ thuật toán', () => {
  it('Dijkstra: chọn đích, chạy, xem đường ngắn nhất và bảng khoảng cách', async () => {
    const store = setup('A B 4\nA C 1\nC B 2\nB D 5')
    fireEvent.change(screen.getByLabelText(/Đỉnh đích/), { target: { value: 'n4' } })
    fireEvent.click(screen.getByRole('button', { name: 'Chạy Dijkstra' }))
    const region = await result()
    expect(within(region).getByText('A → C → B → D')).toBeInTheDocument()
    const dist = within(openTab('Mảng dist')).getByRole('table')
    expect(within(dist).getByRole('row', { name: /^D 8 B/ })).toBeInTheDocument()
    expect(store.getState().run?.events.length).toBeGreaterThan(10)

    // Sửa đồ thị thì kết quả bị đánh dấu là cũ.
    act(() => store.getState().commit((g) => addNode(g), 'canvas'))
    expect(screen.getByText(/đã đổi sau lần chạy này/)).toBeInTheDocument()
  })

  it('luồng cực đại: chặn khi đồ thị vô hướng, chạy được khi có hướng', async () => {
    const store = setup('s a 3\na t 2\ns t 1')
    pick(/Luồng cực đại/)
    expect(screen.getByText(/có hướng/, { selector: '.issue' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Chạy Luồng cực đại' })).toBeDisabled()

    act(() => store.getState().commit((g) => ({ ...g, directed: true }), 'toolbar'))
    expect(screen.getByLabelText('Đỉnh phát (s)')).toHaveValue('n1')
    expect(screen.getByLabelText('Đỉnh thu (t)')).toHaveValue('n3')
    fireEvent.click(screen.getByRole('button', { name: 'Chạy Luồng cực đại' }))
    const region = await result()
    expect(within(region).getByText('3', { selector: 'strong' })).toBeInTheDocument()
    expect(within(openTab('Luồng')).getAllByText('cắt').length).toBeGreaterThan(0)
  })

  it('Tarjan tự chọn cầu và khớp cho đồ thị vô hướng, SCC khi chọn có hướng', async () => {
    const store = setup('A B\nB C\nC A\nC D')
    pick(/Tarjan/)
    fireEvent.click(screen.getByRole('button', { name: 'Chạy Tarjan' }))
    await result()
    expect(within(openTab('Cầu và khớp')).getByText('C–D')).toBeInTheDocument()
    expect(store.getState().run?.result.kind).toBe('tarjan-bridges')

    act(() => store.getState().commit((g) => ({ ...g, directed: true }), 'toolbar'))
    fireEvent.change(screen.getByLabelText('Tìm gì'), { target: { value: 'scc' } })
    fireEvent.click(screen.getByRole('button', { name: 'Chạy Tarjan' }))
    expect(await screen.findByText(/thành phần liên thông mạnh/)).toBeInTheDocument()
    // Tab "Cầu và khớp" không còn nên quay về mã giả.
    expect(screen.getByRole('tab', { name: 'Mã giả' })).toHaveAttribute('aria-selected', 'true')
    const table = within(openTab('num và low')).getByRole('table')
    expect(within(table).getByRole('row', { name: 'C 2 0' })).toBeInTheDocument()
    expect(store.getState().run?.result.kind).toBe('tarjan-scc')
  })

  it('mỗi thuật toán có tab riêng; mã giả xem được trước khi chạy; đóng cửa sổ', () => {
    const store = setup('A B 1')
    const tabs = () => screen.getAllByRole('tab').map((t) => t.textContent)
    expect(tabs()).toEqual(['Mã giả', 'Mảng dist', 'Hàng đợi'])
    expect(screen.getByText(/Đưa s vào hàng đợi/)).toBeInTheDocument()
    expect(within(openTab('Mảng dist')).getByText(/Bấm Chạy/)).toBeInTheDocument()
    pick(/Luồng cực đại/)
    expect(tabs()).toEqual(['Mã giả', 'Luồng', 'Đường tăng luồng'])
    pick(/Tarjan/)
    expect(tabs()).toEqual(['Mã giả', 'num và low', 'Cầu và khớp'])
    fireEvent.click(screen.getByRole('button', { name: 'Đóng cửa sổ thuật toán' }))
    expect(store.getState().algorithmOpen).toBe(false)
  })

  it('đổi kích thước bằng phím mũi tên và bằng cách kéo, không nhỏ hơn mức tối thiểu', () => {
    const onResize = vi.fn()
    render(<ResizeHandle axis="x" onResize={onResize} />)
    const handle = screen.getByRole('separator', { name: 'Đổi chiều rộng' })
    handle.setPointerCapture = vi.fn()
    handle.parentElement!.getBoundingClientRect = () => ({ width: 360, height: 500 }) as DOMRect
    fireEvent.keyDown(handle, { key: 'ArrowLeft' })
    expect(onResize).toHaveBeenLastCalledWith({ w: 384 })
    fireEvent.pointerDown(handle, { clientX: 500, clientY: 0, pointerId: 1 })
    fireEvent.pointerMove(handle, { clientX: 440, clientY: 0, pointerId: 1 })
    expect(onResize).toHaveBeenLastCalledWith({ w: 420 })
    fireEvent.pointerMove(handle, { clientX: 900, clientY: 0, pointerId: 1 })
    expect(onResize).toHaveBeenLastCalledWith({ w: 280 })
  })

  it('chọn đỉnh nguồn bằng cách bấm trên canvas; Esc hủy chế độ chọn', () => {
    const store = setup('A B 1\nB C 1', true)
    const pick = screen.getAllByRole('button', { name: 'Chọn trên canvas' })[0]
    fireEvent.click(pick)
    expect(screen.getByRole('button', { name: 'Đang chờ bấm đỉnh' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText(/Bấm vào một đỉnh để chọn làm đỉnh nguồn/)).toBeInTheDocument()

    const nodeC = screen.getByText('C', { selector: 'text' }).closest('g')!
    fireEvent.pointerDown(nodeC, { button: 0, pointerId: 1 })
    expect(store.getState().params.dijkstra.source).toBe('n3')
    expect(store.getState().picking).toBeNull()
    expect(screen.getByLabelText('Đỉnh nguồn')).toHaveValue('n3')
    expect(screen.getByText('nguồn', { selector: '.node-tag' })).toBeInTheDocument()

    fireEvent.click(screen.getAllByRole('button', { name: 'Chọn trên canvas' })[0])
    act(() => void fireEvent.keyDown(window, { key: 'Escape' }))
    expect(store.getState().picking).toBeNull()
  })
})

describe('trình phát từng bước', () => {
  it('mở từ kết quả, tua bằng nút và phím, tô mã giả và canvas, đóng lại', async () => {
    const store = setup('A B 4\nA C 1\nC B 2', true)
    fireEvent.click(screen.getByRole('button', { name: 'Chạy Dijkstra' }))
    const region = await result()
    fireEvent.click(within(region).getByRole('button', { name: /Xem từng bước/ }))
    const bar = screen.getByRole('region', { name: 'Trình phát từng bước' })
    fireEvent.click(within(bar).getByRole('button', { name: 'Tạm dừng' }))
    expect(within(bar).getByText(/Chưa chạy bước nào/)).toBeInTheDocument()

    fireEvent.click(within(bar).getByRole('button', { name: 'Tới một bước' }))
    expect(within(bar).getByText(/Bắt đầu từ A/)).toBeInTheDocument()
    const panel = screen.getByRole('tabpanel', { name: 'Mã giả' })
    expect(within(panel).getByText(/Đưa s vào hàng đợi/)).toHaveAttribute('aria-current', 'step')

    act(() => void fireEvent.keyDown(window, { key: 'ArrowRight' }))
    expect(within(bar).getByText(/Chốt A/)).toBeInTheDocument()
    expect(screen.getByText('A', { selector: 'text' }).closest('g')).toHaveClass('is-settled')
    expect(screen.getAllByText('0', { selector: '.node-badge' })).toHaveLength(1)

    act(() => void fireEvent.keyDown(window, { key: 'ArrowLeft' }))
    expect(store.getState().player?.step).toBe(1)
    // Vừa bấm vào thanh tua thì phím Space vẫn phải phát được.
    fireEvent.keyDown(within(bar).getByLabelText('Tua tới bước'), { key: ' ' })
    expect(store.getState().player?.playing).toBe(true)

    fireEvent.change(within(bar).getByLabelText('Tua tới bước'), { target: { value: '999' } })
    expect(within(bar).getByText(/Xong: tới được 3\/3 đỉnh/)).toBeInTheDocument()
    fireEvent.change(within(bar).getByLabelText('Tốc độ phát'), { target: { value: '4' } })
    expect(store.getState().speed).toBe(4)

    fireEvent.click(within(bar).getByRole('button', { name: 'Đóng trình phát' }))
    expect(screen.queryByRole('region', { name: 'Trình phát từng bước' })).toBeNull()
    expect(screen.getByText(/Bấm đúp vào chỗ trống/)).toBeInTheDocument()
  })

  it('luồng cực đại: có khung đồ thị dư, bật/tắt được, và có chú thích màu', async () => {
    setup('# directed\ns a 3\na t 2', true)
    pick(/Luồng cực đại/)
    fireEvent.click(screen.getByRole('button', { name: 'Chạy Luồng cực đại' }))
    fireEvent.click(within(await result()).getByRole('button', { name: /Xem từng bước/ }))
    const residual = () => screen.queryByRole('region', { name: 'Đồ thị dư' })
    expect(residual()!.querySelectorAll('.edge')).toHaveLength(2)

    fireEvent.change(screen.getByLabelText('Tua tới bước'), { target: { value: '999' } })
    // s→a còn 1, a→s trả bớt 2, a→t đầy nên biến mất, t→a trả bớt 2.
    expect(residual()!.querySelectorAll('.is-backward')).toHaveLength(2)
    expect(residual()!.querySelectorAll('.is-forward')).toHaveLength(1)
    expect(
      within(screen.getByRole('list', { name: 'Chú thích màu' })).getByText('Lát cắt'),
    ).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Ẩn đồ thị dư' }))
    expect(residual()).toBeNull()
  })

  it('đang phát thì tự sang bước tiếp theo', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    try {
      const store = setup('A B 4\nA C 1\nC B 2', true)
      fireEvent.click(screen.getByRole('button', { name: 'Chạy Dijkstra' }))
      fireEvent.click(within(await result()).getByRole('button', { name: /Xem từng bước/ }))
      await act(() => vi.advanceTimersByTimeAsync(STEP_MS * 2 + 10))
      expect(store.getState().player?.step).toBe(2)
    } finally {
      vi.useRealTimers()
    }
  })
})
