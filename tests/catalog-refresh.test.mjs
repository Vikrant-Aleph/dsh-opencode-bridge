import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { ProxyPool } from '../lib/proxy-pool.js'
import { FreeModelCatalog } from '../lib/catalog.js'
import { OpenCodeFreeAdapter } from '../lib/adapter.js'

// No network and no real waiting: even abort-ignoring transports are controlled.
// The catalog has exactly one source, the way the official client does, so each refresh
// round is one request rather than the pair this file used to model.
const CATALOG = 'https://models.opencode.ai/experimental/v2.0/api.json?type=chat,decision,image,video'
const TTL = 300_000
const BACKOFF = 60_000
const flush = async () => { for (let i = 0; i < 50; i++) await Promise.resolve() }
const ids = models => models.map(model => model.id)
const cost = (input, output) => ({ text: { input: { price: input }, output: { price: output } } })
const meta = (id, extra = {}) => ({
  id, name: id, type: 'chat', cost: cost(0, 0), modalities: { input: ['text'], output: ['text'] },
  api: { 'chat-completions': { sdk: { opencodeai: '@opencode/ai/providers/openai-compatible' } } }, ...extra,
})
const registry = models => ({ opencode: { models: Object.fromEntries(models.map(model => [model.id, model])) } })
const response = (body, status = 200, headers = {}) => ({ ok: status >= 200 && status < 300, status, headers: new Headers(headers), json: async () => body })
const deferred = () => {
  let resolve, reject
  const promise = new Promise((yes, no) => { resolve = yes; reject = no })
  return { promise, resolve, reject }
}

function setup(t, options = {}) {
  let now = 1_000_000
  let nextTimer = 0
  const timers = new Map()
  t.mock.method(Date, 'now', () => now)
  t.mock.method(Math, 'random', () => 0.5)
  t.mock.method(globalThis, 'setTimeout', (fn, delay = 0, ...args) => {
    const timer = { id: ++nextTimer, unref() { return this }, ref() { return this } }
    timers.set(timer, { at: now + Number(delay), fn: () => fn(...args) })
    return timer
  })
  t.mock.method(globalThis, 'clearTimeout', timer => { timers.delete(timer) })
  const calls = []
  let source = registry([meta('alpha')])
  t.mock.method(globalThis, 'fetch', async (url, init = {}) => {
    assert.equal(String(url), CATALOG, `unexpected network URL: ${url}`)
    const call = { url: String(url), signal: init.signal, headers: new Headers(init.headers) }
    calls.push(call)
    const value = source
    if (typeof value === 'function') return value(call)
    if (value instanceof Error) throw value
    return response(value)
  })
  const catalog = new FreeModelCatalog({ includeDeprecated: false, extraModels: [], ...options })
  t.after(() => catalog.dispose())
  return {
    catalog, calls, timers,
    set: value => { source = value },
    good: models => { source = registry(models) },
    async tick(ms) {
      const target = now + ms
      for (;;) {
        const due = [...timers].filter(([, timer]) => timer.at <= target).sort((a, b) => a[1].at - b[1].at)[0]
        if (!due) break
        now = due[1].at
        timers.delete(due[0])
        due[1].fn()
        await flush()
      }
      now = target
      await flush()
    },
  }
}

function holdRound(f) {
  const gate = deferred()
  f.set(() => gate.promise)
  return {
    resolve(models) { gate.resolve(response(registry(models))) },
    gate,
  }
}

function observed(promise) {
  const state = { settled: false }
  state.done = promise.then(value => { state.settled = true; state.value = value }, error => {
    state.settled = true; state.error = error
  })
  return state
}

test('list caches for five minutes; refresh bypasses TTL and atomically reflects additions, removals and prices', async t => {
  const f = setup(t)
  assert.deepEqual(ids(await f.catalog.list()), ['alpha'])
  assert.equal(f.calls.length, 1)
  f.good([meta('beta'), meta('alpha', { cost: cost(0, 1) })])
  await f.tick(TTL - 1)
  assert.deepEqual(ids(await f.catalog.list()), ['alpha'])
  assert.equal(f.calls.length, 1)
  await f.tick(1)
  assert.deepEqual(ids(await f.catalog.list()), ['beta'])
  f.good([meta('gamma')])
  assert.deepEqual(ids(await f.catalog.refresh()), ['gamma'])
  assert.deepEqual(ids(await f.catalog.list()), ['gamma'])
  assert.equal(f.calls.length, 3)
})

