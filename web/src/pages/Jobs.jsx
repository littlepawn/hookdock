import React from 'react'
import { api } from '../api.js'
import { Link } from '../router.jsx'
import JobForm from '../components/JobForm.jsx'
import {
  Badge,
  Button,
  Card,
  CardBody,
  ConfirmDialog,
  Empty,
  Input,
  Spinner,
  cx,
  relTime,
} from '../components/ui.jsx'

function matches(job, key, runs) {
  const mine = runs.filter((r) => r.job_id === job.id)
  switch (key) {
    case 'enabled':
      return job.enabled
    case 'paused':
      return !job.enabled
    case 'rule':
      return !!job.rule_id
    case 'manual':
      return !job.rule_id
    case 'failing':
      return mine.some((r) => ['failed', 'timeout', 'dead'].includes(r.status))
    default:
      return true
  }
}

const FILTERS = [
  { key: 'all', label: '全部' },
  { key: 'enabled', label: '启用中' },
  { key: 'paused', label: '已暂停' },
  { key: 'rule', label: '来自规则' },
  { key: 'manual', label: '手工创建' },
  { key: 'failing', label: '有失败' },
]

export default function Jobs() {
  const [jobs, setJobs] = React.useState(null)
  const [runs, setRuns] = React.useState([])
  const [err, setErr] = React.useState('')
  const [busyId, setBusyId] = React.useState('')
  const [filter, setFilter] = React.useState('all')
  const [q, setQ] = React.useState('')
  const [delJob, setDelJob] = React.useState(null)

  const load = React.useCallback(async () => {
    try {
      const [js, rs] = await Promise.all([api.jobs(), api.runs('limit=200')])
      setJobs(js)
      setRuns(rs)
      setErr('')
    } catch (e) {
      setErr(e.message)
    }
  }, [])

  React.useEffect(() => {
    load()
    const t = setInterval(load, 10000)
    return () => clearInterval(t)
  }, [load])

  const statsFor = (id) => {
    const mine = runs.filter((r) => r.job_id === id)
    const ok = mine.filter((r) => r.status === 'succeeded').length
    const bad = mine.filter((r) => ['failed', 'timeout', 'dead'].includes(r.status)).length
    const last = mine[0]
    return { total: mine.length, ok, bad, last }
  }

  const kw = q.trim().toLowerCase()
  const visible = (jobs || []).filter(
    (j) =>
      matches(j, filter, runs) &&
      (!kw || j.name.toLowerCase().includes(kw) || j.exec_argv.toLowerCase().includes(kw))
  )

  const act = async (id, fn) => {
    setBusyId(id)
    try {
      await fn()
      await load()
    } catch (e) {
      setErr(e.message)
    } finally {
      setBusyId('')
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[20px] font-semibold tracking-tight text-[var(--ink-1)]">任务</h1>
          <p className="mt-1 text-[13px] text-[var(--ink-2)]">
            失败按指数退避重试，超时杀整个进程组，连续失败进死信可一键重投。
          </p>
        </div>
        <JobForm onDone={load} />
      </div>

      {jobs && jobs.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap gap-1.5">
            {FILTERS.map((f) => {
              const n = jobs.filter((j) => matches(j, f.key, runs)).length
              const active = filter === f.key
              return (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setFilter(f.key)}
                  aria-pressed={active}
                  className={cx(
                    'inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[12.5px] font-medium transition-colors tabular-nums',
                    active
                      ? 'border-[var(--accent)] bg-[var(--accent)] text-white'
                      : 'border-[var(--border-1)] bg-[var(--bg-surface)] text-[var(--ink-2)] hover:border-[var(--border-2)] hover:text-[var(--ink-1)]'
                  )}
                >
                  {f.label}
                  <span
                    className={cx(
                      'rounded px-1 font-mono text-[10.5px]',
                      active ? 'bg-white/20 text-white' : 'bg-[var(--bg-subtle)] text-[var(--ink-3)]'
                    )}
                  >
                    {n}
                  </span>
                </button>
              )
            })}
          </div>
          <div className="ml-auto w-full sm:w-56">
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="搜索任务名 / 命令"
              aria-label="搜索任务"
              className="h-8 text-[13px]"
            />
          </div>
        </div>
      ) : null}

      {err ? (
        <Card className="p-4">
          <p className="text-[13px] text-[var(--danger-text)]">{err}</p>
        </Card>
      ) : null}

      {!jobs ? (
        <div className="flex items-center gap-2 py-16 text-[13px] text-[var(--ink-2)]">
          <Spinner /> 加载中…
        </div>
      ) : jobs.length === 0 ? (
        <Card>
          <Empty title="还没有任务" hint="点右上角「新建任务」或到端点规则里自动生成" />
        </Card>
      ) : visible.length === 0 ? (
        <Card>
          <Empty
            title="没有匹配的任务"
            hint="换个筛选条件或清空搜索词"
            action={
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setFilter('all')
                  setQ('')
                }}
              >
                清除筛选
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="space-y-3">
          {visible.map((j) => {
            const st = statsFor(j.id)
            const busy = busyId === j.id
            return (
              <Card key={j.id} hover>
                <CardBody className="flex flex-wrap items-center justify-between gap-4 py-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        to={`/jobs/${j.id}`}
                        className="truncate text-[14.5px] font-semibold text-[var(--ink-1)] hover:text-[var(--accent-text)] hover:underline"
                      >
                        {j.name}
                      </Link>
                      <Badge tone={j.enabled ? 'green' : 'gray'}>
                        {j.enabled ? '启用' : '暂停'}
                      </Badge>
                      <Badge tone="blue">{j.schedule}</Badge>
                      {j.rule_id ? <Badge tone="yellow">规则</Badge> : null}
                      {j.oneshot ? <Badge tone="gray">一次性</Badge> : null}
                    </div>
                    <p className="mt-1 truncate font-mono text-[11.5px] text-[var(--ink-3)]">
                      {j.exec_argv}
                    </p>
                    <p className="mt-1 text-[12px] text-[var(--ink-2)] tabular-nums">
                      近期运行 {st.total} 次（成功 {st.ok} / 失败 {st.bad}）
                      {j.enabled && j.next_run_at ? ` · 下次 ${relTime(j.next_run_at)}` : ''}
                      {st.last ? ` · 最近 ${relTime(st.last.created_at)}` : ''}
                    </p>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                    <Button
                      variant="primary"
                      size="sm"
                      disabled={busy}
                      onClick={() => act(j.id, () => api.runJob(j.id))}
                    >
                      {busy ? <Spinner className="border-white/40 border-t-white" /> : null}
                      立即运行
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={busy}
                      onClick={() => act(j.id, () => api.toggleJob(j.id))}
                    >
                      {j.enabled ? '暂停' : '启用'}
                    </Button>
                    <JobForm
                      job={j}
                      onDone={load}
                      trigger={
                        <Button variant="secondary" size="sm">
                          编辑
                        </Button>
                      }
                    />
                    <Button
                      variant="danger"
                      size="sm"
                      disabled={busy}
                      onClick={() => setDelJob(j)}
                    >
                      删除
                    </Button>
                  </div>
                </CardBody>
              </Card>
            )
          })}
        </div>
      )}

      <ConfirmDialog
        open={!!delJob}
        title={`删除任务「${delJob?.name || ''}」？`}
        message="删除后任务将停止调度，历史运行记录可能一并失效。"
        busy={busyId === delJob?.id}
        onCancel={() => setDelJob(null)}
        onConfirm={async () => {
          const target = delJob
          setDelJob(null)
          await act(target.id, () => api.deleteJob(target.id))
        }}
      />
    </div>
  )
}
