// Thanh điều khiển trình phát, nằm dưới canvas: lời giải thích của bước hiện tại và timeline.
import { useEffect, type ReactNode } from 'react'
import { useGraphStore, useGraphStoreApi } from '../store/hooks.ts'
import { Icon } from '../ui/Icon.tsx'
import { Legend } from './Legend.tsx'
import { usePlayerFrame } from './usePlayerFrame.ts'

/** Thời gian một bước ở tốc độ 1×. */
export const STEP_MS = 900
const SPEEDS = [0.25, 0.5, 1, 2, 4]

/** `children`: nút riêng của thuật toán, ví dụ bật/tắt đồ thị dư. */
export function PlayerBar({ children }: { children?: ReactNode }) {
  const api = useGraphStoreApi()
  const speed = useGraphStore((s) => s.speed)
  const view = usePlayerFrame()
  const playing = view?.player.playing

  useEffect(() => {
    if (!playing) return
    const timer = setInterval(() => {
      const s = api.getState()
      if (s.player) s.setStep(s.player.step + 1, true)
    }, STEP_MS / speed)
    return () => clearInterval(timer)
  }, [api, playing, speed])

  if (!view) return null
  const { run, player, total, frame } = view
  const s = api.getState()

  return (
    <section className="player-bar" aria-label="Trình phát từng bước">
      <p className="player-note" aria-live="polite">
        {frame.state.note ?? 'Chưa chạy bước nào. Bấm Phát để bắt đầu.'}
      </p>
      <div className="player-controls">
        <button
          type="button"
          className="icon-button"
          aria-label="Lùi một bước"
          title="Lùi một bước (←)"
          disabled={player.step === 0}
          onClick={() => s.setStep(player.step - 1)}
        >
          <Icon name="prev" />
        </button>
        <button
          type="button"
          className="icon-button player-play"
          aria-label={playing ? 'Tạm dừng' : 'Phát'}
          title={playing ? 'Tạm dừng (Space)' : 'Phát (Space)'}
          onClick={() => s.setPlaying(!playing)}
        >
          <Icon name={playing ? 'pause' : 'play'} />
        </button>
        <button
          type="button"
          className="icon-button"
          aria-label="Tới một bước"
          title="Tới một bước (→)"
          disabled={player.step === total}
          onClick={() => s.setStep(player.step + 1)}
        >
          <Icon name="next" />
        </button>
        <input
          type="range"
          className="player-timeline"
          aria-label="Tua tới bước"
          min={0}
          max={total}
          value={player.step}
          onChange={(e) => s.setStep(Number(e.target.value))}
        />
        <span className="player-count">
          Bước {player.step}/{total}
        </span>
        <select aria-label="Tốc độ phát" value={speed} onChange={(e) => s.setSpeed(Number(e.target.value))}>
          {SPEEDS.map((v) => (
            <option key={v} value={v}>
              {String(v).replace('.', ',')}×
            </option>
          ))}
        </select>
        {children}
        <button type="button" className="icon-button" aria-label="Đóng trình phát" onClick={s.closePlayer}>
          <Icon name="close" />
        </button>
      </div>
      <Legend kind={run.result.kind} />
    </section>
  )
}