test('valid empty success is cached, including replacement of a nonempty snapshot', async t => {
  const f = setup(t)
  await f.catalog.list()
  f.good([])
  assert.deepEqual(await f.catalog.refresh(), [])
  await f.tick(TTL - 1)
  assert.deepEqual(await f.catalog.list(), [])
  assert.equal(f.calls.length, 2, 'empty snapshots must not cause repeated fetches')
  await f.tick(1)
  await f.catalog.list()
  assert.equal(f.calls.length, 3)
})

for (const failure of ['network', 'HTTP', 'malformed JSON', 'invalid structure']) {
  test(`catalog ${failure} preserves the entire previous snapshot and backs off list for 60 seconds`, async t => {
    const f = setup(t)
    const first = await f.catalog.list()
    const bad = failure === 'network' ? new Error('offline')
      : failure === 'HTTP' ? () => response({}, 503)
        : failure === 'malformed JSON' ? () => ({ ok: true, status: 200, json: async () => { throw new SyntaxError('bad JSON') } })
          : { opencode: { models: [] } }
    f.set(bad)
    const retried = failure === 'network' || failure === 'HTTP'
    await f.tick(TTL)
    const failed = f.catalog.list()
    await flush()
    if (retried) await f.tick(600)
    assert.deepEqual(await failed, first)
    assert.equal(f.calls.length, retried ? 4 : 2)
    await f.tick(BACKOFF - 1)
    assert.deepEqual(await f.catalog.list(), first)
    assert.equal(f.calls.length, retried ? 4 : 2)
    f.good([meta('recovered')])
    await f.tick(1)
    assert.deepEqual(ids(await f.catalog.list()), ['recovered'])
    assert.equal(f.calls.length, retried ? 5 : 3)
  })
}

test('initial failure returns empty and list observes backoff while explicit refresh can retry immediately', async t => {
  const f = setup(t)
  f.set(new Error('offline'))
  const failed = f.catalog.list()
  await flush()
  await f.tick(600)
  assert.deepEqual(await failed, [])
  assert.deepEqual(await f.catalog.list(), [])
  assert.equal(f.calls.length, 3)
  f.good([meta('recovered')])
  assert.deepEqual(ids(await f.catalog.refresh()), ['recovered'])
  assert.equal(f.calls.length, 4)
})

test('invalid catalog containers or rows are failures rather than successful empty listings', async t => {
  const f = setup(t)
  await f.catalog.list()
  for (const bad of [
    {}, { opencode: {} }, null, { opencode: null }, { opencode: { models: null } },
    { opencode: { models: { broken: null } } }, { opencode: { models: { broken: 7 } } },
    { opencode: { models: { legacy: { id: 'legacy', cost: { input: 0, output: 0 } } } } },
  ]) {
    f.set(bad)
    assert.deepEqual(ids(await f.catalog.refresh()), ['alpha'])
  }
})

test('concurrent list and refresh callers share exactly one source fetch', async t => {
  const f = setup(t)
  const gate = holdRound(f)
  const waiting = [f.catalog.list(), f.catalog.list(), f.catalog.refresh(), f.catalog.refresh()]
  await flush()
  assert.equal(f.calls.length, 1)
  gate.resolve([meta('shared')])
  for (const result of await Promise.all(waiting)) assert.deepEqual(ids(result), ['shared'])
  assert.equal(f.calls.length, 1)
})

