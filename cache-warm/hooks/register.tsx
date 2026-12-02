import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, TurnUsage } from 'claude-code'

import type { Cache } from '../types'

const cache = atom({ plugin: 'cache-warm', key: 'cache' } as const, null)
const now = atom({ plugin: 'cache-warm', key: 'now' } as const, 0)
const isHidden = atom({ plugin: 'cache-warm', key: 'isHidden' } as const, false)
const isPinging = atom({ plugin: 'cache-warm', key: 'isPinging' } as const, false)
const isAuto = atom({ plugin: 'cache-warm', key: 'isAuto' } as const, false)
const autoPings = atom({ plugin: 'cache-warm', key: 'autoPings' } as const, 0)

const MAX_AUTO = 3

const HOUR = 3_600_000
const FIVE_MIN = 300_000

const k = (n: number) => (n >= 1000 ? `${Math.round(n / 1000)}k` : `${n}`)
const mmss = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

// A write names its lifetime; a read-only response keeps the last one known.
const ttlOf = (usage: TurnUsage | undefined, prev: number) =>
  usage?.ephemeral_1h_input_tokens ? HOUR : usage?.ephemeral_5m_input_tokens ? FIVE_MIN : prev

// ponytail: `at` is when the turn ended, a few seconds after its last request
// began, so the countdown can run a little long. Exact start needs turn.step.
async function record($: EngineInterface, usage: TurnUsage | undefined) {
  const at = await $.clock.now()
  const { context } = await $.session.usage()
  await update($, cache, (prev): Cache => ({
    at,
    ttlMs: ttlOf(usage, prev?.ttlMs ?? FIVE_MIN),
    tokens: context.tokens ?? prev?.tokens ?? 0,
  }))
  await update($, now, () => at)
}

async function keepWarm($: EngineInterface) {
  if (await read($, isPinging)) return
  await update($, isPinging, () => true)
  try {
    const sentAt = await $.clock.now()
    // No effort named: anything else may write the whole conversation again.
    const r = await $.model.fork({ prompt: 'Cache ping. You have no tools. Reply with just: ok' })
    if (r.isAnswered) {
      await update($, cache, (prev): Cache | null =>
        prev && { ...prev, at: sentAt, ttlMs: ttlOf(r.usage as TurnUsage, prev.ttlMs) },
      )
      $.ui.toast('Cache warmed')
    } else {
      $.ui.toast(`Cache ping failed: ${r.reason}`)
    }
  } finally {
    await update($, isPinging, () => false)
  }
}

// Auto warm: ping once the cache is near its end, at most MAX_AUTO times
// between two prompts of the person's, so a forgotten toggle stops by itself.
async function tick($: EngineInterface) {
  const t = await $.clock.now()
  await update($, now, () => t)
  const c = await read($, cache)
  if (!c || !(await read($, isAuto)) || (await read($, isPinging))) return
  const left = c.at + c.ttlMs - t
  const due = Math.min(180_000, c.ttlMs * 0.2)
  if (left <= 0 || left > due || (await read($, autoPings)) >= MAX_AUTO) return
  await update($, autoPings, n => n + 1)
  await keepWarm($)
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const r = await next(e)
    $.clock.every(1000, () => void tick($))
    return r
  })

  on('turn.complete', async ($, e, next) => {
    const r = await next(e)
    if (!e.agentId) {
      await record($, 'usage' in e ? e.usage : undefined)
      await update($, isHidden, () => false)
      await update($, autoPings, () => 0)
    }
    return r
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const c = await read($, cache)
    if (e.props.hasSurvey || e.props.isWorking || !c || (await read($, isHidden))) return next(e)

    const { Box, Text, Button, Progress } = $.ui.resolve(e)
    const left = c.at + c.ttlMs - (await read($, now))
    const isWarm = left > 0
    const color = !isWarm ? 'red' : left < c.ttlMs * 0.2 ? 'yellow' : 'green'
    const pinging = await read($, isPinging)
    const auto = await read($, isAuto)
    const pings = await read($, autoPings)

    return (
      <Box flexDirection="column" borderStyle="round" borderColor={color} paddingX={1} gap={1}>
        <Box alignItems="center" gap={2}>
          <Box flexGrow={1}>
            <Progress
              label={isWarm ? '◷ Cache warm' : '◷ Cache cold'}
              value={isWarm ? left / c.ttlMs : 0}
              valueText={isWarm ? mmss(left) : 'expired'}
              color={color}
            />
          </Box>
          <Box gap={1} flexShrink={0}>
            <Button
              key="warm"
              label={pinging ? 'Warming…' : 'Keep warm'}
              onPress={() => void keepWarm($)}
            />
            <Button
              key="auto"
              label={auto ? `Auto warm: on ${pings}/${MAX_AUTO}` : 'Auto warm: off'}
              onPress={() => update($, isAuto, v => !v)}
            />
            <Button key="hide" label="Hide" onPress={() => update($, isHidden, () => true)} />
          </Box>
        </Box>
        <Box flexDirection="column">
          <Text>
            {c.ttlMs === HOUR ? '1 hour' : '5 minute'} cache, as Anthropic's last reply set it.{' '}
            {isWarm
              ? `Reply now and ${k(c.tokens)} tokens cost 5 to 10% as much.`
              : `Next reply writes ${k(c.tokens)} tokens again at full price.`}
          </Text>
          <Text dimColor size="footnote">
            {auto
              ? pings >= MAX_AUTO
                ? `Auto warm used its ${MAX_AUTO} pings. Send a prompt to reset it.`
                : `Auto warm pings when ${mmss(Math.min(180_000, c.ttlMs * 0.2))} is left, up to ${MAX_AUTO - pings} more times until your next prompt.`
              : 'Each ping reads the chat from cache for a small part of the price (5 to 10%). Letting it go cold means writing it all again.'}
          </Text>
        </Box>
      </Box>
    )
  })
}
