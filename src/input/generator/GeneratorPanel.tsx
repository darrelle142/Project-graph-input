// Cách nhập 2.6: sinh đồ thị mẫu theo loại và tham số, có seed để lặp lại được.
import { useState } from 'react'
import { generateGraph, GENERATORS, type GeneratorKind, type GeneratorParams } from '../../core/generators.ts'
import { useGraphStoreApi } from '../../store/hooks.ts'

const KINDS = Object.keys(GENERATORS) as GeneratorKind[]

function NumberField({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string
  value: number
  min: number
  max: number
  onChange: (v: number) => void
}) {
  return (
    <label className="field">
      {label}
      <input
        type="number"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </label>
  )
}

export function GeneratorPanel() {
  const api = useGraphStoreApi()
  const [p, setP] = useState<GeneratorParams>({
    kind: 'random',
    n: 8,
    m: 4,
    density: 0.3,
    directed: false,
    weighted: true,
    minWeight: 1,
    maxWeight: 9,
    seed: 2026,
  })
  const info = GENERATORS[p.kind]
  const set = (patch: Partial<GeneratorParams>) => setP((old) => ({ ...old, ...patch }))
  const nLabel = p.kind === 'grid' ? 'Số hàng' : p.kind === 'bipartite' ? 'Số đỉnh bên trái' : 'Số đỉnh'

  return (
    <form
      className="generator-panel"
      onSubmit={(e) => {
        e.preventDefault()
        api.getState().commit(generateGraph(p), 'generator', {
          keepPositions: false,
          action: `generate:${p.kind}`,
        })
      }}
    >
      <label className="field">
        Loại đồ thị
        <select value={p.kind} onChange={(e) => set({ kind: e.target.value as GeneratorKind })}>
          {KINDS.map((k) => (
            <option key={k} value={k}>
              {GENERATORS[k].name}
            </option>
          ))}
        </select>
      </label>

      <div className="field-row">
        <NumberField label={nLabel} value={p.n} min={1} max={info.maxN} onChange={(n) => set({ n })} />
        {info.usesM && (
          <NumberField
            label={info.usesM}
            value={p.m ?? 4}
            min={1}
            max={info.maxN}
            onChange={(m) => set({ m })}
          />
        )}
      </div>

      {info.usesDensity && (
        <label className="field">
          Mật độ cạnh: {Math.round((p.density ?? 0) * 100)}%
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={p.density}
            onChange={(e) => set({ density: Number(e.target.value) })}
          />
        </label>
      )}

      <div className="flags">
        <label className="switch">
          <input
            type="checkbox"
            checked={info.forcedDirected ? true : p.directed}
            disabled={info.forcedDirected}
            onChange={(e) => set({ directed: e.target.checked })}
          />
          Có hướng
        </label>
        <label className="switch">
          <input
            type="checkbox"
            checked={p.kind === 'flow-network' ? true : p.weighted}
            disabled={p.kind === 'flow-network'}
            onChange={(e) => set({ weighted: e.target.checked })}
          />
          Có trọng số
        </label>
      </div>

      {p.kind === 'bipartite' && p.directed && (
        <div>
          <label className="switch">
            <input
              type="checkbox"
              checked={p.leftToRight ?? true}
              onChange={(e) => set({ leftToRight: e.target.checked })}
            />
            Chỉ nối từ trái sang phải
          </label>
          <p className="hint">
            {(p.leftToRight ?? true)
              ? 'Dạng hay gặp trong bài ghép cặp và luồng. Bỏ chọn để có cạnh theo cả hai chiều.'
              : 'Mỗi cặp trái–phải có thể có cạnh theo cả hai chiều, mỗi chiều với xác suất bằng mật độ.'}
          </p>
        </div>
      )}

      {(p.weighted || p.kind === 'flow-network') && (
        <div className="field-row">
          <NumberField
            label="Trọng số nhỏ nhất"
            value={p.minWeight ?? 1}
            min={-99}
            max={999}
            onChange={(minWeight) => set({ minWeight })}
          />
          <NumberField
            label="Lớn nhất"
            value={p.maxWeight ?? 9}
            min={-99}
            max={999}
            onChange={(maxWeight) => set({ maxWeight })}
          />
        </div>
      )}

      <div className="field-row field-row--end">
        <NumberField
          label="Seed"
          value={p.seed ?? 1}
          min={0}
          max={2 ** 31}
          onChange={(seed) => set({ seed })}
        />
        <button
          type="button"
          className="secondary"
          onClick={() => set({ seed: Math.floor(Math.random() * 100000) })}
        >
          Đổi seed
        </button>
      </div>
      <p className="hint">Cùng loại, cùng tham số và cùng seed luôn cho ra cùng một đồ thị.</p>

      <button type="submit" className="primary">
        Tạo đồ thị
      </button>
    </form>
  )
}
