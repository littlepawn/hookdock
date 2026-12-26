import React from 'react'
import { api, subscribe } from '../api.js'
import { Link, useRouter } from '../router.jsx'
import {
  Badge,
  Button,
  Card,
  CardBody,
  CardTitle,
  CopyButton,
  Empty,
  Select,
  Spinner,
  StatusBadge,
  cx,
  relTime,
} from '../components/ui.jsx'

function Stat({ label, value, sub, tone = 'blue', icon, onClick }) {
  const toneMap = {
    blue: 'bg-[var(--accent-soft)] text-[var(--accent-text)]',
    green: 'bg-[var(--ok-bg)] text-[var(--ok-text)]',
    yellow: 'bg-[var(--warn-bg)] text-[var(--warn-text)]',
    red: 'bg-[var(--danger-bg)] text-[var(--danger-text)]',
  }
  const Tag = onClick ? 'button' : 'div'
  return (
    <Card hover={!!onClick} className={cx('overflow-hidden', onClick && 'text-left')}>
      <Tag
        type={onClick ? 'button' : undefined}
        onClick={onClick}
        className={cx('flex w-full items-start justify-between p-4 sm:p-5 text-left', onClick && 'cursor-pointer')}
      >
        <div className="min-w-0">
          <p className="text-[12.5px] font-medium text-[var(--ink-2)]">{label}</p>
          <p className="mt-1.5 text-[26px] font-semibold leading-none tracking-tight text-[var(--ink-1)] tabular-nums">
            {value}
          </p>
          {sub ? <p className="mt-2 truncate text-[11.5px] text-[var(--ink-3)] tabular-nums">{sub}</p> : null}
        </div>
        <span className={cx('grid size-8 shrink-0 place-items-center rounded-lg', toneMap[tone])}>
          {icon}
        </span>
      </Tag>
    </Card>
  )
}

function TrendChart({ mode, requests, runs, fails }) {
  const series = mode === 'runs' ? runs : requests
  const max = Math.max(1, ...series)
  const hasAny = series.some((v) => v > 0)

  return (
    <div>
      <div className="flex h-28 items-end gap-[3px]">
        {series.map((v, i) => {
          const fail = mode === 'runs' ? fails[i] || 0 : 0
          const ok = Math.max(0, v - fail)
          const totalPct = v > 0 ? Math.max(8, (v / max) * 100) : 4
          const failPct = v > 0 ? (fail / v) * 100 : 0
          const okPct = v > 0 ? (ok / v) * 100 : 0
          const hourLabel = 23 - i === 0 ? '本小时' : `${23 - i} 小时前`
          const tip =
            mode === 'runs'
              ? `${hourLabel} · 运行 ${v} 次（成功 ${ok} / 失败 ${fail}）`
              : `${hourLabel} · 请求 ${v} 条`
          return (
            <div
              key={i}
              title={tip}
              className="group/bar flex h-full flex-1 flex-col justify-end"
            >
              {v === 0 ? (
                <div className="h-[3px] w-full rounded-sm bg-[var(--bg-subtle)] transition-colors group-hover/bar:bg-[var(--border-2)]" />
              ) : (
                <div
                  className="flex w-full flex-col justify-end overflow-hidden rounded-t-sm transition-opacity group-hover/bar:opacity-90"
                  style={{ height: `${totalPct}%` }}
                >
                  {fail > 0 ? (
                    <div
                      className="w-full bg-[var(--danger)]"
                      style={{ height: `${failPct}%`, minHeight: '2px' }}
                    />
                  ) : null}
                  {ok > 0 ? (
                    <div
                      className={cx(
                        'w-full',
                        mode === 'runs' ? 'bg-[var(--ok)]/75 group-hover/bar:bg-[var(--ok)]' : 'bg-[var(--accent)]/70 group-hover/bar:bg-[var(--accent)]'
                      )}
                      style={{ height: `${okPct}%`, minHeight: '2px' }}
                    />
                  ) : null}
                </div>
              )}
            </div>
          )
        })}
      </div>
      <div className="mt-2 flex items-center justify-between text-[11px] text-[var(--ink-3)] tabular-nums">
        <span>24h 前</span>
        <span>{hasAny ? `峰值 ${max} ${mode === 'runs' ? '次' : '条'}/时` : '近 24 小时暂无数据'}</span>
        <span>现在</span>
      </div>
    </div>
  )
}

