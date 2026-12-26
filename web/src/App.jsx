import React from 'react'
import { RouterProvider, Link, useRouter, match } from './router.jsx'
import { getToken, setToken, verifyToken, api, subscribeStreamState, resetStream } from './api.js'
import { OPENAPI } from './openapi.gen.js'
import { Button, Field, Input, Modal, Spinner, cx } from './components/ui.jsx'
import LogoMark from './components/LogoMark.jsx'
import Overview from './pages/Overview.jsx'
import Endpoints from './pages/Endpoints.jsx'
import EndpointDetail from './pages/EndpointDetail.jsx'
import Jobs from './pages/Jobs.jsx'
import JobDetail from './pages/JobDetail.jsx'
import Docs from './pages/Docs.jsx'
import Tokens from './pages/Tokens.jsx'
import Channels from './pages/Channels.jsx'

/* ---------------- 主题切换 ---------------- */
function useTheme() {
  const [theme, setTheme] = React.useState(() => {
    if (typeof document === 'undefined') return 'light'
    return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'
  })

  const toggle = React.useCallback(() => {
    setTheme((cur) => {
      const next = cur === 'dark' ? 'light' : 'dark'
      document.documentElement.dataset.theme = next
      try {
        localStorage.setItem('hookdock.theme', next)
      } catch {
        /* 忽略隐私模式限制 */
      }
      return next
    })
  }, [])

  return { theme, toggle }
}

