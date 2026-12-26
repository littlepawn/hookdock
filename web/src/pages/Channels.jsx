import React from 'react'
import { api } from '../api.js'
import {
  Badge,
  Button,
  Card,
  CardBody,
  CardTitle,
  ConfirmDialog,
  Empty,
  Field,
  Input,
  Select,
  Spinner,
  Textarea,
  cx,
  relTime,
} from '../components/ui.jsx'

const GROUP_LABEL = { domestic: '国内', international: '国际', generic: '通用' }

function defaultsFor(def) {
  const cfg = {}
  for (const f of def?.fields || []) {
    cfg[f.key] = f.default || ''
  }
  return cfg
}

function ConfigField({ f, value, onChange }) {
  if (f.type === 'select') {
    return (
      <Field label={f.label} hint={f.help}>
        <Select value={value || ''} onChange={(e) => onChange(e.target.value)}>
          {!f.required ? <option value="">默认</option> : null}
          {(f.options || []).map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </Select>
      </Field>
    )
  }
  if (f.type === 'textarea') {
    return (
      <Field label={f.label} hint={f.help}>
        <Textarea
          rows={3}
          value={value || ''}
          placeholder={f.placeholder}
          onChange={(e) => onChange(e.target.value)}
        />
      </Field>
    )
  }
  const inputType = f.type === 'password' || f.secret ? 'password' : f.type === 'number' ? 'number' : 'text'
  return (
    <Field label={f.label} hint={f.help}>
      <Input
        type={inputType}
        value={value || ''}
        placeholder={f.placeholder}
        onChange={(e) => onChange(e.target.value)}
      />
    </Field>
  )
}

function ChannelForm({ channel, types, onDone, onCancel, trigger }) {
  const editing = !!channel
  const [open, setOpen] = React.useState(false)
  const [busy, setBusy] = React.useState(false)
  const [err, setErr] = React.useState('')
  const [name, setName] = React.useState('')
  const [type, setType] = React.useState('bark')
  const [config, setConfig] = React.useState({})
  const [enabled, setEnabled] = React.useState(true)

  const def = types.find((t) => t.type === type)
  const setCfg = (k, v) => setConfig((c) => ({ ...c, [k]: v }))

  const openForm = () => {
    if (editing) {
      setName(channel.name)
      setType(channel.type)
      setConfig({ ...(channel.config || {}) })
      setEnabled(!!channel.enabled)
    } else {
      setName('')
      setType(types[0]?.type || 'bark')
      setConfig(defaultsFor(types[0]))
      setEnabled(true)
    }
    setErr('')
    setOpen(true)
  }

  const changeType = (v) => {
    setType(v)
    const d = types.find((t) => t.type === v)
    setConfig(editing && v === channel.type ? { ...(channel.config || {}) } : defaultsFor(d))
  }

  if (!open) {
    return trigger ? (
      <span className="inline-flex" onClick={openForm}>
        {trigger}
      </span>
    ) : (
      <Button variant="primary" onClick={openForm}>
        新建渠道
      </Button>
    )
  }

  const submit = async () => {
    setBusy(true)
    setErr('')
    const body = { name, type, config, enabled }
    try {
      if (editing) await api.updateChannel(channel.id, body)
      else await api.createChannel(body)
      setOpen(false)
      onDone && onDone()
    } catch (e) {
      setErr(e.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card className="w-full">
      <CardBody>
        <CardTitle hint={editing ? `渠道 ${channel.id}` : '配置一次，可被多个任务复用'}>
          {editing ? '编辑推送渠道' : '新建推送渠道'}
        </CardTitle>
        <div className="grid gap-3 md:grid-cols-2">
          <Field label="渠道名">
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="我的 iPhone / 运维群" />
          </Field>
          <Field label="类型" hint={def?.desc}>
            <Select value={type} onChange={(e) => changeType(e.target.value)}>
              {['domestic', 'international', 'generic'].map((g) => {
                const list = types.filter((t) => t.group === g)
                if (!list.length) return null
                return (
                  <optgroup key={g} label={GROUP_LABEL[g]}>
                    {list.map((t) => (
                      <option key={t.type} value={t.type}>
                        {t.label}
                      </option>
                    ))}
                  </optgroup>
                )
              })}
            </Select>
          </Field>
          {(def?.fields || []).map((f) => (
            <div key={f.key} className={f.type === 'textarea' ? 'md:col-span-2' : ''}>
              <ConfigField f={f} value={config[f.key]} onChange={(v) => setCfg(f.key, v)} />
            </div>
          ))}
        </div>
        <label className="mt-3 flex cursor-pointer items-center gap-2 text-[13px] text-[var(--ink-1)]">
          <input
            type="checkbox"
            checked={enabled}
            onChange={(e) => setEnabled(e.target.checked)}
            className="size-4 accent-[var(--accent)]"
          />
          启用
        </label>
        {err ? (
          <p role="alert" className="mt-3 rounded-lg border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3 py-2 text-[12.5px] text-[var(--danger-text)]">
            {err}
          </p>
        ) : null}
        <div className="mt-4 flex gap-2">
          <Button variant="primary" onClick={submit} disabled={busy}>
            {busy ? <Spinner className="border-white/40 border-t-white" /> : null}
            {editing ? '保存' : '创建'}
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              setOpen(false)
              onCancel && onCancel()
            }}
          >
            取消
          </Button>
        </div>
      </CardBody>
    </Card>
  )
}

function ChannelCard({ ch, typeMeta, types, onChanged }) {
  const [busy, setBusy] = React.useState('')
  const [msg, setMsg] = React.useState(null)
  const [confirmDel, setConfirmDel] = React.useState(false)

  const test = async () => {
    setBusy('test')
    setMsg(null)
    try {
      await api.testChannel(ch.id)
      setMsg({ ok: true, text: '测试消息已发送' })
    } catch (e) {
      setMsg({ ok: false, text: e.message })
    } finally {
      setBusy('')
      onChanged && onChanged()
    }
  }

  return (
    <Card hover className="flex flex-col">
      <CardBody className="flex flex-1 flex-col">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="truncate text-[15px] font-semibold text-[var(--ink-1)]">{ch.name}</h2>
            <p className="mt-0.5 text-[12px] text-[var(--ink-3)]">
              {typeMeta?.label || ch.type}
              {typeMeta?.group ? ` · ${GROUP_LABEL[typeMeta.group]}` : ''}
            </p>
          </div>
          <Badge tone={ch.enabled ? 'green' : 'gray'}>{ch.enabled ? '启用' : '停用'}</Badge>
        </div>

        <p className="mt-3 text-[12px] text-[var(--ink-3)] tabular-nums">
          {ch.last_sent_at ? `最近发送 ${relTime(ch.last_sent_at)}` : '尚未发送过消息'}
        </p>

        {ch.last_error ? (
          <p className="mt-1.5 rounded-lg bg-[var(--danger-bg)] px-2.5 py-1.5 text-[12px] text-[var(--danger-text)] break-all">
            {ch.last_error}
          </p>
        ) : ch.last_sent_at ? (
          <p className="mt-1.5 text-[12px] text-[var(--ok-text)]">最近一次投递正常</p>
        ) : (
          <p className="mt-1.5 text-[12px] text-[var(--ink-3)]">配置就绪，可点击「发送测试」验证连通性</p>
        )}

        {msg ? (
          <p
            className={cx(
              'mt-2 rounded-lg px-2.5 py-1.5 text-[12px] break-all',
              msg.ok ? 'bg-[var(--ok-bg)] text-[var(--ok-text)]' : 'bg-[var(--danger-bg)] text-[var(--danger-text)]'
            )}
          >
            {msg.text}
          </p>
        ) : null}

        <div className="mt-auto flex flex-wrap items-center gap-1.5 border-t border-[var(--border-1)] pt-3 mt-4">
          <Button variant="primary" size="sm" disabled={!!busy} onClick={test}>
            {busy === 'test' ? <Spinner className="border-white/40 border-t-white" /> : null}
            发送测试
          </Button>
          <ChannelForm
            channel={ch}
            types={types}
            onDone={onChanged}
            trigger={
              <Button variant="secondary" size="sm">
                编辑
              </Button>
            }
          />
          <Button variant="danger" size="sm" className="ml-auto" onClick={() => setConfirmDel(true)}>
            删除
          </Button>
        </div>
      </CardBody>

      <ConfirmDialog
        open={confirmDel}
        title={`删除渠道「${ch.name}」？`}
        message="已绑定此渠道的任务将不再收到该渠道的推送通知。"
        onCancel={() => setConfirmDel(false)}
        onConfirm={async () => {
          try {
            await api.deleteChannel(ch.id)
            setConfirmDel(false)
            onChanged && onChanged()
          } catch (e) {
            setMsg({ ok: false, text: e.message })
            setConfirmDel(false)
          }
        }}
      />
    </Card>
  )
}

export default function Channels() {
  const [channels, setChannels] = React.useState(null)
  const [types, setTypes] = React.useState([])
  const [err, setErr] = React.useState('')

  const load = React.useCallback(async () => {
    try {
      const [cs, ts] = await Promise.all([api.channels(), api.channelTypes()])
      setChannels(cs || [])
      setTypes(ts?.types || [])
      setErr('')
    } catch (e) {
      setErr(e.message)
    }
  }, [])

  React.useEffect(() => {
    load()
  }, [load])

  const typeMap = Object.fromEntries(types.map((t) => [t.type, t]))

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[20px] font-semibold tracking-tight text-[var(--ink-1)]">推送渠道</h1>
          <p className="mt-1 text-[13px] text-[var(--ink-2)]">
            内置 13 种国内外通知渠道。在「任务」页给任务绑定渠道，支持成功 / 失败分别通知。
          </p>
        </div>
        {types.length > 0 ? <ChannelForm types={types} onDone={load} /> : null}
      </div>

      {err ? (
        <Card className="p-4">
          <p className="text-[13px] text-[var(--danger-text)]">{err}</p>
        </Card>
      ) : null}

      {!channels ? (
        <div className="flex items-center gap-2 py-16 text-[13px] text-[var(--ink-2)]">
          <Spinner /> 加载中…
        </div>
      ) : channels.length === 0 ? (
        <Card>
          <Empty title="还没有推送渠道" hint="点右上角「新建渠道」，添加 Bark / 企微 / 钉钉 / 飞书 / Telegram 等通知方式" />
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {channels.map((ch) => (
            <ChannelCard
              key={ch.id}
              ch={ch}
              typeMeta={typeMap[ch.type]}
              types={types}
              onChanged={load}
            />
          ))}
        </div>
      )}
    </div>
  )
}
