import React from 'react'
import { api, getToken, subscribe } from '../api.js'
import { Link, useRouter } from '../router.jsx'
import {
  Badge,
  Button,
  Card,
  CardBody,
  CardTitle,
  ConfirmDialog,
  CopyButton,
  Drawer,
  Empty,
  Field,
  Input,
  Select,
  Spinner,
  Textarea,
  absTime,
  cx,
  relTime,
} from '../components/ui.jsx'

function Code({ children, className }) {
  return (
    <pre
      className={cx(
        'scroll-thin max-h-72 overflow-auto rounded-lg border border-[var(--border-1)] bg-[var(--bg-code)] p-3',
        'font-mono text-[11.5px] leading-relaxed text-[var(--ink-1)] whitespace-pre-wrap break-all',
        className
      )}
    >
      {children}
    </pre>
  )
}

function pretty(s) {
  try {
    return JSON.stringify(JSON.parse(s), null, 2)
  } catch {
    return s || ''
  }
}

function firstBodyKey(payload) {
  try {
    const obj = JSON.parse(payload)
    if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
      const k = Object.keys(obj)[0]
      if (k) return { path: k, value: String(obj[k] ?? '') }
    }
  } catch {
    /* 忽略 */
  }
  return { path: 'action', value: 'deploy' }
}

