import React from 'react'
import { api } from '../api.js'
import {
  Badge,
  Button,
  Card,
  CardBody,
  ConfirmDialog,
  CopyButton,
  Empty,
  Field,
  Input,
  Spinner,
  Textarea,
  cx,
  relTime,
} from '../components/ui.jsx'

const roleTone = {
  sender: 'blue',
  trigger: 'green',
  operator: 'yellow',
  admin: 'red',
}
const roleDesc = {
  sender: '只能发送 webhook',
  trigger: '发送 webhook + 请求里带任务创建',
  operator: '发送 + 查看请求与任务',
  admin: '全部权限（含令牌管理）',
}

function PermGrid({ perms, labels, onToggle, disabled }) {
  return (
    <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
      {Object.entries(labels).map(([perm, label]) => {
        const on = perms.includes(perm)
        return (
          <button
            key={perm}
            type="button"
            disabled={disabled}
            aria-pressed={on}
            onClick={() => onToggle(perm)}
            className={cx(
              'flex items-start gap-2 rounded-lg border px-2.5 py-2 text-left transition-colors',
              'disabled:cursor-not-allowed disabled:opacity-50',
              on
                ? 'border-[var(--accent-border)] bg-[var(--accent-soft)]'
                : 'border-[var(--border-1)] bg-[var(--bg-canvas)] hover:border-[var(--border-2)]'
            )}
          >
            <span
              className={cx(
                'mt-[3px] grid size-3.5 shrink-0 place-items-center rounded-[4px] border transition-colors',
                on ? 'border-[var(--accent)] bg-[var(--accent)] text-white' : 'border-[var(--border-2)] bg-[var(--bg-surface)]'
              )}
            >
              {on ? (
                <svg viewBox="0 0 12 12" className="size-2.5" fill="none" stroke="currentColor" strokeWidth="2.4">
                  <path d="M2.5 6.2 5 8.6l4.5-5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              ) : null}
            </span>
            <span className="min-w-0">
              <span className="block font-mono text-[11px] text-[var(--ink-3)]">{perm}</span>
              <span className="block text-[12px] leading-tight text-[var(--ink-1)]">{label}</span>
            </span>
          </button>
        )
      })}
    </div>
  )
}

function TokenForm({ initial, endpoints, meta, onDone, onCancel }) {
  const editing = !!initial
  const [name, setName] = React.useState(initial?.name || '')
  const [role, setRole] = React.useState(initial?.role || 'sender')
  const [perms, setPerms] = React.useState(() => {
    if (initial?.perms) return initial.perms
    const found = (meta?.roles || []).find((r) => r.role === (initial?.role || 'sender'))
    return found?.perms || []
  })
  const [scopes, setScopes] = React.useState(initial?.scopes || [])
  const [note, setNote] = React.useState(initial?.note || '')
  const [enabled, setEnabled] = React.useState(initial ? initial.enabled : true)
  const [busy, setBusy] = React.useState(false)
  const [err, setErr] = React.useState('')

  const rolePermsMap = {}
  ;(meta?.roles || []).forEach((r) => {
    rolePermsMap[r.role] = r.perms
  })

  const pickRole = (r) => {
    setRole(r)
    setPerms(rolePermsMap[r] || [])
  }
  const togglePerm = (p) =>
    setPerms((cur) => (cur.includes(p) ? cur.filter((x) => x !== p) : [...cur, p]))
  const toggleScope = (s) =>
    setScopes((cur) => (cur.includes(s) ? cur.filter((x) => x !== s) : [...cur, s]))

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setErr('')
    try {
      const body = { name: name.trim(), role, perms, scopes, note: note.trim(), enabled }
      if (editing) {
        await api.updateToken(initial.id, body)
        onDone(null)
      } else {
        const res = await api.createToken(body)
        onDone(res?.plain || null)
      }
    } catch (ex) {
      setErr(ex.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label="名称" hint="给谁用、干什么">
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            maxLength={200}
            placeholder="例如：ci-deploy 只发 webhook"
          />
        </Field>
        <Field label="角色预设" hint={roleDesc[role]}>
          <div className="flex flex-wrap gap-1.5">
            {(meta?.roles || []).map((r) => (
              <button
                key={r.role}
                type="button"
                aria-pressed={role === r.role}
                onClick={() => pickRole(r.role)}
                className={cx(
                  'h-8 rounded-lg border px-2.5 text-[12.5px] font-medium transition-colors',
                  role === r.role
                    ? 'border-[var(--accent)] bg-[var(--accent)] text-white'
                    : 'border-[var(--border-1)] bg-[var(--bg-surface)] text-[var(--ink-2)] hover:border-[var(--border-2)]'
                )}
              >
                {r.role}
              </button>
            ))}
          </div>
        </Field>
      </div>

      <Field label="权限" hint="选角色已预填，可再细粒度勾选">
        <PermGrid perms={perms} labels={meta?.perm_labels || {}} onToggle={togglePerm} />
      </Field>

      <Field label="端点作用域" hint="不勾选 = 不限制（可访问所有端点）">
        <div className="flex flex-wrap gap-1.5">
          {(endpoints || []).map((ep) => {
            const on = scopes.includes(ep.slug)
            return (
              <button
                key={ep.slug}
                type="button"
                aria-pressed={on}
                onClick={() => toggleScope(ep.slug)}
                className={cx(
                  'inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 font-mono text-[12px] transition-colors',
                  on
                    ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                    : 'border-[var(--border-1)] bg-[var(--bg-surface)] text-[var(--ink-2)] hover:border-[var(--border-2)]'
                )}
              >
                {on ? '✓ ' : ''}
                {ep.slug}
              </button>
            )
          })}
          {!endpoints?.length ? <span className="text-[12px] text-[var(--ink-3)]">暂无端点</span> : null}
        </div>
      </Field>

      <Field label="备注（可选）">
        <Textarea
          rows={2}
          className="font-sans text-[13px]"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="用途、联系人、轮换计划…"
        />
      </Field>

      <label className="flex cursor-pointer items-center gap-2 text-[13px] text-[var(--ink-1)]">
        <input
          type="checkbox"
          checked={enabled}
          onChange={(e) => setEnabled(e.target.checked)}
          className="size-4 accent-[var(--accent)]"
        />
        启用此令牌
      </label>

      {err ? (
        <p role="alert" className="rounded-lg border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3 py-2 text-[12.5px] text-[var(--danger-text)]">
          {err}
        </p>
      ) : null}

      <div className="flex justify-end gap-2 pt-1">
        <Button type="button" variant="secondary" onClick={onCancel}>
          取消
        </Button>
        <Button type="submit" variant="primary" disabled={busy || !name.trim()}>
          {busy ? <Spinner className="border-white/40 border-t-white" /> : null}
          {busy ? '保存中…' : editing ? '保存修改' : '创建令牌'}
        </Button>
      </div>
    </form>
  )
}

function CreatedPanel({ plain, onClose }) {
  return (
    <div
      role="alert"
      className="rounded-xl border border-[var(--ok-border)] bg-[var(--ok-bg)] p-4 animate-rise"
    >
      <p className="text-[13.5px] font-semibold text-[var(--ok-text)]">
        令牌已创建 —— 明文只显示这一次，请立即复制保存
      </p>
      <div className="mt-2.5 flex flex-wrap items-center gap-2">
        <code className="min-w-0 flex-1 break-all rounded-lg border border-[var(--border-1)] bg-[var(--bg-surface)] px-3 py-2 font-mono text-[12.5px] text-[var(--ink-1)]">
          {plain}
        </code>
        <CopyButton text={plain} label="复制明文" variant="primary" size="sm" />
      </div>
      <p className="mt-2 text-[12px] text-[var(--ink-2)]">
        服务端只保存 sha256 摘要。调用方式：<code className="font-mono text-[11.5px]">X-Api-Token: &lt;明文&gt;</code>
      </p>
      <div className="mt-3 text-right">
        <Button variant="secondary" size="sm" onClick={onClose}>
          我已保存，关闭
        </Button>
      </div>
    </div>
  )
}

export default function Tokens() {
  const [data, setData] = React.useState(null)
  const [endpoints, setEndpoints] = React.useState([])
  const [loading, setLoading] = React.useState(true)
  const [err, setErr] = React.useState('')
  const [creating, setCreating] = React.useState(false)
  const [editing, setEditing] = React.useState(null)
  const [created, setCreated] = React.useState(null)
  const [confirmDel, setConfirmDel] = React.useState(null)
  const [me, setMe] = React.useState(null)

  const load = React.useCallback(async () => {
    try {
      setErr('')
      const [d, eps, w] = await Promise.all([api.tokens(), api.endpoints(), api.whoami()])
      setData(d)
      setEndpoints(eps)
      setMe(w?.me || null)
    } catch (ex) {
      setErr(ex.message)
    } finally {
      setLoading(false)
    }
  }, [])

  React.useEffect(() => {
    load()
  }, [load])

  const canManage = me && (me.perms || []).includes('token.manage')

  const toggleEnabled = async (t) => {
    await api.updateToken(t.id, { enabled: !t.enabled })
    load()
  }

  const doDelete = async () => {
    if (!confirmDel) return
    await api.deleteToken(confirmDel.id)
    setConfirmDel(null)
    load()
  }

  if (loading) {
    return (
      <div className="flex justify-center py-24">
        <Spinner />
      </div>
    )
  }
  if (err) return <Empty title="加载失败" hint={err} />

  const tokens = data?.tokens || []

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[20px] font-semibold tracking-tight text-[var(--ink-1)]">访问令牌</h1>
          <p className="mt-1 text-[13px] text-[var(--ink-2)]">
            给不同调用方发不同钥匙：可限制仅发 webhook、允许内联下单建任务或限定端点作用域。库内只存 sha256。
          </p>
        </div>
        {canManage !== false ? (
          <Button
            variant="primary"
            onClick={() => {
              setCreating(true)
              setEditing(null)
              setCreated(null)
            }}
          >
            新建令牌
          </Button>
        ) : null}
      </div>

      {created ? <CreatedPanel plain={created} onClose={() => setCreated(null)} /> : null}

      {creating || editing ? (
        <Card>
          <CardBody>
            <h2 className="mb-4 text-[15px] font-semibold text-[var(--ink-1)]">
              {editing ? `编辑令牌 · ${editing.prefix}…` : '新建令牌'}
            </h2>
            <TokenForm
              initial={editing}
              endpoints={endpoints}
              meta={data}
              onDone={(plain) => {
                if (plain) setCreated(plain)
                setCreating(false)
                setEditing(null)
                load()
              }}
              onCancel={() => {
                setCreating(false)
                setEditing(null)
              }}
            />
          </CardBody>
        </Card>
      ) : null}

      {canManage === false ? (
        <Card>
          <Empty title="没有令牌管理权限" hint="当前身份缺少 token.manage 权限" />
        </Card>
      ) : tokens.length === 0 ? (
        <Card>
          <Empty title="还没有令牌" hint="创建第一个令牌后，所有管理接口与 webhook 都将要求携带它" />
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {tokens.map((t) => (
            <Card key={t.id} hover>
              <CardBody>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="truncate text-[14.5px] font-semibold text-[var(--ink-1)]">{t.name}</h3>
                      <Badge tone={roleTone[t.role] || 'gray'}>{t.role}</Badge>
                      {!t.enabled ? <Badge tone="red">已停用</Badge> : null}
                    </div>
                    <p className="mt-1 font-mono text-[11.5px] text-[var(--ink-3)]">{t.prefix}…</p>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <Button variant="secondary" size="xs" onClick={() => { setEditing(t); setCreating(false) }}>
                      编辑
                    </Button>
                    <Button variant="ghost" size="xs" onClick={() => toggleEnabled(t)}>
                      {t.enabled ? '停用' : '启用'}
                    </Button>
                    <Button variant="danger" size="xs" onClick={() => setConfirmDel(t)}>
                      删除
                    </Button>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap gap-1">
                  {((t.perms && t.perms.length)
                    ? t.perms
                    : ((data?.roles || []).find((r) => r.role === t.role)?.perms || [])
                  ).map((p) => (
                    <span
                      key={p}
                      className="rounded-md border border-[var(--border-1)] bg-[var(--bg-subtle)] px-1.5 py-0.5 font-mono text-[10.5px] text-[var(--ink-2)]"
                    >
                      {p}
                    </span>
                  ))}
                </div>

                <p className="mt-3 text-[12px] text-[var(--ink-3)] tabular-nums">
                  作用域：{t.scopes && t.scopes.length ? t.scopes.join(', ') : '全部端点'} ·{' '}
                  {t.last_used_at ? `最近使用 ${relTime(t.last_used_at)}` : '从未使用'}
                </p>
                {t.note ? <p className="mt-1 text-[12px] text-[var(--ink-2)]">{t.note}</p> : null}
              </CardBody>
            </Card>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={!!confirmDel}
        title={`删除令牌「${confirmDel?.name || ''}」？`}
        message="使用此令牌的调用方会立刻收到 401，此操作不可恢复。"
        onCancel={() => setConfirmDel(null)}
        onConfirm={doDelete}
      />
    </div>
  )
}
