import { useState, useSyncExternalStore } from 'react'
import { useGraphStoreApi } from '../store/hooks.ts'
import { shareUrl } from '../store/persistence.ts'
import { eventsToCsv } from '../study/interactionLog.ts'
import { downloadText } from '../lib/download.ts'
import { interactionLog } from './services.ts'

export function ShareButton() {
  const api = useGraphStoreApi()
  const [state, setState] = useState<{ kind: 'idle' } | { kind: 'copied' } | { kind: 'manual'; url: string }>(
    {
      kind: 'idle',
    },
  )

  const share = async () => {
    const url = await shareUrl(api.getState().history.present, location.href)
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
      <button type="button" className="topbar-button" onClick={share}>
        {state.kind === 'copied' ? 'Đã sao chép liên kết' : 'Sao chép liên kết'}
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

export function LogMenu() {
  const count = useSyncExternalStore(interactionLog.subscribe, () => interactionLog.events().length)
  const enabled = useSyncExternalStore(interactionLog.subscribe, interactionLog.isEnabled)

  return (
    <details className="menu">
      <summary className="topbar-button">Nhật ký{enabled ? ` (${count})` : ''}</summary>
      <div className="menu-body">
        <label className="switch">
          <input
            type="checkbox"
            checked={enabled}
            onChange={(e) => interactionLog.setEnabled(e.target.checked)}
          />
          Ghi lại thao tác nhập
        </label>
        <p className="hint">Chỉ lưu trên máy này, dùng cho buổi thử nghiệm. Hiện có {count} sự kiện.</p>
        <div className="menu-actions">
          <button
            type="button"
            disabled={count === 0}
            onClick={() =>
              downloadText('nhat-ky-nhap-lieu.csv', eventsToCsv(interactionLog.events()), 'text/csv')
            }
          >
            Tải CSV
          </button>
          <button type="button" disabled={count === 0} onClick={() => interactionLog.clear()}>
            Xóa nhật ký
          </button>
        </div>
      </div>
    </details>
  )
}