test('aborting one caller rejects only that waiter; the shared source signal and other callers survive', async t => {
  const f = setup(t)
  const gate = holdRound(f)
  const controller = new AbortController()
  const aborted = observed(f.catalog.list(controller.signal))
  const survivor = f.catalog.refresh()
  await flush()
  controller.abort()
  await flush()
  assert.equal(aborted.settled, true)
  assert.equal(aborted.error?.name, 'AbortError')
  assert.equal(f.calls.length, 1)
  assert.ok(f.calls.every(call => !call.signal.aborted))
  gate.resolve([meta('shared')])
  assert.deepEqual(ids(await survivor), ['shared'])
  await aborted.done
})

test('pre-aborted callers reject even when a cached snapshot exists', async t => {
  const f = setup(t)
  await f.catalog.list()
  const controller = new AbortController()
  controller.abort()
  await assert.rejects(f.catalog.list(controller.signal), { name: 'AbortError' })
  await assert.rejects(f.catalog.refresh(controller.signal), { name: 'AbortError' })
  assert.equal(f.calls.length, 1)
})

test('default total fetch timeout is 10 seconds; abort-ignoring late results cannot overwrite a newer snapshot', async t => {
  const updates = []
  const f = setup(t, { onUpdated: models => updates.push(ids(models)) })
  await f.catalog.list()
  const gate = holdRound(f)
  const pending = observed(f.catalog.refresh())
  await flush()
  await f.tick(9_999)
  assert.equal(pending.settled, false)
  await f.tick(1)
  assert.equal(pending.settled, true, 'deadline must settle even if fetch ignores abort')
  assert.equal(pending.error, undefined, 'timeout degrades to cache')
  assert.deepEqual(ids(pending.value), ['alpha'])
  assert.ok(f.calls.slice(-1).every(call => call.signal.aborted))
  f.good([meta('newer')])
  assert.deepEqual(ids(await f.catalog.refresh()), ['newer'])
  const notified = updates.length
  gate.resolve([meta('late')])
  await flush()
  assert.deepEqual(ids(await f.catalog.list()), ['newer'])
  assert.equal(updates.length, notified)
  await pending.done
})

test('configured total timeout includes response JSON decoding, not merely receiving headers', async t => {
  const f = setup(t, { fetchTimeoutMs: 125 })
  await f.catalog.list()
  const body = deferred()
  f.set(() => ({ ok: true, status: 200, json: () => body.promise }))
  const pending = observed(f.catalog.refresh())
  await flush()
  await f.tick(124)
  assert.equal(pending.settled, false)
  await f.tick(1)
  assert.equal(pending.settled, true)
  assert.deepEqual(ids(pending.value), ['alpha'])
  body.resolve(registry([meta('late')]))
  await flush()
  assert.deepEqual(ids(await f.catalog.list()), ['alpha'])
})

test('start immediately prefetches, defaults to five minutes, and returns a disposer', async t => {
  const f = setup(t)
  const dispose = f.catalog.start()
  assert.equal(typeof dispose, 'function')
  await flush()
  assert.equal(f.calls.length, 1)
  await f.tick(TTL - 1)
  assert.equal(f.calls.length, 1)
  await f.tick(1)
  assert.equal(f.calls.length, 2)
  dispose()
  await f.tick(TTL * 3)
  assert.equal(f.calls.length, 2)
})

test('refreshIntervalMs zero disables periodic work but preserves startup prefetch and on-demand TTL', async t => {
  const f = setup(t, { refreshIntervalMs: 0 })
  f.catalog.start()
  await flush()
  assert.equal(f.calls.length, 1)
  assert.equal(f.timers.size, 0)
  await f.tick(TTL * 2)
  assert.equal(f.calls.length, 1)
  await f.catalog.list()
  assert.equal(f.calls.length, 2)
})

test('small positive intervals clamp to 60 seconds; repeat start creates no second task', async t => {
  const f = setup(t, { refreshIntervalMs: 1 })
  f.catalog.start()
  f.catalog.start()
  f.catalog.start()
  await flush()
  assert.equal(f.calls.length, 1)
  await f.tick(59_999)
  assert.equal(f.calls.length, 1)
  await f.tick(1)
  assert.equal(f.calls.length, 2)
  await f.tick(60_000)
  assert.equal(f.calls.length, 3)
})

