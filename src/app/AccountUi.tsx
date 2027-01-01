// Giao diện tài khoản và các trang (chặng 6). Chỉ hiện khi có server.
import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from 'react'
import { useStore } from 'zustand'
import { ApiError, serverStatus } from '../api/client.ts'
import { THUMB_H, THUMB_W } from '../core/thumbnail.ts'
import { Icon } from '../ui/Icon.tsx'
import type { SaveState, Workspace } from './workspace.ts'

const useWorkspace = <T,>(ws: Workspace, pick: (s: ReturnType<Workspace['store']['getState']>) => T) =>
  useStore(ws.store, pick)

function LoginDialog({ ws, onClose }: { ws: Workspace; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    ref.current?.showModal()
  }, [])

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    const username = String(form.get('username') ?? '')
    const password = String(form.get('password') ?? '')
    setBusy(true)
    setError(null)
    try {
      await (mode === 'login' ? ws.login(username, password) : ws.register(username, password))
      onClose()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Không kết nối được server. Hãy thử lại.')
      setBusy(false)
    }
  }

  const isLogin = mode === 'login'
  return (
    <dialog ref={ref} className="dialog" onClose={onClose} aria-labelledby="login-title">
      <form className="dialog-body" onSubmit={submit}>
        <h2 id="login-title">{isLogin ? 'Đăng nhập' : 'Tạo tài khoản'}</h2>
        <p className="hint">Đăng nhập để lưu nhiều trang đồ thị và mở lại trên máy khác.</p>
        <label className="field">
          Tên đăng nhập
          <input name="username" type="text" autoComplete="username" required minLength={3} autoFocus />
        </label>
        <label className="field">
          Mật khẩu
          <input
            name="password"
            type="password"
            autoComplete={isLogin ? 'current-password' : 'new-password'}
            required
            minLength={isLogin ? 1 : 8}
          />
          {!isLogin && <span className="field-optional">Ít nhất 8 ký tự</span>}
        </label>
        {error && (
          <p className="field-error" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="primary" disabled={busy}>
          {busy ? 'Đang gửi...' : isLogin ? 'Đăng nhập' : 'Tạo tài khoản'}
        </button>
        <p className="dialog-switch">
          {isLogin ? 'Chưa có tài khoản?' : 'Đã có tài khoản?'}{' '}
          <button
            type="button"
            className="link-button"
            onClick={() => {
              setMode(isLogin ? 'register' : 'login')
              setError(null)
            }}
          >
            {isLogin ? 'Tạo tài khoản' : 'Đăng nhập'}
          </button>
        </p>
      </form>
      <button type="button" className="icon-button dialog-close" aria-label="Đóng" onClick={onClose}>
        <Icon name="close" />
      </button>
    </dialog>
  )
}

export function AccountButton({ ws }: { ws: Workspace }) {
  const status = useSyncExternalStore(serverStatus.subscribe, serverStatus.get)
  const user = useWorkspace(ws, (s) => s.user)
  const [open, setOpen] = useState(false)

  if (status !== 'online' || user === undefined) return null
  if (!user) {
    return (
      <>
        <button type="button" className="topbar-button" onClick={() => setOpen(true)}>
          Đăng nhập
        </button>
        {open && <LoginDialog ws={ws} onClose={() => setOpen(false)} />}
      </>
    )
  }
  return (
    <details className="account">
      <summary className="account-button" aria-label={`Tài khoản ${user.username}`}>
        <span className="avatar" aria-hidden="true">
          {user.username[0].toUpperCase()}
        </span>
        <span className="account-name">{user.username}</span>
      </summary>
      <div className="account-menu">
        <p className="hint">
          Đăng nhập với tên <strong>{user.username}</strong>
        </p>
        <button type="button" className="topbar-button" onClick={() => void ws.logout()}>
          Đăng xuất
        </button>
      </div>
    </details>
  )
}

const SAVE_TEXT: Record<SaveState, string> = {
  saved: 'Đã lưu',
  pending: 'Đang lưu...',
  saving: 'Đang lưu...',
  error: 'Chưa lưu được',
}

/** Tên trang (sửa trực tiếp) và trạng thái lưu, đặt trên thanh trên. */
export function PageTitle({ ws }: { ws: Workspace }) {
  const page = useWorkspace(ws, (s) => s.pages.find((p) => p.id === s.currentId))
  const save = useWorkspace(ws, (s) => s.save)
  const [draft, setDraft] = useState<string | null>(null)
  if (!page) return null

  const commit = () => {
    const title = draft?.trim()
    setDraft(null)
    if (title && title !== page.title) void ws.rename(page.id, title)
  }
  return (
    <div className="page-title">
      <input
        aria-label="Tên trang"
        value={draft ?? page.title}
        maxLength={80}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur()
          if (e.key === 'Escape') {
            setDraft(null)
            e.currentTarget.blur()
          }
        }}
      />
      <span className={`save-state save-state--${save}`} role="status">
        {SAVE_TEXT[save]}
      </span>
    </div>
  )
}

/** Sửa hôm nay thì hiện giờ, trước đó thì hiện ngày. */
function editedAt(ms: number) {
  const d = new Date(ms)
  return d.toDateString() === new Date().toDateString()
    ? `Sửa lúc ${d.toLocaleTimeString('vi', { hour: '2-digit', minute: '2-digit' })}`
    : `Sửa ngày ${d.toLocaleDateString('vi')}`
}

export function PagesSidebar({ ws }: { ws: Workspace }) {
  const pages = useWorkspace(ws, (s) => s.pages)
  const currentId = useWorkspace(ws, (s) => s.currentId)
  const [open, setOpen] = useState(true)

  return (
    <nav className={open ? 'pages' : 'pages is-collapsed'} aria-label="Trang">
      <button
        type="button"
        className="icon-button pages-toggle"
        aria-label={open ? 'Thu gọn cột trang' : 'Mở cột trang'}
        title={open ? 'Thu gọn' : 'Mở cột trang'}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <Icon name={open ? 'collapse' : 'expand'} />
      </button>
      <div className="pages-body" inert={!open}>
        <div className="pages-head">
          <h2>Trang</h2>
          <button type="button" className="topbar-button" onClick={() => void ws.create()}>
            <Icon name="plus" />
            Trang mới
          </button>
        </div>
        <ul className="pages-list">
          {pages.map((p) => (
            <li key={p.id} className={p.id === currentId ? 'is-current' : undefined}>
              <button
                type="button"
                className="page-link"
                aria-current={p.id === currentId ? 'page' : undefined}
                onClick={() => void ws.open(p.id)}
              >
                <svg className="page-thumb" viewBox={`0 0 ${THUMB_W} ${THUMB_H}`} aria-hidden="true">
                  <path d={p.thumb.edges} />
                  <path className="page-thumb-nodes" d={p.thumb.nodes} />
                </svg>
                <span className="page-name">{p.title}</span>
                <span className="page-time">{editedAt(p.updatedAt)}</span>
              </button>
              <button
                type="button"
                className="page-delete"
                aria-label={`Xóa trang ${p.title}`}
                title="Xóa trang"
                onClick={() => {
                  if (confirm(`Xóa trang "${p.title}"? Không khôi phục lại được.`)) void ws.remove(p.id)
                }}
              >
                <Icon name="trash" />
              </button>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  )
}
