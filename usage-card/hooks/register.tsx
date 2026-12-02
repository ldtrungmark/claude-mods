// usage-card: ctx / 5h / 7d as small colored bars above the prompt.
import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, SessionRateLimit, Timer } from 'claude-code'
import type { UsageCardSnap } from '../types'

const BAR = 14 // bar width in cells
const LABELS: Record<string, string> = { five_hour: '5h', seven_day: '7d' }

const snap = atom({ plugin: 'usage-card', key: 'snap' } as const, { windows: [] } as UsageCardSnap)
const tick = atom({ plugin: 'usage-card', key: 'tick' } as const, 0)

export const color = (p: number) => (p >= 80 ? '#e5534b' : p >= 50 ? '#d4a72c' : '#3fb950')

export function countdown(ms: number) {
  const m = Math.max(0, Math.ceil(ms / 60_000))
  if (m < 1) return 'now'
  if (m < 60) return `${m}m`
  const h = Math.floor(m / 60)
  return h < 24 ? `${h}h${String(m % 60).padStart(2, '0')}` : `${Math.floor(h / 24)}d${h % 24}h`
}

async function take($: EngineInterface, ctx: number | undefined | null, limits: readonly SessionRateLimit[]) {
  const windows = limits
    .filter(w => w.kind in LABELS && Number.isFinite(w.percentUsed))
    .map(w => ({ kind: w.kind, percentUsed: w.percentUsed, resetsAt: w.resetsAt }))
  await update($, snap, old => ({ ctx: ctx ?? old.ctx, windows: windows.length ? windows : old.windows }))
}

export const register: Register = on => {
  let timer: Timer | undefined

  on('session.start', async ($, e, next) => {
    const r = await next(e)
    timer?.cancel()
    timer = $.clock.every(60_000, () => void update($, tick, n => n + 1).catch(() => {}))
    const u = await $.session.usage().catch(() => null)
    if (u) await take($, u.context.percent, u.rateLimits).catch(() => {})
    return r
  })

  on('session.measure', async ($, e, next) => {
    const r = await next(e)
    await take($, e.context.percent, e.rateLimits).catch(() => {})
    return r
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    await read($, tick)
    const s = await read($, snap)
    if (e.props.hasSurvey || (s.ctx == null && !s.windows.length)) return next(e)
    const { Box, Progress } = $.ui.resolve(e)
    const now = await $.clock.now()

    const meter = (key: string, label: string, pct: number, extra?: string) => {
      const p = Math.min(Math.max(pct, 0), 100)
      return (
        <Box key={key} width={BAR} flexShrink={0}>
          <Progress label={label} value={p} max={100} valueText={`${Math.round(p)}%${extra ? `  ${extra}` : ''}`} color={color(p)} />
        </Box>
      )
    }

    const items = []
    if (s.ctx != null) items.push(meter('ctx', 'ctx', s.ctx))
    for (const w of [...s.windows].sort((a, b) => a.kind.localeCompare(b.kind))) {
      const reset = w.resetsAt ? Date.parse(w.resetsAt) : NaN
      if (Number.isFinite(reset) && reset <= now) continue // stale, wait for fresh reading
      if (w.kind === 'seven_day' && w.percentUsed < 50) continue
      const extra = Number.isFinite(reset) && w.percentUsed >= 50 ? `↻ ${countdown(reset - now)}` : undefined
      items.push(meter(w.kind, LABELS[w.kind] ?? w.kind, w.percentUsed, extra))
    }

    return (
      <Box flexDirection="row" paddingX={1} gap={3} flexWrap="wrap">
        {items}
      </Box>
    )
  })
}
