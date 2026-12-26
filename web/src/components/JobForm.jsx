import React from 'react'
import { api } from '../api.js'
import { Button, Card, CardBody, CardTitle, Field, Input, Spinner, Textarea, cx } from './ui.jsx'

const BLANK_JOB = {
  name: '',
  schedule: '@every 5m',
  exec_argv: '["/bin/sh","-c","date"]',
  shell_cmd: 'date',
  cmd_mode: 'shell', // 'shell' | 'argv'
  payload: '{}',
  timeout_sec: 60,
  max_attempts: 3,
  notify: [],
}

const SCHEDULE_PRESETS = [
  ['每分钟', '@every 1m'],
  ['每 5 分钟', '@every 5m'],
  ['每小时', '0 * * * *'],
  ['每天 03:00', '0 3 * * *'],
  ['每周一 09:00', '0 9 * * 1'],
]

function parseShellArgv(raw) {
  try {
    const arr = JSON.parse(raw)
    if (Array.isArray(arr) && arr.length === 3 && (arr[0] === '/bin/sh' || arr[0] === 'sh') && arr[1] === '-c') {
      return { cmd_mode: 'shell', shell_cmd: String(arr[2] ?? ''), exec_argv: raw }
    }
  } catch {
    /* 保留 argv 模式 */
  }
  return { cmd_mode: 'argv', shell_cmd: '', exec_argv: raw || '["/bin/sh","-c","date"]' }
}