test('periodic scheduling is completion-relative with no overlap or catch-up storm', async t => {
  const f = setup(t, { refreshIntervalMs: 60_000, fetchTimeoutMs: 300_000 })
  const gate = holdRound(f)
  f.catalog.start()
  await flush()
  await f.tick(120_000)
  assert.equal(f.calls.length, 1)
  gate.resolve([meta('ready')])
  await flush()
  f.good([meta('next')])
  await f.tick(59_999)
  assert.equal(f.calls.length, 1)
  await f.tick(1)
  assert.equal(f.calls.length, 2)
})

test('dispose stops timers, aborts in-flight background work, rejects related waiters and blocks late publication', async t => {
  const updates = []
  const f = setup(t, { refreshIntervalMs: 60_000, onUpdated: models => updates.push(ids(models)) })
  const gate = holdRound(f)
  const dispose = f.catalog.start()
  const waiter = observed(f.catalog.list())
  await flush()
  dispose()
  f.catalog.dispose()
  await flush()
  assert.ok(f.calls.every(call => call.signal?.aborted))
  assert.equal(waiter.settled, true)
  assert.equal(waiter.error?.name, 'AbortError')
  assert.equal(f.timers.size, 0)
  gate.resolve([meta('too-late')])
  await flush()
  await f.tick(TTL * 3)
  assert.equal(f.calls.length, 1)
  assert.deepEqual(updates, [])
  await assert.rejects(f.catalog.list(), { name: 'AbortError' })
  await assert.rejects(f.catalog.refresh(), { name: 'AbortError' })
  await waiter.done
})

test('onUpdated only reports actual snapshot changes; callback exceptions do not break cache or periodic refresh', async t => {
  const updates = []
  const f = setup(t, { refreshIntervalMs: 60_000, onUpdated(models) {
    updates.push(models.map(model => ({ ...model })))
    throw new Error('consumer failure')
  } })
  f.catalog.start()
  await flush()
  assert.deepEqual(ids(await f.catalog.list()), ['alpha'])
  assert.equal(updates.length, 1)
  await f.catalog.refresh()
  assert.equal(updates.length, 1)
  f.good([meta('alpha', { name: 'New name', limit: { context: 1234, output: 100 } })])
  assert.equal((await f.catalog.refresh())[0].contextWindow, 1234)
  assert.equal(updates.length, 2, 'metadata changes count even when IDs do not change')
  f.set(new Error('offline'))
  const failed = f.catalog.refresh()
  await flush()
  await f.tick(600)
  await failed
  assert.equal(updates.length, 2)
  f.good([])
  await f.tick(60_000)
  assert.deepEqual(await f.catalog.list(), [])
  assert.equal(updates.length, 3)
  await f.catalog.refresh()
  assert.equal(updates.length, 3)
})

test('only input AND output zero are free; extra models are appended even when absent from the catalog', async t => {
  const f = setup(t, { extraModels: ['manual', 'absent-extra'] })
  f.good([
    meta('allowed'), meta('paid-free', { cost: cost(0, 1) }),
    meta('input-paid-free', { cost: cost(1, 0) }),
    meta('unknown-output-free', { cost: { text: { input: { price: 0 } } } }),
    meta('paid-tier', { cost: { text: { input: { price: 0, overrides: [{ when: { context: { gt: 1024 } }, price: 1 }] }, output: { price: 0 } } } }),
    meta('different-unit', { cost: { text: { input: { price: 0, unit: 'second' }, output: { price: 0 } } } }),
    meta('deprecated-free', { status: 'deprecated' }), meta('manual'),
  ])
  const models = await f.catalog.list()
  assert.deepEqual(ids(models), ['absent-extra', 'allowed', 'manual'])
  // The catalog is the only source of availability now, so no name-based fallback exists.
  assert.equal(models.some(model => model.id === 'new-free'), false)
})

