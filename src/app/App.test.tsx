import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { resetApiState } from '../api/client.ts'
import App from './App.tsx'

// jsdom chưa có Blob.stream() nên không nén được link #g=...; phần nén đã có test riêng trong store.test.ts.
vi.mock('../store/persistence.ts', async (original) => ({
  ...(await original<typeof import('../store/persistence.ts')>()),
  shareUrl: async (_g: unknown, base: string) => `${base}#g=nen`,
}))

beforeEach(() => {
  localStorage.clear()
  resetApiState()
})
afterEach(() => vi.unstubAllGlobals())

describe('App', () => {
  it('hiện 6 cách nhập và 3 thuật toán', () => {
    render(<App />)
    expect(screen.getAllByRole('tab')).toHaveLength(6)
    expect(screen.getByText('Dijkstra')).toBeInTheDocument()
    expect(screen.getByText('Luồng cực đại')).toBeInTheDocument()
    expect(screen.getByText('Tarjan')).toBeInTheDocument()
  })

  it('chuyển tab cách nhập', () => {
    render(<App />)
    const tab = screen.getByRole('tab', { name: 'Ma trận kề' })
    fireEvent.click(tab)
    expect(tab).toHaveAttribute('aria-selected', 'true')
  })

  it('không có server: báo trạng thái, nút Chia sẻ vẫn sao chép được link dài', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    render(<App />)
    expect(await screen.findByText('Không có server, chạy trên máy')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Chia sẻ' }))
    expect(
      await screen.findByText('Không có server: đã sao chép liên kết chứa cả đồ thị'),
    ).toBeInTheDocument()
    expect(writeText.mock.calls[0][0]).toMatch(/#g=/)
  })

  it('thanh trạng thái lấy từ đồ thị mẫu', () => {
    render(<App />)
    expect(screen.getByText('5 đỉnh, 6 cạnh, vô hướng, có trọng số')).toBeInTheDocument()
  })
})

describe('canvas và phím tắt', () => {
  it('N thêm đỉnh, Ctrl+Z hoàn tác, Ctrl+Y làm lại', () => {
    render(<App />)
    act(() => void fireEvent.keyDown(window, { key: 'n' }))
    expect(screen.getByText(/^6 đỉnh/)).toBeInTheDocument()
    act(() => void fireEvent.keyDown(window, { key: 'z', ctrlKey: true }))
    expect(screen.getByText(/^5 đỉnh/)).toBeInTheDocument()
    act(() => void fireEvent.keyDown(window, { key: 'y', ctrlKey: true }))
    expect(screen.getByText(/^6 đỉnh/)).toBeInTheDocument()
  })

  it('bấm đúp vào giấy thêm đỉnh; công tắc "Có hướng" đổi đồ thị', () => {
    render(<App />)
    fireEvent.doubleClick(screen.getByRole('application'))
    expect(screen.getByText(/^6 đỉnh/)).toBeInTheDocument()
    fireEvent.click(screen.getByLabelText('Có hướng'))
    expect(screen.getByText(/có hướng, có trọng số$/)).toBeInTheDocument()
  })

  it('E bật chế độ nối cạnh, Escape quay lại', () => {
    render(<App />)
    const connect = screen.getByRole('button', { name: /Nối cạnh/ })
    act(() => void fireEvent.keyDown(window, { key: 'e' }))
    expect(connect).toHaveAttribute('aria-pressed', 'true')
    act(() => void fireEvent.keyDown(window, { key: 'Escape' }))
    expect(connect).toHaveAttribute('aria-pressed', 'false')
  })

  it('bấm đúp vào đỉnh để đổi tên, báo lỗi khi tên sai', () => {
    render(<App />)
    fireEvent.doubleClick(screen.getByText('A', { selector: 'text' }))
    const input = screen.getByLabelText('Tên đỉnh')
    fireEvent.change(input, { target: { value: 'S T' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(screen.getByRole('alert')).toHaveTextContent('khoảng trắng')
    fireEvent.change(input, { target: { value: 'S' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(screen.getByText('S', { selector: 'text' })).toBeInTheDocument()
  })

  it('bấm đúp vào đỉnh khi svg đang giữ con trỏ vẫn mở ô sửa tên, không thêm đỉnh', () => {
    render(<App />)
    // Trên trình duyệt thật, pointer capture khiến dblclick rơi vào svg chứ không vào đỉnh.
    const circle = screen.getByText('B', { selector: 'text' }).previousElementSibling!
    fireEvent.doubleClick(screen.getByRole('application'), {
      clientX: Number(circle.getAttribute('cx')) + 5,
      clientY: Number(circle.getAttribute('cy')) - 5,
    })
    expect(screen.getByLabelText('Tên đỉnh')).toHaveValue('B')
    expect(screen.getByText(/^5 đỉnh/)).toBeInTheDocument()
  })
})
