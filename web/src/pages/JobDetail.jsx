import React from 'react'
import { api, subscribe } from '../api.js'
import { Link, useRouter } from '../router.jsx'
import JobForm from '../components/JobForm.jsx'
import {
  Badge,
  Button,
  Card,
  CardBody,
  CardTitle,
  ConfirmDialog,
  CopyButton,
  Empty,
  Spinner,
  StatusBadge,
  absTime,
  cx,
  relTime,
} from '../components/ui.jsx'

function RunRow({ r, onRetry, busy }) {
  const [open, setOpen] = React.useState(false)
  const [detail, setDetail] = React.useState(null)

  const toggle = async () => {
    if (!open && !detail) {
      try {
        setDetail(await api.run(r.id))
      } catch {
        /* 忽略 */
      }
    }
    setOpen((v) => !v)
  }

  return (
    <li className="rounded-lg border border-[var(--border-1)] bg-[var(--bg-canvas)] transition-colors hover:border-[var(--border-2)]">
      <button
        type="button"
        onClick={toggle}
        className="flex w-full items-center gap-3 rounded-lg px-3.5 py-2.5 text-left"
      >
        <StatusBadge status={r.status} />
        <span className="shrink-0 text-[12px] text-[var(--ink-2)] tabular-nums">
          第 {r.attempt}/{r.max_attempts} 次
        </span>
        <span className="min-w-0 flex-1 truncate font-mono text-[11.5px] text-[var(--ink-3)]">
          {r.output?.split('\n')[0] || r.error || '—'}
        </span>
        <span className="shrink-0 text-[11.5px] text-[var(--ink-3)] tabular-nums">{relTime(r.created_at)}</span>
        <span
          className={cx(
            'shrink-0 text-[var(--ink-3)] transition-transform duration-150',
            open && 'rotate-90'
          )}
        >
          <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M6 3.5l4.5 4.5L6 12.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      </button>
      {open ? (
        <div className="border-t border-[var(--border-1)] px-3.5 py-3 animate-fade">
          {!detail ? (
            <div className="flex items-center gap-2 py-2 text-[12px] text-[var(--ink-2)]">
              <Spinner /> 加载…
            </div>
          ) : (
            <>
              <dl className="mb-2.5 grid grid-cols-2 gap-x-4 gap-y-1.5 text-[12px] md:grid-cols-4">
                <div>
                  <dt className="text-[var(--ink-3)]">退出码</dt>
                  <dd className="font-mono text-[var(--ink-1)] tabular-nums">
                    {detail.exit_code === null ? '—' : detail.exit_code}
                  </dd>
                </div>
                <div>
                  <dt className="text-[var(--ink-3)]">开始</dt>
                  <dd className="text-[var(--ink-1)] tabular-nums">{absTime(detail.started_at)}</dd>
                </div>
                <div>
                  <dt className="text-[var(--ink-3)]">结束</dt>
                  <dd className="text-[var(--ink-1)] tabular-nums">{absTime(detail.finished_at)}</dd>
                </div>
                <div>
                  <dt className="text-[var(--ink-3)]">下次重试</dt>
                  <dd className="text-[var(--ink-1)] tabular-nums">
                    {detail.next_attempt_at ? relTime(detail.next_attempt_at) : '—'}
                  </dd>
                </div>
              </dl>
              {detail.error ? (
                <p className="mb-2.5 rounded-lg bg-[var(--danger-bg)] px-3 py-1.5 text-[12px] text-[var(--danger-text)]">
                  {detail.error}
                </p>
              ) : null}
              <pre className="scroll-thin max-h-64 overflow-auto rounded-lg border border-[var(--border-1)] bg-[var(--bg-code)] p-3 font-mono text-[11.5px] leading-relaxed text-[var(--ink-1)] whitespace-pre-wrap break-all">
                {detail.output || '（无输出）'}
                {detail.truncated ? '\n…（输出已截断）' : ''}
              </pre>
              <div className="mt-2.5 flex gap-2">
                <CopyButton text={detail.output || ''} label="复制输出" variant="secondary" size="xs" />
                {['dead', 'failed', 'timeout'].includes(r.status) ? (
                  <Button
                    variant="danger"
                    size="xs"
                    disabled={busy}
                    onClick={() => onRetry(r.id)}
                  >
                    重新入队
                  </Button>
                ) : null}
              </div>
            </>
          )}
        </div>
      ) : null}
    </li>
  )
}