test('adapter listModels reuses the catalog snapshot and sees refresh changes without another fetch', async t => {
  const f = setup(t)
  const adapter = new OpenCodeFreeAdapter(f.catalog, {})
  const gate = holdRound(f)
  const direct = f.catalog.list()
  const adapted = adapter.listModels('opencode')
  await flush()
  assert.equal(f.calls.length, 1)
  gate.resolve([meta('alpha')])
  assert.deepEqual(ids(await direct), ['alpha'])
  assert.deepEqual(ids(await adapted), ['alpha'])
  f.good([meta('beta', { name: 'Updated beta', modalities: { input: ['text', 'image'] } })])
  await f.catalog.refresh()
  const discovered = await adapter.listModels('opencode')
  assert.deepEqual(ids(discovered), ['beta'])
  assert.equal(discovered[0].provider, 'opencode')
  assert.equal(discovered[0].name, 'Updated beta')
  assert.deepEqual(discovered[0].inputModalities, ['text', 'image'])
  assert.equal(f.calls.length, 2)
})

test('includeDeprecated allows zero-cost deprecated models but not paid models', async t => {
  const f = setup(t, { includeDeprecated: true })
  f.good([meta('old-free', { status: 'deprecated' }), meta('paid-free', { cost: cost(0, 1) })])
  assert.deepEqual(ids(await f.catalog.list()), ['old-free'])
})

test('automatic V2 refresh uses ETags; a 304 renews the TTL without re-reading or publishing', async t => {
  const updates = []
  const f = setup(t, { onUpdated: models => updates.push(ids(models)) })
  f.set(() => response(registry([meta('alpha')]), 200, { etag: 'W/"v2-a"' }))
  const first = await f.catalog.list()
  assert.equal(f.calls[0].headers.has('if-none-match'), false)
  assert.equal(f.calls[0].headers.has('authorization'), false)
  f.set(() => ({ ...response(null, 304), json: () => assert.fail('304 has no JSON body') }))
  await f.tick(TTL)
  assert.equal(await f.catalog.list(), first)
  assert.equal(f.calls[1].headers.get('if-none-match'), 'W/"v2-a"')
  await f.tick(TTL - 1)
  assert.equal(await f.catalog.list(), first)
  assert.equal(f.calls.length, 2)
  assert.deepEqual(updates, [['alpha']])
  f.good([meta('beta')])
  assert.deepEqual(ids(await f.catalog.refresh()), ['beta'])
  assert.equal(f.calls[2].headers.has('if-none-match'), false, 'explicit refresh is unconditional')
  await f.tick(TTL)
  await f.catalog.list()
  assert.equal(f.calls[3].headers.has('if-none-match'), false, 'new 200 without ETag clears the validator')
})

test('failed V2 response cannot replace the validator for the last usable catalog', async t => {
  const f = setup(t)
  f.set(() => response(registry([meta('alpha')]), 200, { etag: '"good"' }))
  await f.catalog.list()
  f.set(() => response({ opencode: { models: [] } }, 200, { etag: '"bad"' }))
  await f.tick(TTL)
  assert.deepEqual(ids(await f.catalog.list()), ['alpha'])
  f.set(() => response(null, 304))
  await f.tick(BACKOFF)
  assert.deepEqual(ids(await f.catalog.list()), ['alpha'])
  assert.equal(f.calls[2].headers.get('if-none-match'), '"good"')
})

test('identical V2 projection adopts the new ETag without notifying; 304 keeps that ETag', async t => {
  const updates = []
  const f = setup(t, { onUpdated: models => updates.push(ids(models)) })
  f.set(() => response(registry([meta('alpha')]), 200, { etag: '"old"' }))
  await f.catalog.list()
  await f.tick(TTL)
  f.set(() => response(registry([meta('alpha', { release_date: '2026-12-01' })]), 200, { etag: '"new"' }))
  assert.deepEqual(ids(await f.catalog.list()), ['alpha'])
  assert.equal(f.calls[1].headers.get('if-none-match'), '"old"')
  assert.deepEqual(updates, [['alpha']], 'only the unprojected metadata and ETag changed')

  await f.tick(TTL)
  f.set(() => response(null, 304))
  assert.deepEqual(ids(await f.catalog.list()), ['alpha'])
  assert.equal(f.calls[2].headers.get('if-none-match'), '"new"')
  await f.tick(TTL)
  assert.deepEqual(ids(await f.catalog.list()), ['alpha'])
  assert.deepEqual(f.calls.map(call => call.headers.get('if-none-match')), [null, '"old"', '"new"', '"new"'])
  assert.deepEqual(updates, [['alpha']])
})