// JobForm 同时用于「新建」和「编辑」：传 job 就是编辑，不传就是新建。
export default function JobForm({ job, onDone, onCancel, trigger, defaultOpen = false }) {
  const editing = !!job
  const [open, setOpen] = React.useState(defaultOpen)
  const [busy, setBusy] = React.useState(false)
  const [err, setErr] = React.useState('')
  const [f, setF] = React.useState(() => {
    if (!job) return BLANK_JOB
    const parsed = parseShellArgv(job.exec_argv)
    return {
      name: job.name,
      schedule: job.schedule,
      payload: job.payload || '{}',
      timeout_sec: job.timeout_sec,
      max_attempts: job.max_attempts,
      notify: job.notify || [],
      ...parsed,
    }
  })
  const [channels, setChannels] = React.useState([])
  const set = (k) => (e) => setF((cur) => ({ ...cur, [k]: e.target.value }))

  const loadChannels = React.useCallback(() => {
    api
      .channels()
      .then((cs) => setChannels(cs || []))
      .catch(() => setChannels([]))
  }, [])

  React.useEffect(() => {
    if (open) loadChannels()
  }, [open, loadChannels])

  const openForm = () => {
    if (editing) {
      const parsed = parseShellArgv(job.exec_argv)
      setF({
        name: job.name,
        schedule: job.schedule,
        payload: job.payload || '{}',
        timeout_sec: job.timeout_sec,
        max_attempts: job.max_attempts,
        notify: job.notify || [],
        ...parsed,
      })
    } else {
      setF(BLANK_JOB)
    }
    setErr('')
    setOpen(true)
  }

  if (!open) {
    return trigger ? (
      <span className="inline-flex" onClick={openForm}>
        {trigger}
      </span>
    ) : (
      <Button variant="primary" onClick={openForm}>
        新建任务
      </Button>
    )
  }

  const switchMode = (next) => {
    setF((cur) => {
      if (next === cur.cmd_mode) return cur
      if (next === 'argv') {
        return {
          ...cur,
          cmd_mode: 'argv',
          exec_argv: JSON.stringify(['/bin/sh', '-c', cur.shell_cmd || 'echo ok']),
        }
      }
      const parsed = parseShellArgv(cur.exec_argv)
      return {
        ...cur,
        cmd_mode: 'shell',
        shell_cmd: parsed.cmd_mode === 'shell' ? parsed.shell_cmd : cur.shell_cmd,
      }
    })
  }

  const toggleChannel = (id) => () => {
    setF((cur) => {
      const exists = cur.notify.some((b) => b.channel_id === id)
      return {
        ...cur,
        notify: exists
          ? cur.notify.filter((b) => b.channel_id !== id)
          : [...cur.notify, { channel_id: id, events: ['failure'] }],
      }
    })
  }

  const toggleEvent = (id, event) => (e) => {
    const checked = e.target.checked
    setF((cur) => ({
      ...cur,
      notify: cur.notify.map((b) => {
        if (b.channel_id !== id) return b
        const events = checked
          ? [...new Set([...(b.events || []), event])]
          : (b.events || []).filter((v) => v !== event)
        return { ...b, events }
      }),
    }))
  }

  const submit = async () => {
    setBusy(true)
    setErr('')
    const exec_argv =
      f.cmd_mode === 'shell'
        ? JSON.stringify(['/bin/sh', '-c', f.shell_cmd])
        : f.exec_argv
    const body = {
      name: f.name,
      schedule: f.schedule,
      exec_argv,
      payload: f.payload,
      timeout_sec: Number(f.timeout_sec) || 60,
      max_attempts: Number(f.max_attempts) || 3,
      notify: f.notify,
    }
    if (f.cmd_mode === 'shell' && !f.shell_cmd.trim()) {
      setErr('请填写要执行的 Shell 命令')
      setBusy(false)
      return
    }
    try {
      if (editing) await api.updateJob(job.id, body)
      else await api.createJob(body)
      setOpen(false)
      if (!editing) setF(BLANK_JOB)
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
        <CardTitle hint={editing ? `任务 ${job.id}` : '独立于端点的手工定时任务'}>
          {editing ? '编辑任务' : '新建任务'}
        </CardTitle>
        <div className="grid gap-3.5 md:grid-cols-2">
          <Field label="任务名">
            <Input value={f.name} onChange={set('name')} placeholder="每日巡检" />
          </Field>
          <Field label="调度表达式" hint="@every 30s / @every 5m / 5 段 cron">
            <Input value={f.schedule} onChange={set('schedule')} className="font-mono text-[13px]" />
            <div className="mt-1.5 flex flex-wrap gap-1">
              {SCHEDULE_PRESETS.map(([label, expr]) => (
                <button
                  key={expr}
                  type="button"
                  onClick={() => setF((cur) => ({ ...cur, schedule: expr }))}
                  className={cx(
                    'rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors',
                    f.schedule === expr
                      ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                      : 'border-[var(--border-1)] bg-[var(--bg-subtle)] text-[var(--ink-2)] hover:text-[var(--ink-1)]'
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
          </Field>
          <Field label="超时（秒）">
            <Input type="number" min={1} max={3600} value={f.timeout_sec} onChange={set('timeout_sec')} />
          </Field>
          <Field label="最大尝试次数">
            <Input type="number" min={1} max={10} value={f.max_attempts} onChange={set('max_attempts')} />
          </Field>

          <div className="md:col-span-2">
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <span className="text-[12.5px] font-medium text-[var(--ink-2)]">执行命令</span>
              <div className="inline-flex rounded-lg border border-[var(--border-1)] bg-[var(--bg-subtle)] p-0.5">
                {[
                  ['shell', 'Shell 命令'],
                  ['argv', 'JSON 数组'],
                ].map(([k, label]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => switchMode(k)}
                    className={cx(
                      'rounded-md px-2.5 py-0.5 text-[11.5px] font-medium transition-colors',
                      f.cmd_mode === k
                        ? 'bg-[var(--bg-surface)] text-[var(--ink-1)] shadow-[var(--shadow-xs)]'
                        : 'text-[var(--ink-3)] hover:text-[var(--ink-1)]'
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            {f.cmd_mode === 'shell' ? (
              <>
                <Textarea
                  rows={2}
                  value={f.shell_cmd}
                  onChange={set('shell_cmd')}
                  placeholder='echo "running {{ job.name }}"; date'
                />
                <p className="mt-1 text-[11.5px] text-[var(--ink-3)]">
                  自动包装为 <code className="font-mono">["/bin/sh","-c","…"]</code>；支持 <code className="font-mono">{'{{ payload.x }}'}</code>、<code className="font-mono">$HOOKDOCK_PAYLOAD</code>
                </p>
              </>
            ) : (
              <Textarea rows={2} value={f.exec_argv} onChange={set('exec_argv')} />
            )}
          </div>

          <div className="md:col-span-2">
            <Field label="Payload（JSON）" hint="供 {{ payload.x }} 模板替换或 $HOOKDOCK_PAYLOAD 环境变量读取">
              <Textarea rows={2} value={f.payload} onChange={set('payload')} />
            </Field>
          </div>

          <div className="md:col-span-2">
            <p className="mb-1.5 text-[12.5px] font-medium text-[var(--ink-2)]">完成 / 失败推送</p>
            {channels.length === 0 ? (
              <p className="rounded-lg border border-dashed border-[var(--border-1)] px-3 py-2 text-[12px] text-[var(--ink-3)]">
                还没有推送渠道。先到「推送」页新建渠道，再回来绑定。
              </p>
            ) : (
              <div className="space-y-2 rounded-lg border border-[var(--border-1)] bg-[var(--bg-subtle)] p-3">
                {channels.map((c) => {
                  const b = f.notify.find((x) => x.channel_id === c.id)
                  return (
                    <div key={c.id} className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
                      <label className="flex cursor-pointer items-center gap-1.5 text-[13px] text-[var(--ink-1)]">
                        <input
                          type="checkbox"
                          className="size-4 accent-[var(--accent)]"
                          checked={!!b}
                          onChange={toggleChannel(c.id)}
                        />
                        {c.name}
                        {!c.enabled ? <span className="text-[11px] text-[var(--ink-3)]">（已停用）</span> : null}
                      </label>
                      {b ? (
                        <>
                          <label className="flex cursor-pointer items-center gap-1 text-[12px] text-[var(--ink-2)]">
                            <input
                              type="checkbox"
                              className="size-3.5 accent-[var(--accent)]"
                              checked={(b.events || []).includes('success')}
                              onChange={toggleEvent(c.id, 'success')}
                            />
                            成功时
                          </label>
                          <label className="flex cursor-pointer items-center gap-1 text-[12px] text-[var(--ink-2)]">
                            <input
                              type="checkbox"
                              className="size-3.5 accent-[var(--accent)]"
                              checked={(b.events || []).includes('failure')}
                              onChange={toggleEvent(c.id, 'failure')}
                            />
                            失败时
                          </label>
                        </>
                      ) : null}
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>
        {err ? (
          <p role="alert" className="mt-3 rounded-lg border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3 py-2 text-[12.5px] text-[var(--danger-text)]">
            {err}
          </p>
        ) : null}
        <div className="mt-4 flex gap-2">
          <Button variant="primary" onClick={submit} disabled={busy}>
            {busy ? <Spinner className="border-white/40 border-t-white" /> : null}
            {editing ? '保存修改' : '创建任务'}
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