function buildCurlForRequest(r, origin) {
  const url = `${origin}${r.path}${r.query ? `?${r.query}` : ''}`
  const lines = [`curl -X ${r.method || 'POST'} '${url}'`]
  if (r.content_type) lines.push(`  -H 'Content-Type: ${r.content_type}'`)
  if (r.body) {
    const esc = String(r.body).replace(/'/g, `'\\''`)
    lines.push(`  -d '${esc}'`)
  }
  return lines.join(' \\\n')
}

function randomSecret() {
  const bytes = new Uint8Array(24)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

/* ---------------- 请求详情抽屉 ---------------- */
function RequestDetail({ id, origin, onClose, onCreateRule }) {
  const [r, setR] = React.useState(null)
  const [tab, setTab] = React.useState('body')
  const [showJobForm, setShowJobForm] = React.useState(false)
  const [jobForm, setJobForm] = React.useState({
    name: '',
    schedule: '@every 5m',
    cmd: 'echo received; echo "$HOOKDOCK_PAYLOAD"',
  })
  const [busy, setBusy] = React.useState(false)
  const [msg, setMsg] = React.useState(null)

  React.useEffect(() => {
    setR(null)
    setMsg(null)
    setShowJobForm(false)
    setJobForm({
      name: `来自 ${id}`,
      schedule: '@every 5m',
      cmd: 'echo received; echo "$HOOKDOCK_PAYLOAD"',
    })
    api
      .request(id)
      .then(setR)
      .catch((e) => setMsg({ ok: false, text: e.message }))
  }, [id])

  const makeJob = async () => {
    setBusy(true)
    setMsg(null)
    try {
      const job = await api.makeJob(id, {
        name: jobForm.name.trim() || `来自 ${id}`,
        schedule: jobForm.schedule.trim() || '@every 5m',
        exec_argv: JSON.stringify(['/bin/sh', '-c', jobForm.cmd]),
        timeout_sec: 60,
        max_attempts: 3,
      })
      setShowJobForm(false)
      setMsg({ ok: true, text: `已创建任务「${job.name}」，可到任务页继续配置推送与参数` })
    } catch (e) {
      setMsg({ ok: false, text: '创建失败：' + e.message })
    } finally {
      setBusy(false)
    }
  }

  const tabs = [
    ['body', '原始 body'],
    ['payload', '解析后 payload'],
    ['headers', 'Headers'],
    ['meta', '元信息'],
  ]

  return (
    <Drawer
      open={!!id}
      onClose={onClose}
      header={
        <>
          <div className="min-w-0">
            <p className="truncate font-mono text-[12.5px] font-semibold text-[var(--ink-1)]">{id}</p>
            {r ? (
              <p className="mt-0.5 text-[11.5px] text-[var(--ink-3)] tabular-nums">
                {r.method} {r.path} · {absTime(r.received_at)} · {r.remote_ip}
              </p>
            ) : null}
          </div>
          <Button variant="secondary" size="sm" onClick={onClose}>
            关闭
          </Button>
        </>
      }
      footer={
        r ? (
          <div className="space-y-3">
            {showJobForm ? (
              <div className="space-y-2.5 rounded-lg border border-[var(--border-1)] bg-[var(--bg-subtle)] p-3">
                <div className="grid gap-2 sm:grid-cols-2">
                  <Field label="任务名">
                    <Input
                      value={jobForm.name}
                      onChange={(e) => setJobForm((c) => ({ ...c, name: e.target.value }))}
                      className="h-8 text-[12.5px]"
                    />
                  </Field>
                  <Field label="调度">
                    <Input
                      value={jobForm.schedule}
                      onChange={(e) => setJobForm((c) => ({ ...c, schedule: e.target.value }))}
                      className="h-8 font-mono text-[12.5px]"
                    />
                  </Field>
                </div>
                <Field label="Shell 命令">
                  <Textarea
                    rows={2}
                    value={jobForm.cmd}
                    onChange={(e) => setJobForm((c) => ({ ...c, cmd: e.target.value }))}
                  />
                </Field>
                <div className="flex gap-2">
                  <Button variant="primary" size="xs" onClick={makeJob} disabled={busy}>
                    {busy ? <Spinner className="border-white/40 border-t-white" /> : null}
                    确认创建
                  </Button>
                  <Button variant="secondary" size="xs" onClick={() => setShowJobForm(false)}>
                    取消
                  </Button>
                </div>
              </div>
            ) : null}
            {msg ? (
              <p
                className={cx(
                  'rounded-lg px-2.5 py-1.5 text-[12px]',
                  msg.ok ? 'bg-[var(--ok-bg)] text-[var(--ok-text)]' : 'bg-[var(--danger-bg)] text-[var(--danger-text)]'
                )}
              >
                {msg.text}
              </p>
            ) : null}
            <div className="flex flex-wrap gap-2">
              <Button variant="primary" size="sm" onClick={() => setShowJobForm((v) => !v)}>
                转成定时任务
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  const seed = firstBodyKey(r.payload)
                  onCreateRule(seed)
                  onClose()
                }}
              >
                以此建规则
              </Button>
              <CopyButton text={buildCurlForRequest(r, origin)} label="复制 cURL" variant="secondary" size="sm" />
              <CopyButton text={r.payload || r.body || ''} label="复制 payload" variant="ghost" size="sm" />
            </div>
          </div>
        ) : null
      }
    >
      {!r ? (
        <div className="flex items-center justify-center gap-2 py-16 text-[13px] text-[var(--ink-2)]">
          <Spinner /> 加载中…
        </div>
      ) : (
        <div className="space-y-4">
          <div className="inline-flex rounded-lg border border-[var(--border-1)] bg-[var(--bg-subtle)] p-0.5">
            {tabs.map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setTab(k)}
                className={cx(
                  'rounded-md px-2.5 py-1 text-[12px] font-medium transition-colors',
                  tab === k
                    ? 'bg-[var(--bg-surface)] text-[var(--ink-1)] shadow-[var(--shadow-xs)]'
                    : 'text-[var(--ink-2)] hover:text-[var(--ink-1)]'
                )}
              >
                {label}
              </button>
            ))}
          </div>

          {tab === 'body' && (
            <>
              {r.truncated ? (
                <p className="rounded-lg bg-[var(--warn-bg)] px-3 py-1.5 text-[12px] text-[var(--warn-text)]">
                  已按端点上限截断，原始 {r.body_bytes} 字节
                </p>
              ) : null}
              <Code>{r.body || '（空）'}</Code>
            </>
          )}
          {tab === 'payload' && <Code>{pretty(r.payload) || '（空）'}</Code>}
          {tab === 'headers' && <Code>{pretty(r.headers) || '{}'}</Code>}
          {tab === 'meta' && (
            <dl className="divide-y divide-[var(--border-1)] rounded-lg border border-[var(--border-1)] bg-[var(--bg-canvas)] text-[12.5px]">
              {[
                ['方法', r.method],
                ['路径', r.path],
                ['Query', r.query || '—'],
                ['Content-Type', r.content_type || '—'],
                ['来源 IP', r.remote_ip],
                ['User-Agent', r.user_agent || '—'],
                ['鉴权', `${r.auth_kind} · ${r.auth_ok ? '通过' : '失败'}`],
                ['字节数', `${r.body_bytes}`],
                ['接收时间', absTime(r.received_at)],
              ].map(([k, v]) => (
                <div key={k} className="flex gap-3 px-3.5 py-2.5">
                  <dt className="w-28 shrink-0 text-[var(--ink-3)]">{k}</dt>
                  <dd className="min-w-0 flex-1 break-all text-[var(--ink-1)] tabular-nums">{v}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      )}
    </Drawer>
  )
}

/* ---------------- 规则表单 ---------------- */
function RuleForm({ slug, seed, onSeedConsumed, onDone }) {
  const [open, setOpen] = React.useState(false)
  const [busy, setBusy] = React.useState(false)
  const [err, setErr] = React.useState('')
  const [f, setF] = React.useState({
    name: '',
    source: 'body',
    path: 'action',
    op: 'eq',
    value: 'deploy',
    job_name: '',
    schedule: '@every 5m',
    exec_argv: '["/bin/sh","-c","echo hi"]',
    timeout_sec: 60,
    max_attempts: 3,
    mode: 'recurring',
    enabled: true,
  })
  const set = (k) => (e) => setF((cur) => ({ ...cur, [k]: e.target.value }))

  React.useEffect(() => {
    if (seed) {
      setF((cur) => ({
        ...cur,
        source: 'body',
        path: seed.path || 'action',
        op: 'eq',
        value: seed.value ?? '',
        name: cur.name || `当 ${seed.path}=${seed.value}`,
      }))
      setOpen(true)
      onSeedConsumed && onSeedConsumed()
    }
  }, [seed, onSeedConsumed])

  if (!open) {
    return (
      <Button variant="primary" size="sm" onClick={() => setOpen(true)}>
        新增规则
      </Button>
    )
  }

  const submit = async () => {
    setBusy(true)
    setErr('')
    try {
      await api.createRule(slug, {
        ...f,
        timeout_sec: Number(f.timeout_sec) || 60,
        max_attempts: Number(f.max_attempts) || 3,
      })
      setOpen(false)
      onDone()
    } catch (e) {
      setErr(e.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card className="mb-4">
      <CardBody>
        <CardTitle hint="匹配成功会自动生成或刷新任务">新增规则</CardTitle>
        <div className="grid gap-3 md:grid-cols-2">
          <Field label="规则名">
            <Input value={f.name} onChange={set('name')} placeholder="main 分支推送" />
          </Field>
          <Field label="匹配来源">
            <Select value={f.source} onChange={set('source')}>
              <option value="body">body（JSON 字段）</option>
              <option value="query">query 参数</option>
              <option value="header">header</option>
            </Select>
          </Field>
          <Field label="字段路径" hint={f.source === 'body' ? '如 action 或 user.login' : '键名'}>
            <Input value={f.path} onChange={set('path')} className="font-mono text-[13px]" />
          </Field>
          <Field label="比较方式">
            <Select value={f.op} onChange={set('op')}>
              <option value="eq">等于</option>
              <option value="contains">包含</option>
              <option value="prefix">前缀</option>
              <option value="regex">正则</option>
              <option value="exists">存在</option>
            </Select>
          </Field>
          <Field label="比较值">
            <Input value={f.value} onChange={set('value')} disabled={f.op === 'exists'} />
          </Field>
          <Field label="生成的任务名">
            <Input value={f.job_name} onChange={set('job_name')} placeholder="部署检查" />
          </Field>
          <Field
            label="命中后行为"
            hint={f.mode === 'recurring' ? '同一规则只维护一条常驻任务' : '每次请求各建一条一次性任务'}
          >
            <Select value={f.mode} onChange={set('mode')}>
              <option value="recurring">常驻任务（按调度循环执行）</option>
              <option value="per_event">每次事件各建一条</option>
            </Select>
          </Field>
          <Field label="调度" hint="@every 30s / @every 5m / 5 段 cron">
            <Input value={f.schedule} onChange={set('schedule')} className="font-mono text-[13px]" />
          </Field>
          <Field label="超时（秒）">
            <Input type="number" value={f.timeout_sec} onChange={set('timeout_sec')} />
          </Field>
          <Field label="最大尝试次数">
            <Input type="number" value={f.max_attempts} onChange={set('max_attempts')} />
          </Field>
          <div className="md:col-span-2">
            <Field label="执行命令（JSON 字符串数组）" hint="支持 {{ payload.x }} 模板">
              <Textarea rows={2} value={f.exec_argv} onChange={set('exec_argv')} />
            </Field>
          </div>
        </div>
        {err ? (
          <p role="alert" className="mt-3 rounded-lg border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3 py-2 text-[12.5px] text-[var(--danger-text)]">
            {err}
          </p>
        ) : null}
        <div className="mt-4 flex gap-2">
          <Button variant="primary" size="sm" onClick={submit} disabled={busy}>
            {busy ? <Spinner className="border-white/40 border-t-white" /> : null}
            保存规则
          </Button>
          <Button variant="secondary" size="sm" onClick={() => setOpen(false)}>
            取消
          </Button>
        </div>
      </CardBody>
    </Card>
  )
}

/* ---------------- 端点编辑弹窗 ---------------- */
function EditEndpointModal({ ep, open, onClose, onSaved }) {
  const [f, setF] = React.useState({})
  const [busy, setBusy] = React.useState(false)
  const [err, setErr] = React.useState('')

  React.useEffect(() => {
    if (open && ep) {
      setF({
        title: ep.title || '',
        description: ep.description || '',
        auth: ep.auth || 'none',
        secret: ep.secret || '',
        max_body: ep.max_body || 1048576,
        retain_days: ep.retain_days || 30,
        rate_limit: ep.rate_limit || 0,
        enabled: !!ep.enabled,
      })
      setErr('')
    }
  }, [open, ep])

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setErr('')
    try {
      const payload = {
        title: f.title,
        description: f.description,
        auth: f.auth,
        max_body: Number(f.max_body) || 1048576,
        retain_days: Number(f.retain_days) || 30,
        rate_limit: Number(f.rate_limit) || 0,
        enabled: f.enabled,
      }
      if (f.auth !== 'none') payload.secret = f.secret
      await api.updateEndpoint(ep.slug, payload)
      onSaved()
      onClose()
    } catch (ex) {
      setErr(ex.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3.5">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="名称">
          <Input value={f.title || ''} onChange={(e) => setF((c) => ({ ...c, title: e.target.value }))} />
        </Field>
        <Field label="鉴权方式">
          <Select value={f.auth || 'none'} onChange={(e) => setF((c) => ({ ...c, auth: e.target.value }))}>
            <option value="none">无</option>
            <option value="token">令牌（X-Hook-Token）</option>
            <option value="hmac">HMAC-SHA256</option>
          </Select>
        </Field>
        {f.auth !== 'none' ? (
          <div className="sm:col-span-2">
            <Field label="密钥" hint="保留掩码字面量表示不修改原密钥">
              <div className="flex gap-2">
                <Input
                  value={f.secret || ''}
                  onChange={(e) => setF((c) => ({ ...c, secret: e.target.value }))}
                  className="font-mono text-[12.5px]"
                />
                <Button
                  variant="secondary"
                  size="sm"
                  className="shrink-0 h-9"
                  onClick={() => setF((c) => ({ ...c, secret: randomSecret() }))}
                >
                  重置随机串
                </Button>
              </div>
            </Field>
          </div>
        ) : null}
        <Field label="Body 上限（字节）">
          <Input type="number" value={f.max_body ?? 1048576} onChange={(e) => setF((c) => ({ ...c, max_body: e.target.value }))} />
        </Field>
        <Field label="保留天数">
          <Input type="number" value={f.retain_days ?? 30} onChange={(e) => setF((c) => ({ ...c, retain_days: e.target.value }))} />
        </Field>
        <Field label="限流（次/分钟，0=不限）">
          <Input type="number" value={f.rate_limit ?? 0} onChange={(e) => setF((c) => ({ ...c, rate_limit: e.target.value }))} />
        </Field>
        <label className="mt-5 flex cursor-pointer items-center gap-2 text-[13px] text-[var(--ink-1)]">
          <input
            type="checkbox"
            className="size-4 accent-[var(--accent)]"
            checked={!!f.enabled}
            onChange={(e) => setF((c) => ({ ...c, enabled: e.target.checked }))}
          />
          启用接收
        </label>
        <div className="sm:col-span-2">
          <Field label="描述">
            <Textarea
              rows={2}
              className="font-sans text-[13px]"
              value={f.description || ''}
              onChange={(e) => setF((c) => ({ ...c, description: e.target.value }))}
            />
          </Field>
        </div>
      </div>
      {err ? (
        <p role="alert" className="rounded-lg border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3 py-2 text-[12.5px] text-[var(--danger-text)]">
          {err}
        </p>
      ) : null}
      <div className="flex justify-end gap-2 pt-1">
        <Button variant="secondary" size="sm" onClick={onClose}>取消</Button>
        <Button type="submit" variant="primary" size="sm" disabled={busy}>
          {busy ? <Spinner className="border-white/40 border-t-white" /> : null}
          保存配置
        </Button>
      </div>
    </form>
  )
}

const OP_LABEL = { eq: '等于', contains: '包含', prefix: '前缀', regex: '正则', exists: '存在' }

/* ---------------- 页面 ---------------- */
export default function EndpointDetail({ slug }) {
  const { navigate } = useRouter()
  const [ep, setEp] = React.useState(null)
  const [reqs, setReqs] = React.useState(null)
  const [rules, setRules] = React.useState([])
  const [tab, setTab] = React.useState('requests')
  const [sel, setSel] = React.useState(null)
  const [err, setErr] = React.useState('')
  const [loadingMore, setLoadingMore] = React.useState(false)
  const [hasMore, setHasMore] = React.useState(false)
  const [editOpen, setEditOpen] = React.useState(false)
  const [delOpen, setDelOpen] = React.useState(false)
  const [delBusy, setDelBusy] = React.useState(false)
  const [delRule, setDelRule] = React.useState(null)
  const [ruleSeed, setRuleSeed] = React.useState(null)

  // Webhook Playground
  const [pgOpen, setPgOpen] = React.useState(false)
  const [pgBody, setPgBody] = React.useState('{"action":"deploy","repo":"demo"}')
  const [pgHookToken, setPgHookToken] = React.useState('')
  const [pgBusy, setPgBusy] = React.useState(false)
  const [pgRes, setPgRes] = React.useState(null)

  const debounceRef = React.useRef(null)

  const load = React.useCallback(async () => {
    try {
      const [e, rs, rl] = await Promise.all([
        api.endpoint(slug),
        api.requests(slug, 50),
        api.rules(slug),
      ])
      setEp(e)
      setReqs(rs)
      setHasMore((rs || []).length >= 50)
      setRules(rl || [])
      setErr('')
    } catch (e) {
      setErr(e.message)
    }
  }, [slug])

  React.useEffect(() => {
    load()
  }, [load])

  React.useEffect(() => {
    const off = subscribe((ev) => {
      if (ev.type === 'request.received' && ev.data?.endpoint === slug) {
        if (debounceRef.current) clearTimeout(debounceRef.current)
        debounceRef.current = setTimeout(load, 500)
      }
    })
    return () => {
      off()
      if (debounceRef.current) clearTimeout(debounceRef.current)
    }
  }, [slug, load])

  const loadMore = async () => {
    if (!reqs || reqs.length === 0) return
    const lastTs = reqs[reqs.length - 1].received_at
    setLoadingMore(true)
    try {
      const more = await api.requests(slug, 50, lastTs)
      if (!more || more.length === 0) {
        setHasMore(false)
      } else {
        setReqs((cur) => {
          const seen = new Set(cur.map((x) => x.id))
          return [...cur, ...more.filter((x) => !seen.has(x.id))]
        })
        setHasMore(more.length >= 50)
      }
    } finally {
      setLoadingMore(false)
    }
  }

  const sendTest = async () => {
    setPgBusy(true)
    setPgRes(null)
    try {
      const headers = {}
      if (pgHookToken.trim()) headers['X-Hook-Token'] = pgHookToken.trim()
      const res = await api.sendHook(slug, { body: pgBody, headers })
      setPgRes(res)
      if (res.ok) setTimeout(load, 250)
    } catch (e) {
      setPgRes({ ok: false, status: 0, raw: e.message, durationMs: 0 })
    } finally {
      setPgBusy(false)
    }
  }

  const fillFirstRuleSample = () => {
    const r = rules[0]
    if (!r || r.source !== 'body' || !r.path) return
    const sample = {}
    const parts = r.path.split('.')
    let cur = sample
    parts.forEach((p, idx) => {
      if (idx === parts.length - 1) cur[p] = r.value || 'ok'
      else {
        cur[p] = {}
        cur = cur[p]
      }
    })
    setPgBody(JSON.stringify(sample, null, 2))
  }

  const origin = typeof window !== 'undefined' ? window.location.origin : ''
  const url = `${origin}/hook/${slug}`
  const hasApiTok = !!getToken()
  const curlLines = [`curl -X POST '${url}'`, `  -H 'Content-Type: application/json'`]
  if (hasApiTok) curlLines.push(`  -H 'X-Api-Token: <你的令牌>'`)
  if (ep?.auth === 'token') curlLines.push(`  -H 'X-Hook-Token: <端点密钥>'`)
  if (ep?.auth === 'hmac') curlLines.push(`  -H 'X-Hub-Signature-256: sha256=<HMAC>'`)
  curlLines.push(`  -d '{"action":"deploy","repo":"demo"}'`)
  const curl = curlLines.join(' \\\n')

  if (err) {
    return (
      <Card className="p-6">
        <p className="text-[13.5px] font-semibold text-[var(--danger-text)]">加载失败：{err}</p>
        <Button className="mt-4" variant="primary" onClick={() => navigate('/endpoints')}>
          返回端点列表
        </Button>
      </Card>
    )
  }

  if (!ep) {
    return (
      <div className="flex items-center gap-2 py-20 text-[13px] text-[var(--ink-2)]">
        <Spinner /> 加载中…
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-1.5 text-[12.5px] text-[var(--ink-3)]">
        <Link to="/endpoints" className="hover:text-[var(--accent-text)]">
          端点
        </Link>
        <span>/</span>
        <span className="text-[var(--ink-1)] font-medium">{ep.title || ep.slug}</span>
      </div>

      <Card>
        <CardBody>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-[20px] font-semibold tracking-tight text-[var(--ink-1)]">
                  {ep.title || ep.slug}
                </h1>
                <Badge tone={ep.enabled ? 'green' : 'gray'}>
                  {ep.enabled ? '启用' : '停用'}
                </Badge>
                <Badge tone={ep.auth === 'none' ? 'gray' : 'blue'}>鉴权 {ep.auth}</Badge>
              </div>
              <p className="mt-1.5 max-w-2xl text-[13px] text-[var(--ink-2)]">
                {ep.description || '（无描述）'}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="primary" size="sm" onClick={() => setPgOpen((v) => !v)}>
                {pgOpen ? '收起测试台' : '测试发送'}
              </Button>
              <Button variant="secondary" size="sm" onClick={() => setEditOpen(true)}>
                编辑配置
              </Button>
              <Button variant="secondary" size="sm" onClick={load}>
                刷新
              </Button>
              <Button variant="danger" size="sm" onClick={() => setDelOpen(true)}>
                删除
              </Button>
            </div>
          </div>

          <div className="mt-4 grid gap-3 md:grid-cols-2">
            <div>
              <p className="mb-1.5 text-[11.5px] font-medium text-[var(--ink-2)]">接收地址</p>
              <div className="flex items-center gap-1.5">
                <code className="min-w-0 flex-1 truncate rounded-lg border border-[var(--border-1)] bg-[var(--bg-code)] px-2.5 py-1.5 font-mono text-[12px] text-[var(--ink-1)]">
                  {url}
                </code>
                <CopyButton text={url} variant="secondary" size="sm" />
              </div>
            </div>
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <p className="text-[11.5px] font-medium text-[var(--ink-2)]">调用示例</p>
                <CopyButton text={curl} label="复制 cURL" variant="ghost" size="xs" />
              </div>
              <Code className="max-h-28">{curl}</Code>
            </div>
          </div>

          {/* 内联测试台（Webhook Playground） */}
          {pgOpen ? (
            <div className="mt-4 space-y-3 rounded-xl border border-[var(--accent-border)] bg-[var(--bg-canvas)] p-4 animate-rise">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[13px] font-semibold text-[var(--ink-1)]">Webhook 测试台</p>
                {rules.length > 0 && rules[0].source === 'body' ? (
                  <Button variant="ghost" size="xs" onClick={fillFirstRuleSample}>
                    填入首条规则示例
                  </Button>
                ) : null}
              </div>
              {ep.auth === 'token' ? (
                <Field label="X-Hook-Token" hint="该端点启用了 token 鉴权，需填写端点密钥">
                  <Input
                    type="password"
                    value={pgHookToken}
                    onChange={(e) => setPgHookToken(e.target.value)}
                    placeholder="输入端点密钥"
                  />
                </Field>
              ) : null}
              {ep.auth === 'hmac' ? (
                <p className="rounded-lg bg-[var(--warn-bg)] px-3 py-1.5 text-[12px] text-[var(--warn-text)]">
                  该端点启用了 HMAC 签名校验，直接从浏览器发送不含签名头将返回 401；建议用下方 cURL 或外部服务调试。
                </p>
              ) : null}
              <Field label="请求体（JSON）">
                <Textarea rows={4} value={pgBody} onChange={(e) => setPgBody(e.target.value)} />
              </Field>
              <div className="flex flex-wrap items-center gap-2">
                <Button variant="primary" size="sm" onClick={sendTest} disabled={pgBusy}>
                  {pgBusy ? <Spinner className="border-white/40 border-t-white" /> : null}
                  立即发送 POST
                </Button>
                {pgRes ? (
                  <Badge tone={pgRes.ok ? 'green' : 'red'}>
                    HTTP {pgRes.status || 'ERR'} · {pgRes.durationMs}ms
                  </Badge>
                ) : null}
              </div>
              {pgRes ? <Code className="max-h-36">{pretty(pgRes.raw) || '（空响应）'}</Code> : null}
            </div>
          ) : null}
        </CardBody>
      </Card>

      <div className="inline-flex rounded-lg border border-[var(--border-1)] bg-[var(--bg-subtle)] p-0.5">
        {[
          ['requests', `请求 ${reqs ? reqs.length : ''}`],
          ['rules', `规则 ${rules.length}`],
        ].map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => setTab(k)}
            className={cx(
              'rounded-md px-3.5 py-1 text-[13px] font-medium transition-colors tabular-nums',
              tab === k
                ? 'bg-[var(--bg-surface)] text-[var(--ink-1)] shadow-[var(--shadow-xs)]'
                : 'text-[var(--ink-2)] hover:text-[var(--ink-1)]'
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'requests' ? (
        <Card>
          {!reqs || reqs.length === 0 ? (
            <Empty title="还没有收到请求" hint="点上方「测试发送」或用 cURL 往接收地址发一条" />
          ) : (
            <>
              <div className="overflow-x-auto scroll-thin">
                <table className="w-full min-w-[620px] text-left text-[13px]">
                  <thead>
                    <tr className="border-b border-[var(--border-1)] text-[11.5px] font-medium text-[var(--ink-3)]">
                      <th className="px-4 py-2.5 font-medium">方法</th>
                      <th className="px-3 py-2.5 font-medium">Body 预览</th>
                      <th className="px-3 py-2.5 font-medium">大小</th>
                      <th className="px-3 py-2.5 font-medium">来源 IP</th>
                      <th className="px-4 py-2.5 text-right font-medium">时间</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-1)]">
                    {reqs.map((r) => (
                      <tr
                        key={r.id}
                        onClick={() => setSel(r.id)}
                        className="cursor-pointer transition-colors hover:bg-[var(--bg-subtle)]"
                      >
                        <td className="px-4 py-2.5">
                          <Badge tone="blue">{r.method}</Badge>
                        </td>
                        <td className="max-w-[320px] truncate px-3 py-2.5 font-mono text-[11.5px] text-[var(--ink-2)]">
                          {r.body || '（空）'}
                        </td>
                        <td className="px-3 py-2.5 text-[12px] text-[var(--ink-2)] tabular-nums">
                          {r.body_bytes} B
                        </td>
                        <td className="px-3 py-2.5 font-mono text-[11.5px] text-[var(--ink-3)]">
                          {r.remote_ip}
                        </td>
                        <td className="px-4 py-2.5 text-right text-[12px] text-[var(--ink-3)] tabular-nums">
                          {relTime(r.received_at)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {hasMore ? (
                <div className="border-t border-[var(--border-1)] p-3 text-center">
                  <Button variant="secondary" size="sm" onClick={loadMore} disabled={loadingMore}>
                    {loadingMore ? <Spinner /> : null}
                    加载更多
                  </Button>
                </div>
              ) : null}
            </>
          )}
        </Card>
      ) : (
        <div>
          <div className="mb-3 flex justify-end">
            <RuleForm
              slug={slug}
              seed={ruleSeed}
              onSeedConsumed={() => setRuleSeed(null)}
              onDone={load}
            />
          </div>
          {rules.length === 0 ? (
            <Card>
              <Empty title="还没有规则" hint="新增规则后，命中的请求会自动生成或刷新定时任务" />
            </Card>
          ) : (
            <div className="space-y-2.5">
              {rules.map((rl) => (
                <Card key={rl.id}>
                  <CardBody className="flex flex-wrap items-center justify-between gap-3 py-4">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-[14px] font-semibold text-[var(--ink-1)]">{rl.name}</p>
                        <Badge tone={rl.mode === 'per_event' ? 'yellow' : 'blue'}>
                          {rl.mode === 'per_event' ? '每次建任务' : '常驻任务'}
                        </Badge>
                        <Badge tone="gray">{rl.schedule}</Badge>
                      </div>
                      <p className="mt-1 font-mono text-[12px] text-[var(--ink-2)]">
                        {rl.source}.{rl.path} {OP_LABEL[rl.op] || rl.op} {rl.op === 'exists' ? '' : `"${rl.value}"`}
                      </p>
                    </div>
                    <Button variant="danger" size="xs" onClick={() => setDelRule(rl)}>
                      删除
                    </Button>
                  </CardBody>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      <RequestDetail
        id={sel}
        origin={origin}
        onClose={() => setSel(null)}
        onCreateRule={(seed) => {
          setTab('rules')
          setRuleSeed(seed)
        }}
      />

      {editOpen ? (
        <div className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[10vh]" role="dialog" aria-modal="true">
          <div className="fixed inset-0 bg-[var(--bg-overlay)] backdrop-blur-[2px]" onClick={() => setEditOpen(false)} />
          <div className="relative w-full max-w-lg rounded-xl border border-[var(--border-1)] bg-[var(--bg-modal)] p-5 shadow-[var(--shadow-lg)] animate-rise">
            <h3 className="mb-4 text-[15px] font-semibold text-[var(--ink-1)]">编辑端点 · /hook/{ep.slug}</h3>
            <EditEndpointModal
              ep={ep}
              open={editOpen}
              onClose={() => setEditOpen(false)}
              onSaved={load}
            />
          </div>
        </div>
      ) : null}

      <ConfirmDialog
        open={delOpen}
        title={`删除端点「${ep.title || ep.slug}」？`}
        message="端点关联的请求历史与规则将被一并删除，此操作不可恢复。"
        busy={delBusy}
        onCancel={() => setDelOpen(false)}
        onConfirm={async () => {
          setDelBusy(true)
          try {
            await api.deleteEndpoint(ep.slug)
            navigate('/endpoints')
          } catch (e) {
            setErr(e.message)
            setDelOpen(false)
          } finally {
            setDelBusy(false)
          }
        }}
      />

      <ConfirmDialog
        open={!!delRule}
        title={`删除规则「${delRule?.name || ''}」？`}
        message="删除后该规则将不再匹配新到达的请求。"
        onCancel={() => setDelRule(null)}
        onConfirm={async () => {
          try {
            await api.deleteRule(delRule.id)
            setDelRule(null)
            await load()
          } catch (e) {
            setErr(e.message)
            setDelRule(null)
          }
        }}
      />
    </div>
  )
}