export default function JobDetail({ id }) {
  const { navigate } = useRouter()
  const [job, setJob] = React.useState(null)
  const [runs, setRuns] = React.useState(null)
  const [channels, setChannels] = React.useState([])
  const [err, setErr] = React.useState('')
  const [busy, setBusy] = React.useState(false)
  const [editing, setEditing] = React.useState(false)
  const [delOpen, setDelOpen] = React.useState(false)

  const load = React.useCallback(async () => {
    try {
      const [j, rs, cs] = await Promise.all([
        api.job(id),
        api.jobRuns(id),
        api.channels().catch(() => []),
      ])
      setJob(j)
      setRuns(rs)
      setChannels(cs || [])
      setErr('')
    } catch (e) {
      setErr(e.message)
    }
  }, [id])

  React.useEffect(() => {
    load()
    const t = setInterval(load, 8000)
    return () => clearInterval(t)
  }, [load])

  React.useEffect(() => {
    const off = subscribe((ev) => {
      if (ev.data?.job_id === id && (ev.type?.startsWith('run.') || ev.type === 'job.disabled')) {
        load()
      }
    })
    return off
  }, [id, load])

  const act = async (fn) => {
    setBusy(true)
    try {
      await fn()
      await load()
    } catch (e) {
      setErr(e.message)
    } finally {
      setBusy(false)
    }
  }

  if (err) {
    return (
      <Card className="p-6">
        <p className="text-[13.5px] font-semibold text-[var(--danger-text)]">加载失败：{err}</p>
        <Link to="/jobs" className="mt-3 inline-block text-[13px] text-[var(--accent-text)] hover:underline">
          返回任务列表
        </Link>
      </Card>
    )
  }

  if (!job) {
    return (
      <div className="flex items-center gap-2 py-20 text-[13px] text-[var(--ink-2)]">
        <Spinner /> 加载中…
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-1.5 text-[12.5px] text-[var(--ink-3)]">
        <Link to="/jobs" className="hover:text-[var(--accent-text)]">
          任务
        </Link>
        <span>/</span>
        <span className="font-medium text-[var(--ink-1)]">{job.name}</span>
      </div>

      {editing ? (
        <JobForm
          job={job}
          defaultOpen
          onCancel={() => setEditing(false)}
          onDone={() => {
            setEditing(false)
            load()
          }}
        />
      ) : (
        <Card>
          <CardBody>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-[20px] font-semibold tracking-tight text-[var(--ink-1)]">
                    {job.name}
                  </h1>
                  <Badge tone={job.enabled ? 'green' : 'gray'}>
                    {job.enabled ? '启用' : '暂停'}
                  </Badge>
                  <Badge tone="blue">{job.schedule}</Badge>
                </div>
                <p className="mt-1 font-mono text-[11.5px] text-[var(--ink-3)]">{job.id}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="primary" size="sm" disabled={busy} onClick={() => act(() => api.runJob(job.id))}>
                  {busy ? <Spinner className="border-white/40 border-t-white" /> : null}
                  立即运行
                </Button>
                <Button variant="secondary" size="sm" disabled={busy} onClick={() => act(() => api.toggleJob(job.id))}>
                  {job.enabled ? '暂停' : '启用'}
                </Button>
                <Button variant="secondary" size="sm" onClick={() => setEditing(true)}>
                  编辑
                </Button>
                <Button variant="danger" size="sm" onClick={() => setDelOpen(true)}>
                  删除
                </Button>
              </div>
            </div>

            <dl className="mt-4 grid gap-3 sm:grid-cols-3 text-[12.5px]">
              <div className="rounded-lg border border-[var(--border-1)] bg-[var(--bg-canvas)] px-3.5 py-2.5">
                <dt className="text-[var(--ink-3)]">超时 / 最大尝试</dt>
                <dd className="mt-0.5 font-medium text-[var(--ink-1)] tabular-nums">
                  {job.timeout_sec}s · {job.max_attempts} 次
                </dd>
              </div>
              <div className="rounded-lg border border-[var(--border-1)] bg-[var(--bg-canvas)] px-3.5 py-2.5">
                <dt className="text-[var(--ink-3)]">下次执行</dt>
                <dd className="mt-0.5 font-medium text-[var(--ink-1)] tabular-nums">
                  {job.enabled && job.next_run_at ? relTime(job.next_run_at) : '—'}
                </dd>
              </div>
              <div className="rounded-lg border border-[var(--border-1)] bg-[var(--bg-canvas)] px-3.5 py-2.5">
                <dt className="text-[var(--ink-3)]">绑定推送渠道</dt>
                <dd className="mt-0.5 font-medium text-[var(--ink-1)]">
                  {(job.notify || []).length > 0
                    ? job.notify
                        .map((b) => {
                          const c = channels.find((x) => x.id === b.channel_id)
                          const ev = (b.events || []).map((e) => (e === 'success' ? '成功' : '失败')).join('/')
                          return `${c?.name || `#${b.channel_id}`}（${ev}）`
                        })
                        .join('、')
                    : '未绑定'}
                </dd>
              </div>
            </dl>

            <div className="mt-4 space-y-3">
              <div>
                <p className="mb-1 text-[11.5px] font-medium text-[var(--ink-2)]">执行命令（exec_argv）</p>
                <pre className="scroll-thin overflow-auto rounded-lg border border-[var(--border-1)] bg-[var(--bg-code)] p-3 font-mono text-[12px] text-[var(--ink-1)]">
                  {job.exec_argv}
                </pre>
              </div>
              {job.payload && job.payload !== '{}' ? (
                <div>
                  <p className="mb-1 text-[11.5px] font-medium text-[var(--ink-2)]">Payload</p>
                  <pre className="scroll-thin overflow-auto rounded-lg border border-[var(--border-1)] bg-[var(--bg-code)] p-3 font-mono text-[12px] text-[var(--ink-1)]">
                    {job.payload}
                  </pre>
                </div>
              ) : null}
            </div>
          </CardBody>
        </Card>
      )}

      <Card>
        <CardBody>
          <CardTitle hint={`最近 ${(runs || []).length} 次`}>执行历史</CardTitle>
          {!runs || runs.length === 0 ? (
            <Empty title="还没有执行记录" hint="点上方「立即运行」测试一次" />
          ) : (
            <ul className="space-y-2">
              {runs.map((r) => (
                <RunRow key={r.id} r={r} busy={busy} onRetry={(rid) => act(() => api.retryRun(rid))} />
              ))}
            </ul>
          )}
        </CardBody>
      </Card>

      <ConfirmDialog
        open={delOpen}
        title={`删除任务「${job.name}」？`}
        message="删除后任务将停止调度，此操作不可恢复。"
        busy={busy}
        onCancel={() => setDelOpen(false)}
        onConfirm={async () => {
          setBusy(true)
          try {
            await api.deleteJob(job.id)
            navigate('/jobs')
          } catch (e) {
            setErr(e.message)
            setDelOpen(false)
          } finally {
            setBusy(false)
          }
        }}
      />
    </div>
  )
}
