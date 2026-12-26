import React from 'react'

export const cx = (...a) => a.filter(Boolean).join(' ')

/* ---------------- 按钮 ---------------- */
const baseBtn =
  'inline-flex items-center justify-center gap-1.5 rounded-lg font-medium ' +
  'transition-colors duration-150 select-none cursor-pointer ' +
  'active:scale-[0.98] ' +
  'focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-canvas)] ' +
  'disabled:opacity-45 disabled:pointer-events-none'

const btnVariants = {
  primary:
    'bg-[var(--accent)] text-white shadow-[var(--shadow-xs)] hover:bg-[var(--accent-hover)]',
  secondary:
    'bg-[var(--bg-surface)] text-[var(--ink-1)] border border-[var(--border-1)] shadow-[var(--shadow-xs)] hover:bg-[var(--bg-subtle)] hover:border-[var(--border-2)]',
  subtle:
    'bg-transparent text-[var(--accent-text)] hover:bg-[var(--accent-soft)]',
  ghost:
    'bg-transparent text-[var(--ink-2)] hover:text-[var(--ink-1)] hover:bg-[var(--bg-subtle)]',
  danger:
    'bg-[var(--bg-surface)] text-[var(--danger-text)] border border-[var(--danger-border)] hover:bg-[var(--danger-bg)]',
  dangerSolid:
    'bg-[var(--danger)] text-white shadow-[var(--shadow-xs)] hover:opacity-90',
}

const btnSizes = {
  xs: 'h-7 px-2.5 text-[12px]',
  sm: 'h-8 px-3 text-[13px]',
  md: 'h-9 px-3.5 text-[13.5px]',
  lg: 'h-10 px-4.5 text-[14px]',
}

export function Button({ variant = 'secondary', size = 'md', className, type = 'button', ...p }) {
  return (
    <button
      type={type}
      className={cx(baseBtn, btnVariants[variant] || btnVariants.secondary, btnSizes[size] || btnSizes.md, className)}
      {...p}
    />
  )
}

/* ---------------- 卡片 ---------------- */
export function Card({ className, children, hover = false, ...p }) {
  return (
    <div
      className={cx(
        'group relative min-w-0 rounded-xl border border-[var(--border-1)] bg-[var(--bg-surface)] shadow-[var(--shadow-xs)]',
        'transition-colors duration-150',
        hover && 'hover:border-[var(--border-2)]',
        className
      )}
      {...p}
    >
      {children}
    </div>
  )
}

export function CardBody({ className, children }) {
  return <div className={cx('p-5', className)}>{children}</div>
}

export function CardTitle({ children, hint, action }) {
  return (
    <div className="mb-3.5 flex items-center justify-between gap-3">
      <h2 className="text-[14.5px] font-semibold tracking-tight text-[var(--ink-1)]">
        {children}
      </h2>
      {action ? (
        action
      ) : hint ? (
        <span className="text-[12px] text-[var(--ink-3)]">{hint}</span>
      ) : null}
    </div>
  )
}

/* ---------------- 徽章 ---------------- */
const tones = {
  blue: 'bg-[var(--accent-soft)] text-[var(--accent-text)] border-[var(--accent-border)]',
  green: 'bg-[var(--ok-bg)] text-[var(--ok-text)] border-[var(--ok-border)]',
  yellow: 'bg-[var(--warn-bg)] text-[var(--warn-text)] border-[var(--warn-border)]',
  red: 'bg-[var(--danger-bg)] text-[var(--danger-text)] border-[var(--danger-border)]',
  gray: 'bg-[var(--bg-subtle)] text-[var(--ink-2)] border-[var(--border-1)]',
}

export function Badge({ tone = 'gray', children, className }) {
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1.5 rounded-full border px-2 py-[1px] text-[11.5px] font-medium whitespace-nowrap',
        tones[tone] || tones.gray,
        className
      )}
    >
      {children}
    </span>
  )
}