test('explicit refresh joins an in-flight conditional request and returns the shared 304 snapshot', async t => {
  const updates = []
  const f = setup(t, { onUpdated: models => updates.push(ids(models)) })
  f.set(() => response(registry([meta('alpha')]), 200, { etag: '"cached"' }))
  const snapshot = await f.catalog.list()
  await f.tick(TTL)
  const gate = deferred()
  f.set(() => gate.promise)
  const automatic = observed(f.catalog.list())
  const explicit = observed(f.catalog.refresh())
  await flush()
  assert.equal(automatic.settled, false)
  assert.equal(explicit.settled, false)
  assert.equal(f.calls.length, 2, 'the explicit refresh does not start a second request')
  assert.equal(f.calls[1].headers.get('if-none-match'), '"cached"')

  gate.resolve(response(null, 304))
  await Promise.all([automatic.done, explicit.done])
  assert.equal(automatic.value, snapshot)
  assert.equal(explicit.value, snapshot)
  assert.equal(f.calls.length, 2)
  assert.deepEqual(updates, [['alpha']])
})

test('V2 transient retries share the deadline and egress, cancel discarded bodies, and carry the release UA', async t => {
  const pool = new ProxyPool(['direct'])
  const f = setup(t, { pool })
  let cancelled = 0
  f.set(() => {
    if (f.calls.length === 1) throw new TypeError('synthetic transport error')
    if (f.calls.length === 2) return new Response(new ReadableStream({ cancel() { cancelled++ } }), { status: 503 })
    return response(registry([meta('recovered')]))
  })
  const pending = f.catalog.list()
  await flush()
  await f.tick(199)
  assert.equal(f.calls.length, 1)
  await f.tick(1)
  assert.equal(f.calls.length, 2)
  await f.tick(399)
  assert.equal(f.calls.length, 2)
  await f.tick(1)
  assert.deepEqual(ids(await pending), ['recovered'])
  assert.equal(f.calls.length, 3)
  assert.equal(cancelled, 1)
  assert.ok(f.calls.every(call => call.signal === f.calls[0].signal))
  assert.ok(f.calls.every(call => call.headers.get('user-agent') === 'opencode/latest/2.3.0/cli' && !call.headers.has('authorization')))
  assert.equal(pool.waitAt(0), 0, 'recovered transport error must not cool the egress')
})

test('V2 retries stop for permanent HTTP errors, server waits, and an expired round', async t => {
  const f = setup(t, { fetchTimeoutMs: 125 })
  for (const answer of [response({}, 403), response({}, 429), response({}, 503, { 'retry-after': '5' })]) {
    f.set(() => answer)
    const before = f.calls.length
    assert.deepEqual(await f.catalog.refresh(), [])
    assert.equal(f.calls.length, before + 1)
  }
  f.set(new TypeError('synthetic transport error'))
  const pending = observed(f.catalog.refresh())
  await flush()
  await f.tick(124)
  assert.equal(pending.settled, false)
  await f.tick(1)
  assert.equal(pending.settled, true)
  assert.deepEqual(pending.value, [])
  assert.equal(f.timers.size, 0, 'aborting the round removes its retry timer')
  await f.tick(1000)
  assert.equal(f.calls.length, 4)
})

test('automatic refresh waits out a server Retry-After longer than the local backoff', async t => {
  const f = setup(t, { refreshIntervalMs: 60_000 })
  f.set(() => response({}, 503, { 'retry-after': '300' }))
  assert.deepEqual(await f.catalog.list(), [])
  assert.equal(f.calls.length, 1)
  f.catalog.start()
  await f.tick(60_000)
  assert.equal(f.calls.length, 1, '60-second polling must not bypass a 300-second server request')
  await f.tick(239_999)
  assert.equal(f.calls.length, 1)
  await f.tick(1)
  assert.equal(f.calls.length, 2, 'the retry happens when the server wait expires')
  await f.tick(300_000)
  assert.equal(f.calls.length, 3)
})

