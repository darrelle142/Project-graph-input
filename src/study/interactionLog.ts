// Nhật ký tương tác, chỉ lưu trên máy người dùng, dùng làm dữ liệu cho chặng 5.
import type { InteractionEvent } from '../store/graphStore.ts'

const EVENTS_KEY = 'gil:log:v1'
const ENABLED_KEY = 'gil:log-enabled:v1'
const MAX_EVENTS = 5000

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

export function createInteractionLog(storage: Store) {
  let enabled = storage.getItem(ENABLED_KEY) === '1'
  let events: InteractionEvent[] = []
  try {
    events = JSON.parse(storage.getItem(EVENTS_KEY) ?? '[]') as InteractionEvent[]
  } catch {
    events = []
  }
  let timer: ReturnType<typeof setTimeout> | undefined
  const persist = () => {
    clearTimeout(timer)
    timer = setTimeout(() => storage.setItem(EVENTS_KEY, JSON.stringify(events)), 300)
  }
  const listeners = new Set<() => void>()
  const notify = () => listeners.forEach((l) => l())

  return {
    isEnabled: () => enabled,
    setEnabled(on: boolean) {
      enabled = on
      storage.setItem(ENABLED_KEY, on ? '1' : '0')
      notify()
    },
    record(e: InteractionEvent) {
      if (!enabled) return
      events.push(e)
      if (events.length > MAX_EVENTS) events = events.slice(-MAX_EVENTS)
      persist()
      notify()
    },
    events: () => events,
    clear() {
      events = []
      storage.removeItem(EVENTS_KEY)
      notify()
    },
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
}

export type InteractionLog = ReturnType<typeof createInteractionLog>

const csvCell = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v)

export function eventsToCsv(events: InteractionEvent[]): string {
  const rows = events.map((e) =>
    [new Date(e.time).toISOString(), String(e.time), e.source, e.action, e.detail ?? '']
      .map(csvCell)
      .join(','),
  )
  return ['iso_time,epoch_ms,source,action,detail', ...rows].join('\n') + '\n'
}