function seedActivity(data) {
  if (!data) return []
  const epMap = new Map((data.endpoints || []).map((e) => [e.id, e]))
  const items = []
  for (const r of data.recent_requests || []) {
    const ep = epMap.get(r.endpoint_id)
    items.push({
      key: `req-${r.id}`,
      type: 'request.received',
      at: r.received_at,
      slug: ep?.slug || '',
      data: {
        endpoint: ep?.slug || `#${r.endpoint_id}`,
        method: r.method,
        body_bytes: r.body_bytes,
        preview: (r.body || '').slice(0, 120),
      },
    })
  }
  for (const run of data.recent_runs || []) {
    items.push({
      key: `run-${run.id}-${run.status}`,
      type: 'run.finished',
      at: run.finished_at || run.started_at || run.created_at,
      jobId: run.job_id,
      data: {
        run_id: run.id,
        job_id: run.job_id,
        job_name: run.job_name,
        status: run.status,
      },
    })
  }
  items.sort((a, b) => (b.at || 0) - (a.at || 0))
  return items.slice(0, 16)
}

const STATUS_CN = {
  succeeded: '成功',
  running: '运行中',
  queued: '排队中',
  failed: '失败',
  timeout: '超时',
  dead: '死信',
}

export default function Overview() {
  const { navigate } = useRouter()
  const [data, setData] = React.useState(null)
  const [err, setErr] = React.useState('')
  const [feed, setFeed] = React.useState([])
  const [chartMode, setChartMode] = React.useState(null) // null = 自动选择
  const [selectedSlug, setSelectedSlug] = React.useState('')
  const [sending, setSending] = React.useState(false)
  const [testMsg, setTestMsg] = React.useState(null)
  const [retryingId, setRetryingId] = React.useState('')
  const debounceRef = React.useRef(null)

  const load = React.useCallback(async () => {
    try {
      const d = await api.overview()
      setData(d)
      setErr('')
      setFeed((cur) => (cur.length === 0 ? seedActivity(d) : cur))
      setSelectedSlug((cur) => {
        if (cur && d.endpoints?.some((e) => e.slug === cur)) return cur
        return d.endpoints?.[0]?.slug || ''
      })
    } catch (e) {
      setErr(e.message)
    }
  }, [])

  React.useEffect(() => {
    load()
    const t = setInterval(load, 15000)
    return () => clearInterval(t)
  }, [load])

  React.useEffect(() => {
    const off = subscribe((ev) => {
      if (
        ev.type === 'request.received' ||
        ev.type === 'run.finished' ||
        ev.type === 'run.retry' ||
        ev.type === 'job.created'
      ) {
        const key = `${ev.type}-${ev.data?.run_id || ev.data?.request_id || ev.data?.job_id || ''}-${ev.at || Date.now()}`
        setFeed((f) => {
          const filtered = f.filter((x) => x.key !== key)
          return [{ ...ev, key }, ...filtered].slice(0, 16)
        })
        if (debounceRef.current) clearTimeout(debounceRef.current)
        debounceRef.current = setTimeout(() => {
          load()
        }, 800)
      }
    })
    return () => {
      off()
      if (debounceRef.current) clearTimeout(debounceRef.current)
    }
  }, [load])

  const sendTest = async () => {
    if (!selectedSlug) return
    setSending(true)
    setTestMsg(null)
    try {
      const res = await api.sendHook(selectedSlug, {
        body: { source: 'hookdock-ui', action: 'ping', ts: Math.floor(Date.now() / 1000) },
      })
      if (res.ok) {
        setTestMsg({ ok: true, text: `HTTP ${res.status} · ${res.durationMs}ms 已入库` })
      } else {
        setTestMsg({
          ok: false,
          text: `HTTP ${res.status} · ${res.data?.error || '鉴权或配置需在端点详情测试'}`,
        })
      }
      setTimeout(load, 300)
    } catch (e) {
      setTestMsg({ ok: false, text: e.message })
    } finally {
      setSending(false)
    }
  }

  const retryRun = async (runId) => {
    setRetryingId(runId)
    try {
      await api.retryRun(runId)
      await load()
    } catch (e) {
      setTestMsg({ ok: false, text: '重投失败：' + e.message })
    } finally {
      setRetryingId('')
    }
  }

  if (err) {
    return (
      <Card className="p-6">
        <p className="text-[13.5px] font-semibold text-[var(--danger-text)]">加载失败：{err}</p>
        <p className="mt-1 text-[12.5px] text-[var(--ink-2)]">
          若服务端启用了令牌校验，请点右上角头像菜单切换访问令牌。
        </p>
        <Button className="mt-4" variant="primary" onClick={load}>
          重试
        </Button>
      </Card>
    )
  }

  if (!data) {
    return (
      <div className="flex items-center gap-2 py-20 text-[13px] text-[var(--ink-2)]">
        <Spinner /> 加载中…
      </div>
    )
  }

  const st = data.stats
  const rate = st.runs_24h > 0 ? Math.round((st.ok_24h / st.runs_24h) * 100) : 100
  const origin = typeof window !== 'undefined' ? window.location.origin : ''
  const activeMode = chartMode || (st.requests_24h === 0 && st.runs_24h > 0 ? 'runs' : 'requests')
  const hookUrl = selectedSlug ? `${origin}/hook/${selectedSlug}` : ''

  return (
    <div className="space-y-5">
      {/* 快捷入口条（Quick Dispatch Bar） */}
      <Card className="p-4 sm:p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <Badge tone="green">
                <span className="size-1.5 rounded-full bg-[var(--ok)]" />
                运行中
              </Badge>
              <h1 className="text-[17px] font-semibold tracking-tight text-[var(--ink-1)]">
                Webhook 任务网关
              </h1>
              <span className="text-[12px] text-[var(--ink-3)]">每 15 秒刷新 · SSE 实时推送</span>
            </div>
            {testMsg ? (
              <p
                className={cx(
                  'mt-1.5 text-[12px] font-medium',
                  testMsg.ok ? 'text-[var(--ok-text)]' : 'text-[var(--danger-text)]'
                )}
              >
                {testMsg.text}
              </p>
            ) : null}
          </div>

          {data.endpoints.length > 0 ? (
            <div className="flex flex-wrap items-center gap-2">
              <div className="w-36">
                <Select
                  aria-label="选择测试端点"
                  value={selectedSlug}
                  onChange={(e) => {
                    setSelectedSlug(e.target.value)
                    setTestMsg(null)
                  }}
                  className="h-8 text-[12.5px] font-mono"
                >
                  {data.endpoints.map((ep) => (
                    <option key={ep.id} value={ep.slug}>
                      /hook/{ep.slug}
                    </option>
                  ))}
                </Select>
              </div>
              <code className="hidden max-w-[260px] truncate rounded-lg border border-[var(--border-1)] bg-[var(--bg-code)] px-2.5 py-1 font-mono text-[12px] text-[var(--ink-2)] xl:inline">
                {hookUrl}
              </code>
              <CopyButton text={hookUrl} label="复制" variant="secondary" size="sm" />
              <Button variant="secondary" size="sm" onClick={sendTest} disabled={sending}>
                {sending ? <Spinner /> : null}
                发送测试
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => navigate(`/endpoints/${selectedSlug}`)}
              >
                进入端点
              </Button>
            </div>
          ) : (
            <Button variant="primary" size="sm" onClick={() => navigate('/endpoints')}>
              新建第一个端点
            </Button>
          )}
        </div>
      </Card>

      {/* KPI 指标条 */}
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <Stat
          label="24 小时请求"
          value={st.requests_24h}
          sub={`最近 1 小时 ${st.requests_1h} 条`}
          onClick={() => navigate('/endpoints')}
          icon={
            <svg viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="M10 15V5M6 9l4-4 4 4" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          }
        />
        <Stat
          label="24 小时运行"
          value={st.runs_24h}
          sub={`成功 ${st.ok_24h} · 失败 ${st.fail_24h}`}
          tone="green"
          onClick={() => navigate('/jobs')}
          icon={
            <svg viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8">
              <circle cx="10" cy="10" r="7" />
              <path d="M10 6.5V10l2.4 1.6" strokeLinecap="round" />
            </svg>
          }
        />
        <Stat
          label="成功率"
          value={`${rate}%`}
          sub="按 24 小时运行统计"
          tone={rate >= 95 ? 'green' : rate >= 80 ? 'yellow' : 'red'}
          onClick={() => navigate('/jobs')}
          icon={
            <svg viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="M4.5 10.5l3.5 3.5 7.5-7.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          }
        />
        <Stat
          label="待处理 / 死信"
          value={`${st.queued} / ${st.dead}`}
          sub={`启用任务 ${st.jobs_enabled} 个`}
          tone={st.dead > 0 ? 'red' : st.queued > 0 ? 'yellow' : 'blue'}
          onClick={() => navigate('/jobs')}
          icon={
            <svg viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8">
              <circle cx="10" cy="10" r="7" />
              <path d="M10 6.8v4M10 13.5h.01" strokeLinecap="round" />
            </svg>
          }
        />
      </div>

      {/* 主体：活动流 + 趋势图与端点 */}
      <div className="grid gap-4 lg:grid-cols-5">
        <Card className="min-w-0 lg:col-span-3">
          <CardBody>
            <CardTitle hint="最近记录 + SSE 实时">活动流</CardTitle>
            {feed.length === 0 ? (
              <Empty
                title="暂无活动"
                hint="向任意端点发送一条测试请求，或运行一个任务，这里会实时显示"
              />
            ) : (
              <ul className="divide-y divide-[var(--border-1)]">
                {feed.map((ev) => {
                  const dot =
                    ev.type === 'request.received'
                      ? 'bg-[var(--accent)]'
                      : ev.type === 'job.created'
                      ? 'bg-[var(--warn)]'
                      : ev.data?.status === 'succeeded'
                      ? 'bg-[var(--ok)]'
                      : 'bg-[var(--danger)]'
                  const target =
                    ev.type === 'request.received' && (ev.slug || ev.data?.endpoint)
                      ? `/endpoints/${ev.slug || ev.data.endpoint}`
                      : ev.jobId || ev.data?.job_id
                      ? `/jobs/${ev.jobId || ev.data.job_id}`
                      : null

                  const content = (
                    <div className="flex items-start gap-2.5 py-2.5">
                      <span className={cx('mt-[7px] size-1.5 shrink-0 rounded-full', dot)} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] text-[var(--ink-1)]">
                          {ev.type === 'request.received' && (
                            <>
                              <span className="font-semibold">{ev.data.endpoint}</span> 收到请求 ·{' '}
                              <span className="font-mono text-[11.5px] text-[var(--ink-2)] tabular-nums">
                                {ev.data.method} {ev.data.body_bytes}B
                              </span>
                              {ev.data.matched_jobs?.length > 0 && (
                                <span className="ml-1 text-[var(--accent-text)]">
                                  · 命中 {ev.data.matched_jobs.length} 条规则
                                </span>
                              )}
                            </>
                          )}
                          {ev.type === 'job.created' && (
                            <>
                              新建任务 <span className="font-semibold">{ev.data.job_name}</span>
                              {ev.data.rule ? ` · 规则「${ev.data.rule}」` : ''}
                            </>
                          )}
                          {ev.type === 'run.finished' && (
                            <>
                              任务 <span className="font-semibold">{ev.data.job_name || ev.data.job_id}</span>{' '}
                              · <span className="text-[var(--ink-2)]">{STATUS_CN[ev.data.status] || ev.data.status}</span>
                            </>
                          )}
                          {ev.type === 'run.retry' && (
                            <>
                              运行失败，将在{' '}
                              <span className="tabular-nums">
                                {Math.max(0, (ev.data.next_attempt_at || 0) - Math.floor(Date.now() / 1000))}
                              </span>{' '}
                              秒后重试（第 {ev.data.attempt} 次）
                            </>
                          )}
                        </p>
                        {ev.type === 'request.received' && ev.data.preview ? (
                          <p className="mt-0.5 truncate font-mono text-[11px] text-[var(--ink-3)]">
                            {ev.data.preview}
                          </p>
                        ) : null}
                      </div>
                      <span className="shrink-0 text-[11.5px] text-[var(--ink-3)] tabular-nums">
                        {relTime(ev.at)}
                      </span>
                    </div>
                  )

                  return (
                    <li key={ev.key} className="animate-fade">
                      {target ? (
                        <Link
                          to={target}
                          className="block rounded-lg px-2 -mx-2 transition-colors hover:bg-[var(--bg-subtle)]"
                        >
                          {content}
                        </Link>
                      ) : (
                        content
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
          </CardBody>
        </Card>

        <div className="min-w-0 space-y-4 lg:col-span-2">
          <Card>
            <CardBody>
              <CardTitle
                action={
                  <div className="inline-flex rounded-lg border border-[var(--border-1)] bg-[var(--bg-subtle)] p-0.5">
                    {[
                      ['runs', '运行'],
                      ['requests', '请求'],
                    ].map(([k, label]) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => setChartMode(k)}
                        className={cx(
                          'rounded-md px-2 py-0.5 text-[11.5px] font-medium transition-colors',
                          activeMode === k
                            ? 'bg-[var(--bg-surface)] text-[var(--ink-1)] shadow-[var(--shadow-xs)]'
                            : 'text-[var(--ink-3)] hover:text-[var(--ink-1)]'
                        )}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                }
              >
                24 小时趋势
              </CardTitle>
              <TrendChart
                mode={activeMode}
                requests={st.hourly || new Array(24).fill(0)}
                runs={st.hourly_runs || new Array(24).fill(0)}
                fails={st.hourly_fail || new Array(24).fill(0)}
              />
            </CardBody>
          </Card>

          <Card>
            <CardBody>
              <CardTitle hint={`${data.endpoints.length} 个`}>端点</CardTitle>
              {data.endpoints.length === 0 ? (
                <Empty title="还没有端点" hint="到「端点」页新建一个" />
              ) : (
                <ul className="space-y-2">
                  {data.endpoints.map((e) => (
                    <li key={e.id}>
                      <Link
                        to={`/endpoints/${e.slug}`}
                        className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border-1)] bg-[var(--bg-canvas)] px-3 py-2.5 transition-colors hover:border-[var(--border-2)] hover:bg-[var(--bg-subtle)]"
                      >
                        <span className="min-w-0">
                          <span className="block truncate text-[13px] font-semibold text-[var(--ink-1)]">
                            {e.title || e.slug}
                          </span>
                          <span className="block truncate font-mono text-[11px] text-[var(--ink-3)]">
                            /hook/{e.slug}
                          </span>
                        </span>
                        <Badge tone={e.enabled ? 'green' : 'gray'}>
                          {e.enabled ? '启用' : '停用'}
                        </Badge>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </CardBody>
          </Card>
        </div>
      </div>

      {/* 最近运行记录 */}
      <Card>
        <CardBody>
          <CardTitle hint={`最近 ${(data.recent_runs || []).length} 条`}>运行记录</CardTitle>
          {(data.recent_runs || []).length === 0 ? (
            <Empty title="暂无运行记录" hint="创建任务或触发规则后，这里会显示执行历史" />
          ) : (
            <div className="overflow-x-auto scroll-thin -mx-5 px-5">
              <table className="w-full min-w-[600px] text-left text-[13px]">
                <thead>
                  <tr className="border-b border-[var(--border-1)] text-[11.5px] font-medium text-[var(--ink-3)]">
                    <th className="pb-2 pr-3 font-medium">状态</th>
                    <th className="pb-2 pr-3 font-medium">任务</th>
                    <th className="pb-2 pr-3 font-medium">输出摘要</th>
                    <th className="pb-2 pr-3 font-medium">尝试</th>
                    <th className="pb-2 pr-3 font-medium">时间</th>
                    <th className="pb-2 text-right font-medium">操作</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-1)]">
                  {(data.recent_runs || []).map((r) => (
                    <tr key={r.id} className="transition-colors hover:bg-[var(--bg-subtle)]/60">
                      <td className="py-2.5 pr-3">
                        <StatusBadge status={r.status} />
                      </td>
                      <td className="py-2.5 pr-3 font-medium text-[var(--ink-1)]">
                        <Link to={`/jobs/${r.job_id}`} className="hover:text-[var(--accent-text)] hover:underline">
                          {r.job_name || r.job_id}
                        </Link>
                      </td>
                      <td className="max-w-[260px] truncate py-2.5 pr-3 font-mono text-[11.5px] text-[var(--ink-3)]">
                        {r.output?.split('\n')[0] || r.error || '—'}
                      </td>
                      <td className="py-2.5 pr-3 text-[12px] text-[var(--ink-2)] tabular-nums">
                        {r.attempt}/{r.max_attempts}
                      </td>
                      <td className="py-2.5 pr-3 text-[12px] text-[var(--ink-3)] tabular-nums">
                        {relTime(r.created_at)}
                      </td>
                      <td className="py-2.5 text-right">
                        {['failed', 'timeout', 'dead'].includes(r.status) ? (
                          <Button
                            variant="danger"
                            size="xs"
                            disabled={retryingId === r.id}
                            onClick={() => retryRun(r.id)}
                          >
                            {retryingId === r.id ? <Spinner /> : null}
                            重投
                          </Button>
                        ) : (
                          <Link
                            to={`/jobs/${r.job_id}`}
                            className="text-[12px] text-[var(--accent-text)] hover:underline"
                          >
                            详情
                          </Link>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardBody>
      </Card>
    </div>
  )
}