test('long server waits are not truncated by the Node timer limit', async t => {
  const f = setup(t)
  const maxTimer = 2_147_483_647
  const wait = 2_147_484_000
  f.set(() => response({}, 503, { 'retry-after': '2147484' }))
  const start = Date.now()
  f.catalog.start()
  await flush()
  assert.equal(f.calls.length, 1)
  assert.deepEqual([...f.timers.values()].map(timer => timer.at), [start + maxTimer])
  await f.tick(maxTimer)
  assert.equal(f.calls.length, 1, 'a timer chunk must not start a request')
  await f.catalog.list()
  await f.tick(wait - maxTimer - 1)
  await f.catalog.list()
  assert.equal(f.calls.length, 1, 'neither automatic path may fetch before the deadline')
  await f.tick(1)
  assert.equal(f.calls.length, 2)
})

test('an unsuccessful explicit refresh does not shorten the original automatic server wait', async t => {
  const f = setup(t, { refreshIntervalMs: BACKOFF })
  f.set(() => response({}, 503, { 'retry-after': '300' }))
  await f.catalog.list()
  await f.tick(1_000)
  f.set(() => response({}, 403))
  await f.catalog.refresh()
  assert.equal(f.calls.length, 2, 'explicit refresh may bypass the automatic wait')
  await f.tick(BACKOFF)
  f.catalog.start()
  await flush()
  await f.catalog.list()
  assert.equal(f.calls.length, 2, 'neither automatic path may use the shorter local backoff')
  await f.tick(238_999)
  assert.equal(f.calls.length, 2)
  f.good([meta('recovered')])
  await f.tick(1)
  assert.equal(f.calls.length, 3)
  assert.deepEqual(ids(await f.catalog.list()), ['recovered'])
})

test('successful explicit refresh updates the snapshot without lifting the automatic server wait', async t => {
  const f = setup(t, { refreshIntervalMs: BACKOFF })
  f.set(() => response({}, 408, { 'retry-after-ms': '300000' }))
  f.catalog.start()
  await flush()
  await f.tick(1_000)
  f.good([meta('manual')])
  assert.deepEqual(ids(await f.catalog.refresh()), ['manual'])
  await f.tick(BACKOFF)
  assert.deepEqual(ids(await f.catalog.list()), ['manual'])
  assert.equal(f.calls.length, 2)
  await f.tick(238_999)
  assert.equal(f.calls.length, 2)
  await f.tick(1)
  assert.equal(f.calls.length, 3)
})

test('a failed explicit refresh while the snapshot is fresh schedules no busy polling', async t => {
  const f = setup(t)
  const start = Date.now()
  const dispose = f.catalog.start()
  await flush()
  await f.tick(290_000)
  f.good([meta('manual')])
  await f.catalog.refresh()
  f.set(() => response({}, 403))
  await f.catalog.refresh()
  await f.tick(60_000)
  assert.equal(f.calls.length, 3)
  assert.deepEqual([...f.timers.values()].map(timer => timer.at), [start + 290_000 + TTL])
  await f.tick(TTL - 60_000 - 1)
  assert.equal(f.calls.length, 3)
  const pending = holdRound(f)
  await f.tick(1)
  const joined = f.catalog.refresh()
  assert.equal(f.calls.length, 4, 'periodic and explicit refresh share one in-flight request')
  pending.resolve([meta('periodic')])
  assert.deepEqual(ids(await joined), ['periodic'])
  await flush()
  assert.equal(f.timers.size, 1)
  dispose()
  assert.equal(f.timers.size, 0)
})

