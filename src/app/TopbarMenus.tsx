import { useState, useSyncExternalStore } from 'react'
import { saveGraphOnServer, serverStatus } from '../api/client.ts'
import type { Graph } from '../core/types.ts'
import { useGraphStoreApi } from '../store/hooks.ts'
import { shareUrl } from '../store/persistence.ts'

/** Có server: lưu đồ thị, link ngắn `?id=...`. Không có: nén cả đồ thị vào `#g=...`. */
async function makeShareUrl(g: Graph): Promise<string> {
  const page = location.href.split(/[?#]/)[0]
  if (serverStatus.get() !== 'offline') {
    try {
      return `${page}?id=${await saveGraphOnServer(g)}`
    } catch {
      // Server lỗi hoặc tắt: vẫn chia sẻ được bằng link dài.
    }
  }
  return shareUrl(g, page)
}

export function ShareButton() {
  const api = useGraphStoreApi()
  const [state, setState] = useState<
    { kind: 'idle' } | { kind: 'saving' } | { kind: 'copied' } | { kind: 'manual'; url: string }
  >({ kind: 'idle' })

  const share = async () => {
    setState({ kind: 'saving' })
    const url = await makeShareUrl(api.getState().history.present)
    try {
      await navigator.clipboard.writeText(url)
      setState({ kind: 'copied' })
      setTimeout(() => setState({ kind: 'idle' }), 2000)
    } catch {
      setState({ kind: 'manual', url })
    }
    api.getState().report('toolbar', 'share-link')
  }

  return (
    <div className="share">
      <button type="button" className="topbar-button" onClick={share} disabled={state.kind === 'saving'}>
        {state.kind === 'saving'
          ? 'Đang lưu...'
          : state.kind === 'copied'
            ? 'Đã sao chép liên kết'
            : 'Lưu và sao chép liên kết'}
      </button>
      {state.kind === 'manual' && (
        <input
          className="share-url"
          readOnly
          autoFocus
          aria-label="Liên kết chia sẻ, hãy sao chép thủ công"
          value={state.url}
          onFocus={(e) => e.target.select()}
          onBlur={() => setState({ kind: 'idle' })}
        />
      )}
    </div>
  )
}

const STATUS_TEXT = {
  checking: 'Đang kết nối server',
  online: 'Server đang chạy',
  offline: 'Không có server, chạy trên máy',
} as const

export function ServerBadge() {
  const status = useSyncExternalStore(serverStatus.subscribe, serverStatus.get)
  return (
    <p className={`server-badge server-badge--${status}`} role="status">
      <span className="server-dot" aria-hidden="true" />
      {STATUS_TEXT[status]}
    </p>
  )
}