/* ---------------- 管理令牌弹窗 ---------------- */
function TokenDialog({ open, onClose }) {
  const [v, setV] = React.useState(getToken())
  const [busy, setBusy] = React.useState(false)
  const [err, setErr] = React.useState('')

  React.useEffect(() => {
    if (open) {
      setV(getToken())
      setErr('')
    }
  }, [open])

  const submit = async (e) => {
    e.preventDefault()
    const trimmed = v.trim()
    setBusy(true)
    setErr('')
    try {
      const r = await verifyToken(trimmed)
      if (!r.ok) {
        setErr(r.data?.error || `令牌校验失败（HTTP ${r.status}）`)
        return
      }
      setToken(trimmed)
      resetStream()
      onClose()
      window.location.reload()
    } catch (ex) {
      setErr('无法连接服务端：' + ex.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={busy ? undefined : onClose}
      title="本机访问令牌"
      subtitle="粘贴 API 令牌明文（hk_…），通过 X-Api-Token 头携带，校验通过后仅保存在本机浏览器。"
    >
      <form onSubmit={submit} className="space-y-4">
        <Field label="X-Api-Token">
          <Input
            type="password"
            value={v}
            placeholder="留空表示服务端未启用令牌"
            onChange={(e) => setV(e.target.value)}
            autoFocus
          />
        </Field>
        {err ? (
          <p role="alert" className="rounded-lg border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3 py-2 text-[12.5px] text-[var(--danger-text)]">
            {err}
          </p>
        ) : null}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            取消
          </Button>
          <Button type="submit" variant="primary" disabled={busy}>
            {busy ? <Spinner className="border-white/40 border-t-white" /> : null}
            验证并保存
          </Button>
        </div>
      </form>
    </Modal>
  )
}

/* ---------------- 导航图标 ---------------- */
function NavIcon({ name }) {
  const cls = 'size-3.5 shrink-0'
  switch (name) {
    case 'overview':
      return (
        <svg viewBox="0 0 16 16" className={cls} fill="none" stroke="currentColor" strokeWidth="1.6">
          <rect x="2" y="2" width="5" height="5" rx="1" />
          <rect x="9" y="2" width="5" height="5" rx="1" />
          <rect x="2" y="9" width="5" height="5" rx="1" />
          <rect x="9" y="9" width="5" height="5" rx="1" />
        </svg>
      )
    case 'endpoints':
      return (
        <svg viewBox="0 0 16 16" className={cls} fill="none" stroke="currentColor" strokeWidth="1.6">
          <circle cx="4" cy="8" r="2" />
          <circle cx="12" cy="4" r="2" />
          <circle cx="12" cy="12" r="2" />
          <path d="M6 7.2L10.1 4.9M6 8.8L10.1 11.1" strokeLinecap="round" />
        </svg>
      )
    case 'jobs':
      return (
        <svg viewBox="0 0 16 16" className={cls} fill="none" stroke="currentColor" strokeWidth="1.6">
          <circle cx="8" cy="8" r="5.5" />
          <path d="M8 5v3.2l2.1 1.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )
    case 'channels':
      return (
        <svg viewBox="0 0 16 16" className={cls} fill="none" stroke="currentColor" strokeWidth="1.6">
          <path d="M12.5 10.5H3.5l1-1.3V6.8a3.5 3.5 0 0 1 7 0v2.4l1 1.3z" strokeLinejoin="round" />
          <path d="M6.7 12.6a1.4 1.4 0 0 0 2.6 0" strokeLinecap="round" />
        </svg>
      )
    case 'tokens':
      return (
        <svg viewBox="0 0 16 16" className={cls} fill="none" stroke="currentColor" strokeWidth="1.6">
          <circle cx="5.5" cy="8" r="2.8" />
          <path d="M8.3 8H14M12 8v2.2M14 8v1.6" strokeLinecap="round" />
        </svg>
      )
    default:
      return (
        <svg viewBox="0 0 16 16" className={cls} fill="none" stroke="currentColor" strokeWidth="1.6">
          <path d="M3.5 2.5h6l3 3v8h-9z" strokeLinejoin="round" />
          <path d="M6 8.2h4M6 10.8h2.8" strokeLinecap="round" />
        </svg>
      )
  }
}

/* ---------------- 布局 ---------------- */
const NAV = [
  { to: '/', label: '概览', icon: 'overview', exact: true },
  { to: '/endpoints', label: '端点', icon: 'endpoints' },
  { to: '/jobs', label: '任务', icon: 'jobs' },
  { to: '/channels', label: '推送', icon: 'channels' },
  { to: '/tokens', label: '令牌', icon: 'tokens' },
  { to: '/docs', label: '文档', icon: 'docs' },
]

function NavLink({ item }) {
  const { path } = useRouter()
  const active = item.exact ? path === item.to : path.startsWith(item.to)
  return (
    <Link
      to={item.to}
      className={cx(
        'relative inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-medium whitespace-nowrap',
        'transition-colors duration-150',
        active
          ? 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
          : 'text-[var(--ink-2)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-1)]'
      )}
    >
      <NavIcon name={item.icon} />
      <span>{item.label}</span>
    </Link>
  )
}

function StreamPill({ state }) {
  const meta = {
    live: { dot: 'bg-[var(--ok)]', ping: true, text: '实时连接', cls: 'text-[var(--ok-text)] border-[var(--ok-border)] bg-[var(--ok-bg)]' },
    connecting: { dot: 'bg-[var(--warn)]', ping: false, text: '连接中', cls: 'text-[var(--ink-3)] border-[var(--border-1)] bg-[var(--bg-surface)]' },
    reconnecting: { dot: 'bg-[var(--warn)]', ping: false, text: '重连中', cls: 'text-[var(--warn-text)] border-[var(--warn-border)] bg-[var(--warn-bg)]' },
  }[state] || { dot: 'bg-[var(--ink-3)]', ping: false, text: '连接中', cls: 'text-[var(--ink-3)] border-[var(--border-1)] bg-[var(--bg-surface)]' }

  return (
    <span
      className={cx(
        'hidden items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11.5px] font-medium sm:inline-flex',
        meta.cls
      )}
    >
      <span className="relative flex size-1.5">
        {meta.ping ? <span className="absolute inline-flex size-full animate-ping rounded-full bg-[var(--ok)] opacity-60" /> : null}
        <span className={cx('relative inline-flex size-1.5 rounded-full', meta.dot)} />
      </span>
      {meta.text}
    </span>
  )
}

function Layout({ children, me, authRequired, onLogout }) {
  const { theme, toggle } = useTheme()
  const [tokenOpen, setTokenOpen] = React.useState(false)
  const [streamState, setStreamState] = React.useState('connecting')
  const [menuOpen, setMenuOpen] = React.useState(false)
  const menuRef = React.useRef(null)

  React.useEffect(() => subscribeStreamState(setStreamState), [])

  React.useEffect(() => {
    if (!menuOpen) return
    const close = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false)
    }
    const onKey = (e) => {
      if (e.key === 'Escape') setMenuOpen(false)
    }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', onKey)
    }
  }, [menuOpen])

  const version = OPENAPI?.info?.version || '0.3.0'

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-40 border-b border-[var(--border-1)] bg-[var(--bg-header)] backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-2 px-4 md:px-6 lg:px-8">
          <Link to="/" className="group mr-2 flex shrink-0 items-center gap-2">
            <LogoMark className="size-7 transition-transform duration-150 group-hover:scale-105" />
            <span className="text-[15px] font-semibold tracking-tight text-[var(--ink-1)]">
              hookdock
            </span>
          </Link>

          <nav className="hidden min-w-0 items-center gap-0.5 md:flex">
            {NAV.map((n) => (
              <NavLink key={n.to} item={n} />
            ))}
          </nav>

          <div className="ml-auto flex shrink-0 items-center gap-1.5">
            <StreamPill state={streamState} />

            <button
              type="button"
              onClick={toggle}
              aria-label={theme === 'dark' ? '切换浅色模式' : '切换暗色模式'}
              title={theme === 'dark' ? '切换浅色模式' : '切换暗色模式'}
              className="grid size-8 place-items-center rounded-lg border border-transparent text-[var(--ink-2)] transition-colors hover:border-[var(--border-1)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-1)]"
            >
              {theme === 'dark' ? (
                <svg viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.75">
                  <circle cx="10" cy="10" r="3.5" />
                  <path d="M10 2.5v1.8M10 15.7v1.8M2.5 10h1.8M15.7 10h1.8M4.7 4.7l1.3 1.3M14 14l1.3 1.3M15.3 4.7L14 6M6 14l-1.3 1.3" strokeLinecap="round" />
                </svg>
              ) : (
                <svg viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.75">
                  <path d="M16.5 12.2A6.8 6.8 0 1 1 7.8 3.5a5.4 5.4 0 0 0 8.7 8.7z" strokeLinejoin="round" />
                </svg>
              )}
            </button>

            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((o) => !o)}
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                className={cx(
                  'flex h-8 items-center gap-2 rounded-lg border px-2 text-[13px] font-medium transition-colors',
                  menuOpen
                    ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                    : 'border-transparent text-[var(--ink-1)] hover:border-[var(--border-1)] hover:bg-[var(--bg-subtle)]'
                )}
                title="账号"
              >
                <span className="grid size-5 place-items-center rounded-full bg-[var(--accent)] text-[10.5px] font-semibold text-white">
                  {(me?.name || '?').slice(0, 1).toUpperCase()}
                </span>
                <span className="hidden max-w-[100px] truncate md:inline">{me?.name || '未登录'}</span>
              </button>

              {menuOpen ? (
                <div
                  role="menu"
                  className="absolute right-0 top-10 w-60 rounded-xl border border-[var(--border-1)] bg-[var(--bg-modal)] shadow-[var(--shadow-lg)] animate-rise"
                >
                  <div className="border-b border-[var(--border-1)] px-4 py-3">
                    <p className="truncate text-[13.5px] font-semibold text-[var(--ink-1)]">{me?.name || '—'}</p>
                    <p className="mt-1 flex items-center gap-1.5 text-[12px] text-[var(--ink-2)]">
                      <span className="rounded bg-[var(--accent-soft)] px-1.5 py-[1px] font-mono text-[11px] text-[var(--accent-text)]">
                        {me?.role || 'unknown'}
                      </span>
                      <span className="text-[var(--ink-3)]">
                        {me?.kind === 'env' ? '环境管理员' : me?.kind === 'token' ? '访问令牌' : '开放模式'}
                      </span>
                    </p>
                    {me?.perms?.length ? (
                      <p className="mt-1.5 text-[11px] text-[var(--ink-3)] tabular-nums">{me.perms.length} 项权限</p>
                    ) : null}
                  </div>
                  <div className="p-1.5">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false)
                        setTokenOpen(true)
                      }}
                      className="w-full rounded-lg px-3 py-2 text-left text-[13px] text-[var(--ink-1)] transition-colors hover:bg-[var(--bg-subtle)]"
                    >
                      {authRequired ? '切换访问令牌' : '填入访问令牌'}
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false)
                        onLogout()
                      }}
                      className="w-full rounded-lg px-3 py-2 text-left text-[13px] text-[var(--danger-text)] transition-colors hover:bg-[var(--danger-bg)]"
                    >
                      退出登录
                    </button>
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        </div>
        <nav className="flex items-center gap-0.5 overflow-x-auto scroll-thin border-t border-[var(--border-1)] px-3 py-1.5 md:hidden">
          {NAV.map((n) => (
            <NavLink key={n.to} item={n} />
          ))}
        </nav>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 md:px-6 lg:px-8">{children}</main>

      <footer className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-2 border-t border-[var(--border-1)] px-4 py-4 text-[12px] text-[var(--ink-3)] md:px-6 lg:px-8">
        <span className="tabular-nums">hookdock v{version} · Webhook 接收与规则化定时任务</span>
        <a
          className="text-[var(--accent-text)] hover:underline"
          href="/openapi.json"
          target="_blank"
          rel="noreferrer"
        >
          OpenAPI 3.1 规范
        </a>
      </footer>

      <TokenDialog open={tokenOpen} onClose={() => setTokenOpen(false)} />
    </div>
  )
}

