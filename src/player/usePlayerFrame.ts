import { useGraphStore } from '../store/hooks.ts'
import { frameAt, stepEnds } from './steps.ts'

/** Run đang phát và trạng thái ở bước hiện tại; null khi trình phát đóng. */
export function usePlayerFrame() {
  const run = useGraphStore((s) => s.run)
  const player = useGraphStore((s) => s.player)
  if (!run || !player) return null
  return { run, player, total: stepEnds(run.events).length - 1, frame: frameAt(run.events, player.step) }
}