export function StatusBadge({ status }) {
  const map = {
    succeeded: ['green', '成功', 'bg-[var(--ok)]'],
    running: ['blue', '运行中', 'bg-[var(--accent)] animate-pulse'],
    queued: ['yellow', '排队中', 'bg-[var(--warn)]'],
    failed: ['red', '失败', 'bg-[var(--danger)]'],
    timeout: ['red', '超时', 'bg-[var(--danger)]'],
    dead: ['red', '死信', 'bg-[var(--danger)]'],
    canceled: ['gray', '已取消', 'bg-[var(--ink-3)]'],
  }
  const [tone, label, dot] = map[status] || ['gray', status || '未知', 'bg-[var(--ink-3)]']
  return (
    <Badge tone={tone}>
      <span className={cx('size-1.5 rounded-full', dot)} />
      {label}
    </Badge>
  )
}

/* ---------------- 输入 ---------------- */
const fieldBase =
  'w-full rounded-lg border border-[var(--border-1)] bg-[var(--bg-surface)] px-3 text-[13.5px] text-[var(--ink-1)] font-sans ' +
  'transition-colors duration-150 placeholder:text-[var(--ink-3)] ' +
  'hover:border-[var(--border-2)] focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)]'

export function Input({ className, ...p }) {
  return <input className={cx(fieldBase, 'h-9', className)} {...p} />
}

export function Textarea({ className, ...p }) {
  return (
    <textarea className={cx(fieldBase, 'py-2 font-mono text-[12.5px] leading-relaxed', className)} {...p} />
  )
}

export function Select({ className, children, ...p }) {
  return (
    <select className={cx(fieldBase, 'h-9 pr-8 cursor-pointer', className)} {...p}>
      {children}
    </select>
  )
}

export function Field({ label, hint, children }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[12.5px] font-medium text-[var(--ink-2)]">
        {label}
      </span>
      {children}
      {hint ? <span className="mt-1 block text-[11.5px] text-[var(--ink-3)]">{hint}</span> : null}
    </label>
  )
}

