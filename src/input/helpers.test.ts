import { Text } from '@codemirror/state'
import { describe, expect, it } from 'vitest'
import { parseNeighborInput } from './adjacency/parseNeighbors.ts'
import { issueToDiagnostic } from './text/diagnostics.ts'

describe('issueToDiagnostic', () => {
  const doc = Text.of(['A B 5', 'B C xyz', ''])

  it('gạch chân đúng token bị lỗi', () => {
    const d = issueToDiagnostic(doc, {
      severity: 'error',
      line: 2,
      column: 5,
      message: 'Sai',
      hint: 'Sửa đi',
    })
    expect(doc.sliceString(d.from, d.to)).toBe('xyz')
    expect(d.message).toBe('Sai. Sửa đi')
  })

  it('dòng vượt quá cuối văn bản thì trỏ vào cuối', () => {
    const d = issueToDiagnostic(doc, { severity: 'warning', line: 9, column: 1, message: 'Thiếu' })
    expect([d.from, d.to]).toEqual([doc.length, doc.length])
    expect(d.severity).toBe('warning')
  })

  it('cột ở khoảng trắng vẫn có vùng dài 1 ký tự', () => {
    const d = issueToDiagnostic(doc, { severity: 'error', line: 1, column: 2, message: 'x' })
    expect(d.to - d.from).toBe(1)
  })
})

describe('parseNeighborInput', () => {
  it.each([
    ['C', [{ label: 'C' }]],
    ['C 5', [{ label: 'C', weight: 5 }]],
    ['C(2.5)', [{ label: 'C', weight: 2.5 }]],
    ['C( 3 )', [{ label: 'C', weight: 3 }]],
    ['C:4, D, E 1', [{ label: 'C', weight: 4 }, { label: 'D' }, { label: 'E', weight: 1 }]],
    ['  ', []],
  ])('%j', (text, items) => expect(parseNeighborInput(text)).toEqual({ items }))

  it('báo lỗi rõ ràng', () => {
    expect(parseNeighborInput('C x').error).toBe('Trọng số "x" không phải là số')
    expect(parseNeighborInput('C 1 2').error).toMatch('Không hiểu')
    expect(parseNeighborInput('C()').error).toBe('Trọng số "" không phải là số')
    expect(parseNeighborInput('#').error).toMatch('"#"')
  })
})
