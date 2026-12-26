import React from 'react'
import { api } from '../api.js'
import { Link } from '../router.jsx'
import {
  Badge,
  Button,
  Card,
  CardBody,
  CardTitle,
  CopyButton,
  Empty,
  Field,
  Input,
  Select,
  Spinner,
  Textarea,
} from '../components/ui.jsx'

function randomSecret() {
  const bytes = new Uint8Array(24)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

function NewEndpointForm({ onDone }) {
  const [open, setOpen] = React.useState(false)
  const [busy, setBusy] = React.useState(false)
  const [err, setErr] = React.useState('')
  const [f, setF] = React.useState({
    slug: '',
    title: '',
    description: '',
    auth: 'none',
    secret: '',
    max_body: 1048576,
    retain_days: 30,
    rate_limit: 0,
    enabled: true,
  })

  const set = (k) => (e) => setF((cur) => ({ ...cur, [k]: e.target.value }))

  if (!open) {
    return (
      <Button variant="primary" onClick={() => setOpen(true)}>
        新建端点
      </Button>
    )
  }

  const submit = async () => {
    setErr('')
    if (f.auth !== 'none' && !f.secret.trim()) {
      setErr('鉴权方式为 token / hmac 时必须填写或生成密钥')
      return
    }
    setBusy(true)
    try {
      await api.createEndpoint({
        ...f,
        slug: f.slug.trim(),
        max_body: Number(f.max_body) || 1048576,
        retain_days: Number(f.retain_days) || 30,
        rate_limit: Number(f.rate_limit) || 0,
      })
      setOpen(false)
      setF({
        slug: '',
        title: '',
        description: '',
        auth: 'none',
        secret: '',
        max_body: 1048576,
        retain_days: 30,
        rate_limit: 0,
        enabled: true,
      })
      onDone()
    } catch (e) {
      setErr(e.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card className="w-full">
      <CardBody>
        <CardTitle hint="slug 即对外路径 /hook/<slug>">新建端点</CardTitle>
        <div className="grid gap-3.5 md:grid-cols-2">
          <Field label="slug" hint="仅小写字母、数字、连字符与下划线">
            <Input value={f.slug} onChange={set('slug')} placeholder="github" className="font-mono text-[13px]" />
          </Field>
          <Field label="名称">
            <Input value={f.title} onChange={set('title')} placeholder="GitHub 推送" />
          </Field>
          <Field label="鉴权方式">
            <Select value={f.auth} onChange={set('auth')}>
              <option value="none">无（仅依赖 API 令牌层）</option>
              <option value="token">令牌（X-Hook-Token）</option>
              <option value="hmac">HMAC-SHA256（X-Hub-Signature-256）</option>
            </Select>
          </Field>
          <Field
            label="密钥"
            hint={f.auth === 'none' ? '无鉴权时忽略' : '必填，点击右侧可生成高强度随机串'}
          >
            <div className="flex gap-2">
              <Input
                type="password"
                value={f.secret}
                onChange={set('secret')}
                placeholder={f.auth === 'none' ? '无需填写' : '输入或生成密钥'}
                disabled={f.auth === 'none'}
              />
              {f.auth !== 'none' ? (
                <Button
                  variant="secondary"
                  size="sm"
                  className="shrink-0 h-9"
                  onClick={() => setF((cur) => ({ ...cur, secret: randomSecret() }))}
                >
                  随机生成
                </Button>
              ) : null}
            </div>
          </Field>
          <Field label="Body 上限（字节）">
            <Input type="number" value={f.max_body} onChange={set('max_body')} />
          </Field>
          <Field label="保留天数">
            <Input type="number" value={f.retain_days} onChange={set('retain_days')} />
          </Field>
          <Field label="限流（次/分钟，0=不限）">
            <Input type="number" value={f.rate_limit} onChange={set('rate_limit')} />
          </Field>
          <div className="md:col-span-2">
            <Field label="描述">
              <Textarea
                rows={2}
                className="font-sans text-[13px]"
                value={f.description}
                onChange={set('description')}
                placeholder="这个端点接收什么服务发来的请求"
              />
            </Field>
          </div>
        </div>
        {err ? (
          <p role="alert" className="mt-3 rounded-lg border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3 py-2 text-[12.5px] text-[var(--danger-text)]">
            {err}
          </p>
        ) : null}
        <div className="mt-4 flex gap-2">
          <Button variant="primary" onClick={submit} disabled={busy || !f.slug.trim()}>
            {busy ? <Spinner className="border-white/40 border-t-white" /> : null}
            创建端点
          </Button>
          <Button variant="secondary" onClick={() => setOpen(false)}>
            取消
          </Button>
        </div>
      </CardBody>
    </Card>
  )
}

export default function Endpoints() {
  const [eps, setEps] = React.useState(null)
  const [err, setErr] = React.useState('')
  const [busyId, setBusyId] = React.useState(0)
  const origin = typeof window !== 'undefined' ? window.location.origin : ''

  const load = React.useCallback(async () => {
    try {
      setEps(await api.endpoints())
      setErr('')
    } catch (e) {
      setErr(e.message)
    }
  }, [])

  React.useEffect(() => {
    load()
  }, [load])

  const toggleEnabled = async (e) => {
    setBusyId(e.id)
    try {
      await api.updateEndpoint(e.slug, { enabled: !e.enabled })
      await load()
    } catch (ex) {
      setErr(ex.message)
    } finally {
      setBusyId(0)
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[20px] font-semibold tracking-tight text-[var(--ink-1)]">端点</h1>
          <p className="mt-1 text-[13px] text-[var(--ink-2)]">
            每个端点对应一条对外 URL，收到的请求全量留档，规则命中时自动生成定时任务。
          </p>
        </div>
        <NewEndpointForm onDone={load} />
      </div>

      {err ? (
        <Card className="p-4">
          <p className="text-[13px] text-[var(--danger-text)]">操作或加载失败：{err}</p>
        </Card>
      ) : null}

      {!eps ? (
        <div className="flex items-center gap-2 py-16 text-[13px] text-[var(--ink-2)]">
          <Spinner /> 加载中…
        </div>
      ) : eps.length === 0 ? (
        <Card>
          <Empty title="还没有端点" hint="点右上角「新建端点」创建第一个接收地址" />
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {eps.map((e) => {
            const url = `${origin}/hook/${e.slug}`
            return (
              <Card key={e.id} hover className="flex flex-col">
                <CardBody className="flex flex-1 flex-col">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <Link
                        to={`/endpoints/${e.slug}`}
                        className="block truncate text-[15px] font-semibold text-[var(--ink-1)] hover:text-[var(--accent-text)]"
                      >
                        {e.title || e.slug}
                      </Link>
                      <p className="mt-0.5 truncate font-mono text-[11.5px] text-[var(--ink-3)]">
                        /hook/{e.slug}
                      </p>
                    </div>
                    <Badge tone={e.enabled ? 'green' : 'gray'}>
                      {e.enabled ? '启用' : '停用'}
                    </Badge>
                  </div>

                  <p className="mt-2.5 line-clamp-2 min-h-[2.4rem] text-[12.5px] leading-relaxed text-[var(--ink-2)]">
                    {e.description || '暂无描述'}
                  </p>

                  <div className="mt-3 flex flex-wrap gap-1.5 tabular-nums">
                    <Badge tone={e.auth === 'none' ? 'gray' : 'blue'}>鉴权 {e.auth}</Badge>
                    <Badge tone="gray">限流 {e.rate_limit || '不限'}</Badge>
                    <Badge tone="gray">保留 {e.retain_days} 天</Badge>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-[var(--border-1)] pt-3">
                    <Link
                      to={`/endpoints/${e.slug}`}
                      className="inline-flex h-8 items-center rounded-lg bg-[var(--accent)] px-3 text-[12.5px] font-medium text-white transition-colors hover:bg-[var(--accent-hover)]"
                    >
                      打开详情
                    </Link>
                    <CopyButton text={url} label="复制地址" variant="secondary" size="sm" />
                    <Button
                      variant="ghost"
                      size="sm"
                      className="ml-auto"
                      disabled={busyId === e.id}
                      onClick={() => toggleEnabled(e)}
                    >
                      {busyId === e.id ? <Spinner /> : null}
                      {e.enabled ? '停用' : '启用'}
                    </Button>
                  </div>
                </CardBody>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
