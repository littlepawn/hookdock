import React from 'react'
import { OPENAPI } from '../openapi.gen.js'
import { Badge, Card, CardBody, CardTitle, CopyButton, cx } from '../components/ui.jsx'

const NAV = [
  ['overview', '概览'],
  ['auth', '认证与令牌'],
  ['hook', '接收事件'],
  ['inline', '内联下单'],
  ['endpoints', '端点与规则'],
  ['jobs', '任务与运行'],
  ['channels', '推送渠道'],
  ['openapi', 'OpenAPI 路径'],
]

function Sec({ id, title, children }) {
  return (
    <Card id={`doc-${id}`} className="scroll-mt-20">
      <CardBody>
        <CardTitle>{title}</CardTitle>
        <div className="space-y-3 text-[13px] leading-relaxed text-[var(--ink-2)]">{children}</div>
      </CardBody>
    </Card>
  )
}

function Code({ children, label }) {
  const txt = String(children).trim()
  return (
    <div className="relative">
      {label ? (
        <div className="mb-1 flex items-center justify-between">
          <p className="text-[11.5px] font-medium text-[var(--ink-3)]">{label}</p>
          <CopyButton text={txt} label="复制" variant="ghost" size="xs" />
        </div>
      ) : null}
      <pre className="scroll-thin overflow-auto rounded-lg border border-[var(--border-1)] bg-[var(--bg-code)] p-3 font-mono text-[11.5px] leading-relaxed text-[var(--ink-1)] whitespace-pre-wrap break-all">
        {txt}
      </pre>
    </div>
  )
}

