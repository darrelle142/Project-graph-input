import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import App from './App.tsx'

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
})

describe('App + core', () => {
  it('thanh trạng thái lấy từ đồ thị mẫu đã qua parser', () => {
    render(<App />)
    expect(screen.getByText('5 đỉnh, 6 cạnh, vô hướng, có trọng số')).toBeInTheDocument()
  })
})
