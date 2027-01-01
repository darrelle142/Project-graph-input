import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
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

/** Bảng chọn là popover, jsdom coi là ẩn. */
const pick = (name: string) => fireEvent.click(screen.getByText(name, { selector: '.menu-item strong' }))

describe('App', () => {
  it('bảng chọn có 6 cách nhập và 3 thuật toán, chọn thì mở cửa sổ, đóng được', async () => {
    render(<App />)
    const items = screen.getAllByRole('button', { hidden: true }).filter((b) => b.closest('[popover]'))
    expect(items).toHaveLength(9)
    expect(screen.queryByRole('complementary')).toBeNull()

    pick('Ma trận kề')
    pick('Tarjan')
    expect(screen.getByRole('complementary', { name: 'Ma trận kề' })).toBeInTheDocument()
    expect(screen.getByRole('complementary', { name: 'Tarjan' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Đóng cửa sổ Ma trận kề' }))
    fireEvent.click(screen.getByRole('button', { name: 'Đóng cửa sổ Tarjan' }))
    // Trượt ra xong mới gỡ khỏi trang.
    await waitFor(() => expect(screen.queryByRole('complementary')).toBeNull())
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
    pick('Vẽ')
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

describe('màn hình chào và thu phóng', () => {
  it('canvas trống: chọn đồ thị mẫu thì nạp đồ thị và mở đúng thuật toán', () => {
    render(<App />)
    for (const name of ['A', 'B', 'C', 'D', 'E']) {
      const node = screen.getByText(name, { selector: 'text' })
      fireEvent.pointerDown(node, { button: 0 })
      fireEvent.pointerUp(screen.getByRole('application'))
      fireEvent.keyDown(document.body, { key: 'Delete' })
    }
    const welcome = screen.getByRole('region', { name: 'Bắt đầu một đồ thị' })
    fireEvent.click(within(welcome).getByRole('button', { name: 'Luồng cực đại' }))
    expect(welcome).not.toBeInTheDocument()
    expect(screen.getByText('6 đỉnh, 8 cạnh, có hướng, có trọng số')).toBeInTheDocument()
    expect(screen.getByRole('complementary', { name: 'Luồng cực đại' })).toBeInTheDocument()
  })

  it('nút thu phóng đổi tỉ lệ, bấm vào số thì về 100%', () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Phóng to' }))
    fireEvent.click(screen.getByRole('button', { name: '125%' }))
    expect(screen.getByRole('button', { name: '100%' })).toBeInTheDocument()
    // Sửa đồ thị không được làm mất mức thu phóng.
    fireEvent.click(screen.getByRole('button', { name: 'Phóng to' }))
    fireEvent.keyDown(document.body, { key: 'n' })
    expect(screen.getByRole('button', { name: '125%' })).toBeInTheDocument()
  })
})
