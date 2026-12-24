import { useState, useSyncExternalStore } from 'react'
import { saveGraphOnServer, serverStatus } from '../api/client.ts'
import type { Graph } from '../core/types.ts'
import { useGraphStoreApi } from '../store/hooks.ts'
import { shareUrl } from '../store/persistence.ts'
import { showToast, toastStore } from './toast.ts'

/** Có server: lưu đồ thị, link ngắn `?id=...`. Không có: nén cả đồ thị vào `#g=...`. */
async function makeShareUrl(g: Graph): Promise<{ url: string; saved: boolean }> {
  const page = location.href.split(/[?#]/)[0]
  if (serverStatus.get() !== 'offline') {
    try {
      return { url: `${page}?id=${await saveGraphOnServer(g)}`, saved: true }
    } catch {
      // Server lỗi hoặc tắt: vẫn chia sẻ được bằng link dài.
    }
  }
  return { url: await shareUrl(g, page), saved: false }
}

export function ShareButton() {
  const api = useGraphStoreApi()
  const [state, setState] = useState<{ kind: 'idle' } | { kind: 'saving' } | { kind: 'manual'; url: string }>(
    { kind: 'idle' },
  )

  const share = async () => {
    setState({ kind: 'saving' })
    let link: { url: string; saved: boolean }
    try {
      link = await makeShareUrl(api.getState().history.present)
    } catch {
      setState({ kind: 'idle' })
      return showToast('Không tạo được liên kết chia sẻ. Hãy thử lại.', 'error')
    }
    const { url, saved } = link
    try {
      await navigator.clipboard.writeText(url)
      setState({ kind: 'idle' })
      showToast(
        saved
          ? 'Đã lưu đồ thị lên server và sao chép liên kết'
          : 'Không có server: đã sao chép liên kết chứa cả đồ thị',
        saved ? 'success' : 'info',
      )
    } catch {
      setState({ kind: 'manual', url })
    }
    api.getState().report('toolbar', 'share-link')
  }

  return (
    <div className="share">
      <button type="button" className="primary" onClick={share} disabled={state.kind === 'saving'}>
        {state.kind === 'saving' ? 'Đang lưu...' : 'Chia sẻ'}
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

export function Toaster() {
  const toasts = useSyncExternalStore(toastStore.subscribe, toastStore.get)
  return (
    <div className="toaster" role="status" aria-live="polite">
      {toasts.map((t) => (
        <p key={t.id} className={`toast toast--${t.tone}`}>
          {t.message}
        </p>
      ))}
    </div>
  )
}

export function ThemeButton({ theme, onToggle }: { theme: 'light' | 'dark'; onToggle: () => void }) {
  const label = theme === 'dark' ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'
  return (
    <button type="button" className="icon-button" onClick={onToggle} aria-label={label} title={label}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        {theme === 'dark' ? (
          <>
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
          </>
        ) : (
          <path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5Z" />
        )}
      </svg>
    </button>
  )
}

/** Logo: ba đỉnh và hai cạnh, một cạnh tô màu như đường đi tìm được. */
export function BrandMark() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M6 18 12 6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      <path
        d="M12 6l6 12"
        stroke="currentColor"
        strokeOpacity="0.35"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <circle cx="12" cy="6" r="3.2" fill="currentColor" />
      <circle cx="6" cy="18" r="3.2" fill="currentColor" />
      <circle cx="18" cy="18" r="3.2" fill="none" stroke="currentColor" strokeWidth="2" />
    </svg>
  )
}