function Routes() {
  const { path } = useRouter()
  if (path === '/') return <Overview />
  if (path === '/endpoints') return <Endpoints />
  let p = match('/endpoints/:slug', path)
  if (p) return <EndpointDetail slug={p.slug} />
  if (path === '/jobs') return <Jobs />
  p = match('/jobs/:id', path)
  if (p) return <JobDetail id={p.id} />
  if (path === '/channels') return <Channels />
  if (path === '/tokens') return <Tokens />
  if (path === '/docs') return <Docs />
  return (
    <div className="py-20 text-center">
      <p className="text-[14.5px] font-semibold text-[var(--ink-1)]">页面不存在</p>
      <Link to="/" className="mt-2 inline-block text-[13px] text-[var(--accent-text)] hover:underline">
        返回概览
      </Link>
    </div>
  )
}

/* ---------------- 登录门禁 ---------------- */
function LoginGate({ onLogin }) {
  const { theme, toggle } = useTheme()
  const [v, setV] = React.useState('')
  const [busy, setBusy] = React.useState(false)
  const [err, setErr] = React.useState('')

  const submit = async (e) => {
    e.preventDefault()
    const t = v.trim()
    if (!t) {
      setErr('请先填入令牌')
      return
    }
    setBusy(true)
    setErr('')
    try {
      const r = await verifyToken(t)
      if (r.ok) {
        setToken(t)
        resetStream()
        onLogin(r.data.me, true)
      } else {
        setErr(r.data?.error || '令牌无效或已停用')
      }
    } catch {
      setErr('连不上服务端，稍后再试')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center px-4 py-12">
      <button
        type="button"
        onClick={toggle}
        aria-label={theme === 'dark' ? '切换浅色模式' : '切换暗色模式'}
        className="absolute right-5 top-5 grid size-9 place-items-center rounded-lg border border-[var(--border-1)] bg-[var(--bg-surface)] text-[var(--ink-2)] hover:text-[var(--ink-1)]"
      >
        {theme === 'dark' ? (
          <svg viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.75">
            <circle cx="10" cy="10" r="3.5" />
            <path d="M10 2.5v1.8M10 15.7v1.8M2.5 10h1.8M15.7 10h1.8M4.7 4.7l1.3 1.3M14 14l1.3 1.3M15.3 4.7L14 6M6 14l-1.3 1.3" strokeLinecap="round" />
          </svg>
        ) : (
          <svg viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.75">
            <path d="M16.5 12.2A6.8 6.8 0 1 1 7.8 3.5a5.4 5.4 0 0 0 8.7 8.7z" strokeLinejoin="round" />
          </svg>
        )}
      </button>

      <div className="w-full max-w-[392px] rounded-2xl border border-[var(--border-1)] bg-[var(--bg-surface)] p-7 shadow-[var(--shadow-md)] animate-rise">
        <div className="mb-6 flex flex-col items-center text-center">
          <LogoMark className="size-12 shadow-[var(--shadow-sm)] rounded-[22%]" />
          <h1 className="mt-3.5 text-[20px] font-semibold tracking-tight text-[var(--ink-1)]">
            登录 hookdock
          </h1>
          <p className="mt-1 text-[13px] text-[var(--ink-2)]">
            输入管理员令牌或任意访问令牌进入控制台
          </p>
        </div>

        <form onSubmit={submit} className="space-y-4">
          <Field label="访问令牌" hint="对应环境变量 HOOKDOCK_ADMIN_TOKEN 或「令牌」页签发的 hk_…">
            <Input
              type="password"
              value={v}
              onChange={(e) => setV(e.target.value)}
              placeholder="hk_… 或管理员令牌"
              autoFocus
              autoComplete="current-password"
            />
          </Field>
          {err ? (
            <p role="alert" className="rounded-lg border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3 py-2 text-[12.5px] text-[var(--danger-text)]">
              {err}
            </p>
          ) : null}
          <Button type="submit" variant="primary" className="w-full" disabled={busy}>
            {busy ? <Spinner className="border-white/40 border-t-white" /> : null}
            进入控制台
          </Button>
        </form>

        <p className="mt-5 text-center text-[11.5px] text-[var(--ink-3)]">
          令牌仅保存在当前浏览器 localStorage，不上传第三方
        </p>
      </div>
    </div>
  )
}

function Gate() {
  const [state, setState] = React.useState('loading') // loading | open | login
  const [me, setMe] = React.useState(null)
  const [authRequired, setAuthRequired] = React.useState(false)

  const check = React.useCallback(async () => {
    try {
      const r = await verifyToken(getToken())
      if (r.ok && r.data?.me) {
        setMe(r.data.me)
        setAuthRequired(!!r.data.auth_required)
        setState('open')
      } else {
        setToken('')
        setMe(null)
        setAuthRequired(true)
        setState('login')
      }
    } catch {
      setState('login')
    }
  }, [])

  React.useEffect(() => {
    check()
  }, [check])

  const logout = () => {
    setToken('')
    resetStream()
    setMe(null)
    check()
  }

  if (state === 'loading') {
    return (
      <div className="flex min-h-screen items-center justify-center gap-2 text-[13px] text-[var(--ink-2)]">
        <Spinner /> 加载控制台…
      </div>
    )
  }
  if (state === 'login') {
    return (
      <LoginGate
        onLogin={(m, req) => {
          setMe(m)
          setAuthRequired(req)
          setState('open')
        }}
      />
    )
  }
  return (
    <Layout me={me} authRequired={authRequired} onLogout={logout}>
      <Routes />
    </Layout>
  )
}

export default function App() {
  return (
    <RouterProvider>
      <Gate />
    </RouterProvider>
  )
}

export { api }