/* ---------------- 弹窗与抽屉 ---------------- */
export function Modal({ open, onClose, title, subtitle, children, width = 'max-w-md' }) {
  React.useEffect(() => {
    if (!open) return
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[12vh]" role="dialog" aria-modal="true">
      <div className="fixed inset-0 bg-[var(--bg-overlay)] backdrop-blur-[2px] animate-fade" onClick={onClose} />
      <div
        className={cx(
          'relative w-full rounded-xl border border-[var(--border-1)] bg-[var(--bg-modal)] shadow-[var(--shadow-lg)] animate-rise',
          width
        )}
      >
        <div className="p-5">
          {title ? <h3 className="text-[15px] font-semibold text-[var(--ink-1)]">{title}</h3> : null}
          {subtitle ? <p className="mt-1 text-[12.5px] text-[var(--ink-2)]">{subtitle}</p> : null}
          <div className={title || subtitle ? 'mt-4' : ''}>{children}</div>
        </div>
      </div>
    </div>
  )
}

export function ConfirmDialog({
  open,
  title = '确认操作',
  message,
  confirmLabel = '确认删除',
  cancelLabel = '取消',
  danger = true,
  busy = false,
  onConfirm,
  onCancel,
}) {
  return (
    <Modal open={open} onClose={busy ? undefined : onCancel} title={title} subtitle={message} width="max-w-sm">
      <div className="flex justify-end gap-2">
        <Button variant="secondary" size="sm" onClick={onCancel} disabled={busy}>
          {cancelLabel}
        </Button>
        <Button variant={danger ? 'dangerSolid' : 'primary'} size="sm" onClick={onConfirm} disabled={busy}>
          {busy ? <Spinner className="border-white/40 border-t-white" /> : null}
          {confirmLabel}
        </Button>
      </div>
    </Modal>
  )
}

export function Drawer({ open, onClose, header, footer, children, width = 'max-w-2xl' }) {
  React.useEffect(() => {
    if (!open) return
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true">
      <div className="fixed inset-0 bg-[var(--bg-overlay)] backdrop-blur-[2px] animate-fade" onClick={onClose} />
      <div
        className={cx(
          'relative flex h-full w-full flex-col border-l border-[var(--border-1)] bg-[var(--bg-modal)] shadow-[var(--shadow-lg)] animate-rise',
          width
        )}
      >
        {header ? (
          <div className="flex items-center justify-between gap-3 border-b border-[var(--border-1)] px-5 py-3.5">
            {header}
          </div>
        ) : null}
        <div className="scroll-thin flex-1 overflow-auto p-5">{children}</div>
        {footer ? <div className="border-t border-[var(--border-1)] px-5 py-3.5">{footer}</div> : null}
      </div>
    </div>
  )
}

/* ---------------- 其他 ---------------- */
export function Empty({ title, hint, action }) {
  return (
    <div className="flex flex-col items-center justify-center gap-1.5 py-12 text-center">
      <div className="mb-1.5 grid size-10 place-items-center rounded-xl border border-[var(--border-1)] bg-[var(--bg-subtle)] text-[var(--ink-3)]">
        <svg viewBox="0 0 24 24" className="size-4.5" fill="none" stroke="currentColor" strokeWidth="1.75">
          <path d="M4 7h16M4 12h10M4 17h6" strokeLinecap="round" />
        </svg>
      </div>
      <p className="text-[13.5px] font-medium text-[var(--ink-2)]">{title}</p>
      {hint ? <p className="max-w-sm text-[12px] text-[var(--ink-3)]">{hint}</p> : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  )
}

export function Spinner({ className }) {
  return (
    <span
      className={cx(
        'inline-block size-3.5 animate-spin rounded-full border-2 border-[var(--accent-soft)] border-t-[var(--accent)]',
        className
      )}
    />
  )
}

async function copyText(text) {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(text)
    return
  }
  const ta = document.createElement('textarea')
  ta.value = text
  ta.style.position = 'fixed'
  ta.style.opacity = '0'
  document.body.appendChild(ta)
  ta.select()
  document.execCommand('copy')
  ta.remove()
}

export function CopyButton({ text, label = '复制', variant = 'subtle', size = 'sm', className }) {
  const [done, setDone] = React.useState(false)
  return (
    <Button
      variant={variant}
      size={size}
      className={className}
      onClick={async () => {
        try {
          await copyText(String(text ?? ''))
          setDone(true)
          setTimeout(() => setDone(false), 1400)
        } catch {
          /* 剪贴板不可用时静默 */
        }
      }}
    >
      {done ? (
        <svg viewBox="0 0 16 16" className="size-3.5 text-[var(--ok-text)]" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M3 8.5l3 3 7-7" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      ) : (
        <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="1.5">
          <rect x="5.5" y="5.5" width="8" height="8" rx="1.5" />
          <path d="M10.5 5.5V3.8c0-.7-.6-1.3-1.3-1.3H3.8c-.7 0-1.3.6-1.3 1.3v5.4c0 .7.6 1.3 1.3 1.3h1.7" />
        </svg>
      )}
      {done ? '已复制' : label}
    </Button>
  )
}

export function relTime(ts) {
  if (!ts) return '—'
  const s = Math.floor(Date.now() / 1000 - ts)
  if (s < 0) {
    const f = Math.abs(s)
    if (f < 60) return `${f} 秒后`
    if (f < 3600) return `${Math.floor(f / 60)} 分钟后`
    if (f < 86400) return `${Math.floor(f / 3600)} 小时后`
    return `${Math.floor(f / 86400)} 天后`
  }
  if (s < 5) return '刚刚'
  if (s < 60) return `${s} 秒前`
  if (s < 3600) return `${Math.floor(s / 60)} 分钟前`
  if (s < 86400) return `${Math.floor(s / 3600)} 小时前`
  return `${Math.floor(s / 86400)} 天前`
}

export function absTime(ts) {
  if (!ts) return '—'
  const d = new Date(ts * 1000)
  return d.toLocaleString('zh-CN', { hour12: false })
}