export default function Docs({ origin }) {
  const [active, setActive] = React.useState('overview')
  const base = origin || (typeof window !== 'undefined' ? window.location.origin : '')
  const paths = Object.entries(OPENAPI?.paths || {})

  const jump = (id) => {
    setActive(id)
    const el = document.getElementById(`doc-${id}`)
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-[20px] font-semibold tracking-tight text-[var(--ink-1)]">API 文档</h1>
        <p className="mt-1 text-[13px] text-[var(--ink-2)]">
          当前版本 <Badge tone="blue">v{OPENAPI?.info?.version || '0.3.0'}</Badge> · 机器可读规范：{' '}
          <a
            href="/openapi.json"
            className="text-[var(--accent-text)] hover:underline"
            target="_blank"
            rel="noreferrer"
          >
            /openapi.json
          </a>
          （OpenAPI 3.1，可直接导入 Apifox / Postman / Insomnia）
        </p>
      </div>

      <nav className="flex flex-wrap gap-1.5">
        {NAV.map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => jump(id)}
            className={cx(
              'h-8 rounded-lg border px-3 text-[12.5px] font-medium transition-colors',
              active === id
                ? 'border-[var(--accent)] bg-[var(--accent)] text-white'
                : 'border-[var(--border-1)] bg-[var(--bg-surface)] text-[var(--ink-2)] hover:border-[var(--border-2)] hover:text-[var(--ink-1)]'
            )}
          >
            {label}
          </button>
        ))}
      </nav>

      <div className="space-y-4">
        <Sec id="overview" title="概览">
          <p>
            hookdock 是现代 Webhook 接收 + 规则化定时任务网关：外部服务将请求 POST 到{' '}
            <code className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 font-mono text-[11.5px] text-[var(--ink-1)]">
              /hook/&lt;slug&gt;
            </code>
            ，全量留档；命中规则或携带内联任务指令的请求会生成带指数退避重试、超时杀进程树与死信重投的可靠任务。
          </p>
          <Code label="Base URL">{base}</Code>
        </Sec>

        <Sec id="auth" title="认证与令牌">
          <p>
            管理 API 与已启用令牌后的 Webhook 入口统一使用{' '}
            <code className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 font-mono text-[11.5px] text-[var(--ink-1)]">
              X-Api-Token
            </code>{' '}
            请求头（同时兼容旧版 <code className="font-mono text-[11.5px]">X-Admin-Token</code> 与{' '}
            <code className="font-mono text-[11.5px]">Authorization: Bearer</code>；但 <code className="font-mono text-[11.5px]">/hook/</code> 路径为避免与端点自身鉴权混淆，只接受 <code className="font-mono text-[11.5px]">X-Api-Token</code> / <code className="font-mono text-[11.5px]">X-Admin-Token</code>）。
          </p>
          <Code label="管理接口 Header">{`X-Api-Token: hk_your_token_here`}</Code>
          <p>
            可在「令牌」页签发多角色（<code className="font-mono">sender</code> / <code className="font-mono">trigger</code> / <code className="font-mono">operator</code> / <code className="font-mono">admin</code>）、细粒度权限及端点作用域的令牌。
          </p>
        </Sec>

        <Sec id="hook" title="接收事件">
          <p>任意 HTTP 方法向端点发送请求都会记录 headers（脱敏）、query 与 body：</p>
          <Code label="cURL 示例">{`curl -X POST '${base}/hook/demo' \\
  -H 'Content-Type: application/json' \\
  -H 'X-Api-Token: hk_...' \\
  -d '{"action":"deploy","repo":"my-app"}'`}</Code>
          <p>
            若端点配置了 <code className="font-mono">auth=token</code>，需附带{' '}
            <code className="font-mono">X-Hook-Token</code>；配置了{' '}
            <code className="font-mono">auth=hmac</code>，需附带{' '}
            <code className="font-mono">X-Hub-Signature-256: sha256=&lt;HMAC-SHA256&gt;</code>。
          </p>
        </Sec>

        <Sec id="inline" title="内联下单（hook.trigger）">
          <p>
            持有 <code className="font-mono">hook.trigger</code> 权限的令牌可在发送 webhook 时通过{' '}
            <code className="font-mono">body.__job__</code> 或 <code className="font-mono">X-Hook-Job</code>{' '}
            头直接创建任务，无需提前配置规则：
          </p>
          <Code label="JSON body.__job__ 示例">{`{
  "service": "api",
  "__job__": {
    "name": "即时检查",
    "schedule": "@every 1m",
    "exec_argv": ["/bin/sh", "-c", "echo checking {{ payload.service }}"],
    "oneshot": true
  }
}`}</Code>
        </Sec>

        <Sec id="endpoints" title="端点与规则">
          <p>
            端点 API 支持 CRUD（<code className="font-mono">/api/endpoints</code> 与{' '}
            <code className="font-mono">/api/endpoints/:key</code>），返回值中的{' '}
            <code className="font-mono">secret</code> 始终经过掩码脱敏；PUT 更新时原样回传掩码表示不修改原密钥。
          </p>
          <p>
            规则支持 <code className="font-mono">body</code> / <code className="font-mono">query</code> /{' '}
            <code className="font-mono">header</code> 三种来源与 <code className="font-mono">eq</code> /{' '}
            <code className="font-mono">contains</code> / <code className="font-mono">prefix</code> /{' '}
            <code className="font-mono">regex</code> / <code className="font-mono">exists</code> 五种匹配。
          </p>
        </Sec>

        <Sec id="jobs" title="任务与运行">
          <p>
            调度语法支持 <code className="font-mono">@every 30s</code>、<code className="font-mono">@every 5m</code>{' '}
            及标准 5 段 cron（如 <code className="font-mono">0 3 * * *</code>）。失败执行按指数退避重试，耗尽次数进入死信状态，可通过{' '}
            <code className="font-mono">POST /api/runs/:id/retry</code> 人工重投。
          </p>
        </Sec>

        <Sec id="channels" title="推送渠道">
          <p>
            内置 Bark、企业微信、钉钉、飞书、Server 酱、PushPlus、Telegram、Slack、Discord、ntfy、Gotify、SMTP 邮件与通用 Webhook 共 13 种渠道。通过{' '}
            <code className="font-mono">GET /api/channels/types</code> 查看各渠道字段定义。
          </p>
        </Sec>

        <Sec id="openapi" title="OpenAPI 路径清单">
          <div className="divide-y divide-[var(--border-1)] rounded-lg border border-[var(--border-1)]">
            {paths.map(([p, methods]) => (
              <div key={p} className="flex flex-wrap items-center gap-2 px-3 py-2">
                <div className="flex flex-wrap gap-1">
                  {Object.keys(methods).map((m) => (
                    <Badge key={m} tone={m === 'get' ? 'blue' : m === 'delete' ? 'red' : 'green'}>
                      {m.toUpperCase()}
                    </Badge>
                  ))}
                </div>
                <code className="font-mono text-[12px] text-[var(--ink-1)]">{p}</code>
                <span className="ml-auto text-[12px] text-[var(--ink-3)]">
                  {Object.values(methods)[0]?.summary || ''}
                </span>
              </div>
            ))}
          </div>
        </Sec>
      </div>
    </div>
  )
}