function cacheFile(t) {
  const dir = mkdtempSync(join(tmpdir(), 'bridge-catalog-cache-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  return join(dir, 'cache.json')
}

test('V2 persists the validated registry and ETag, and cold restart revalidates at TTL', async t => {
  const path = cacheFile(t)
  const f = setup(t, { cachePath: path, extraModels: ['old-local-choice'] })
  const body = registry([meta('saved'), meta('removed-from-default', { status: 'deprecated' })])
  f.set(() => response(body, 200, { etag: '"persisted"' }))
  assert.deepEqual(ids(await f.catalog.refresh()), ['old-local-choice', 'saved'])
  const saved = JSON.parse(readFileSync(path, 'utf8'))
  assert.equal(saved.etag, '"persisted"')
  assert.deepEqual(Object.keys(saved.registry), ['saved', 'removed-from-default'])
  f.catalog.dispose()

  const updates = []
  const restarted = new FreeModelCatalog({ cachePath: path, includeDeprecated: true, extraModels: ['new-local-choice'], onUpdated: models => updates.push(ids(models)) })
  t.after(() => restarted.dispose())
  restarted.start()
  const expected = ['new-local-choice', 'removed-from-default', 'saved']
  assert.deepEqual(ids(await restarted.list()), expected)
  await f.tick(TTL - 1)
  assert.equal(f.calls.length, 1, 'fresh disk cache does not make an extra startup request')
  f.set(() => response(null, 304))
  await f.tick(1)
  assert.equal(f.calls[1].headers.get('if-none-match'), '"persisted"')
  assert.deepEqual(updates, [expected])
  const refreshed = JSON.parse(readFileSync(path, 'utf8'))
  assert.equal(refreshed.updatedAt, saved.updatedAt + TTL)
  assert.equal(refreshed.etag, saved.etag)
  assert.deepEqual(refreshed.registry, saved.registry)
})

const unsafeCache = (route, extra = {}) => JSON.stringify({
  version: 2, updatedAt: 1_000_000, etag: '"unsafe"',
  registry: registry([meta('foreign', { api: { 'chat-completions': { base_url: route } } })]).opencode.models, ...extra,
})

for (const [label, content] of [
  ['missing', undefined], ['corrupt', '{bad'],
  ['unsafe route', unsafeCache('https://untrusted.invalid/inference/v1')],
  ['plain-HTTP route', unsafeCache('http://opencode.ai/inference/openai/v1')],
  ['route with credentials', unsafeCache('https://user:pass@opencode.ai/inference/openai/v1')],
  ['route with a query', unsafeCache('https://opencode.ai/inference/openai/v1?account=other')],
  ['route with a fragment', unsafeCache('https://opencode.ai/inference/openai/v1#fragment')],
  ['version 1 record', unsafeCache('https://opencode.ai/inference/openai/v1', { version: 1 })],
  ['future timestamp', unsafeCache('https://opencode.ai/inference/openai/v1', { updatedAt: 1_000_001 })],
  ['array registry', unsafeCache('https://opencode.ai/inference/openai/v1', { registry: [] })],
  ['unquoted ETag', unsafeCache('https://opencode.ai/inference/openai/v1', { etag: 'not-quoted' })],
  ['oversized cache', 'x'.repeat(2 * 1024 * 1024 + 1)],
]) {
  test(`V2 uses the bundled fallback with ${label} disk cache and keeps it on offline startup`, async t => {
    const path = cacheFile(t)
    if (content !== undefined) writeFileSync(path, content)
    const f = setup(t, { cachePath: path })
    f.set(new TypeError('synthetic offline'))
    const bundled = await f.catalog.list()
    assert.ok(ids(bundled).includes('big-pickle'))
    assert.ok(!ids(bundled).includes('foreign'))
    await f.tick(600)
    assert.deepEqual(await f.catalog.list(), bundled)
    assert.equal(f.calls.length, 3)
    assert.ok(f.calls.every(call => !call.headers.has('if-none-match')))
  })
}

test('unwritable V2 cache does not roll back a successful in-memory refresh', async t => {
  const blocker = cacheFile(t)
  writeFileSync(blocker, 'not a directory')
  const f = setup(t, { cachePath: join(blocker, 'blocked.json') })
  assert.deepEqual(ids(await f.catalog.refresh()), ['alpha'])
  assert.deepEqual(ids(await f.catalog.list()), ['alpha'])
  assert.equal(f.calls.length, 1)
  assert.equal(readFileSync(blocker, 'utf8'), 'not a directory')
})
