// Thanh điều khiển trình phát, nằm dưới canvas: lời giải thích của bước hiện tại và timeline.
import { useEffect } from 'react'
import { useGraphStore, useGraphStoreApi } from '../store/hooks.ts'
import { PLAY_SPEEDS } from '../store/graphStore.ts'
import { usePlayerFrame } from './usePlayerFrame.ts'

/** Thời gian một bước ở tốc độ 1×. */
export const STEP_MS = 900

export function PlayerBar() {
  const api = useGraphStoreApi()
  const speed = useGraphStore((s) => s.speed)
  const frame = usePlayerFrame()
  const playing = frame?.player.playing ?? false

  useEffect(() => {
    if (!playing) return
    const timer = setInterval(() => {
      const s = api.getState()
      if (s.player) s.setStep(s.player.step + 1)
    }, STEP_MS / speed)
    return () => clearInterval(timer)
  }, [api, playing, speed])

  if (!frame) return null
  const { player, total, state } = frame
  const s = api.getState()
  const go = (step: number) => {
    s.setPlaying(false)
    api.getState().setStep(step)
  }

  return (
    <section className="player-bar" aria-label="Trình phát từng bước">
      <p className="player-note" aria-live="polite">
        {state.note ?? 'Chưa chạy bước nào. Bấm Phát để bắt đầu.'}
      </p>
      <div className="player-controls">
        <button
          type="button"
          className="icon-button"
          aria-label="Lùi một bước"
          title="Lùi một bước (←)"
          disabled={player.step === 0}
          onClick={() => go(player.step - 1)}
        >
          ‹
        </button>
        <button
          type="button"
          className="icon-button player-play"
          aria-label={playing ? 'Tạm dừng' : 'Phát'}
          title={playing ? 'Tạm dừng (Space)' : 'Phát (Space)'}
          onClick={() => s.setPlaying(!playing)}
        >
          {playing ? '❚❚' : '▶'}
        </button>
        <button
          type="button"
          className="icon-button"
          aria-label="Tới một bước"
          title="Tới một bước (→)"
          disabled={player.step === total}
          onClick={() => go(player.step + 1)}
        >
          ›
        </button>
        <input
          type="range"
          className="player-timeline"
          aria-label="Tua tới bước"
          min={0}
          max={total}
          value={player.step}
          onChange={(e) => go(Number(e.target.value))}
        />
        <span className="player-count">
          Bước {player.step}/{total}
        </span>
        <select aria-label="Tốc độ phát" value={speed} onChange={(e) => s.setSpeed(Number(e.target.value))}>
          {PLAY_SPEEDS.map((v) => (
            <option key={v} value={v}>
              {String(v).replace('.', ',')}×
            </option>
          ))}
        </select>
        <button type="button" className="icon-button" aria-label="Đóng trình phát" onClick={s.closePlayer}>
          ✕
        </button>
      </div>
    </section>
  )
}
