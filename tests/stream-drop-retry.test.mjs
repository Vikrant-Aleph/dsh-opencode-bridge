import { test } from 'node:test'
import assert from 'node:assert/strict'
import { OpenCodeFreeAdapter } from '../lib/adapter.js'
import { ProxyPool, TransportFailure } from '../lib/proxy-pool.js'

// Offline adapter and normal-retry-policy contract tests. This models the
// inspected DSH eligibility, budget and jitter contract; it does not execute
// the host.
const epoch = Date.parse('2026-12-23T00:00:00Z')
const official = 'https://opencode.ai/inference/openai/v1'
const recipe = { baseUrl: official, apiKey: 'public', userAgent: 'fixture', client: 'cli', project: 'global', extraHeaders: {} }
const input = { provider: 'opencode-bridge', model: 'fixture-free', messages: [], tools: [] }
const marker = 'retry-fragment'
const terminal = chunks => chunks.at(-1).reason

function fixture(t, config = {}) {
  let clock = epoch
  t.mock.method(Date, 'now', () => clock)
  const logs = []
  const logger = Object.fromEntries(['debug', 'info', 'warn', 'error'].map(level => [level, (...args) => logs.push({ level, args })]))
  const adapter = new OpenCodeFreeAdapter({ list: async () => [] }, {
    providerRoute: input.provider, recipe, requestTimeoutMs: 5000, logger, ...config,
  })
  return { adapter, logs, advance(ms) { clock += ms } }
}

async function collect(adapter, extra = {}) {
  const chunks = []
  for await (const chunk of adapter.stream({ ...input, ...extra })) chunks.push(chunk)
  return chunks
}

async function normalContract(adapter, advance, extra = {}, random = () => 0.5) {
  const policy = adapter.providerRetryPolicy(input.provider)
  const delays = []
  const reasons = []
  const attempts = []
  let calls = 0
  for (;;) {
    calls++
    const chunks = await collect(adapter, extra)
    attempts.push(chunks)
    const reason = terminal(chunks)
    reasons.push(reason)
    if (reason.kind !== 'error' || !policy.retryableCodes.includes(reason.failure.code) || delays.length >= policy.maxRetries) {
      return { reason, reasons, chunks, attempts, calls, delays, policy }
    }
    const hint = reason.failure.providerRetryAfterMs
    if (hint > policy.maxDelayMs) return { reason, reasons, chunks, attempts, calls, delays, policy }
    const retry = delays.length + 1
    const exponential = Math.min(policy.initialDelayMs * 2 ** Math.min(retry - 1, 1024), policy.maxDelayMs)
    const jitter = 1 - policy.jitterRatio + 2 * policy.jitterRatio * random()
    const localWait = Math.min(exponential * jitter, policy.maxDelayMs)
    const wait = hint > 0 ? hint : localWait
    delays.push(wait)
    advance(wait) // Controlled clock; DSH owns the real wait.
  }
}

const ok = () => new Response('data: {"choices":[{"delta":{"content":"recovered"},"finish_reason":"stop"}]}\n\n')
const rateLimited = () => Response.json({ error: { type: 'RateLimitError', message: 'Too many requests' } }, { status: 429 })
const transportDrop = () => new TypeError('terminated', { cause: new Error('unexpected EOF during chunk size line') })
const beforeOutputDrop = () => new Response(new ReadableStream({ start(controller) { controller.error(transportDrop()) } }))

function afterOutputDrop(kind) {
  let sent = false
  return new Response(new ReadableStream({
    pull(controller) {
      if (sent) { controller.error(transportDrop()); return }
      sent = true
      controller.enqueue(new TextEncoder().encode(`data: ${JSON.stringify({ choices: [{ delta: { [kind]: marker } }] })}\n\n`))
    },
  }))
}

test('retry policy includes transport stream drops without enabling protocol or tool failures', t => {
  const { adapter } = fixture(t)
  const policy = adapter.providerRetryPolicy(input.provider)
  assert.equal(policy.mode, 'normal')
  assert.equal(policy.maxRetries, 4)
  assert.equal(policy.initialDelayMs, 2000)
  assert.equal(policy.maxDelayMs, 900000)
  assert.equal(policy.jitterRatio, 0.2)
  for (const code of ['STREAM_FAILED', 'PARTIAL_STREAM_ERROR']) assert.equal(policy.retryableCodes.includes(code), true)
  for (const code of ['TIMEOUT', 'TRANSPORT', 'PROVIDER_STREAM_ERROR', 'PROVIDER_HTTP_ERROR', 'FREE_USAGE_LIMIT', 'TOOL_BRIDGE_REJECTED', 'TOOL_BRIDGE_INCOMPLETE', 'ABORTED']) {
    assert.equal(policy.retryableCodes.includes(code), false)
  }
})

test('a transport drop before any output is retried and the next request is unchanged', async t => {
  const f = fixture(t)
  const requests = []
  let sent = 0
  t.mock.method(globalThis, 'fetch', async (_url, init) => {
    requests.push(JSON.parse(init.body))
    return ++sent === 1 ? beforeOutputDrop() : ok()
  })
  const out = await normalContract(f.adapter, f.advance, { messages: [{ role: 'user', content: 'fixture prompt' }] })
  assert.equal(out.calls, 2)
  assert.deepEqual(out.delays, [2000])
  assert.equal(out.reasons[0].kind, 'error')
  assert.equal(out.reasons[0].failure.code, 'STREAM_FAILED')
  assert.equal(out.reason.kind, 'stop')
  assert.deepEqual(requests[1].messages, requests[0].messages)
  assert.ok(f.logs.some(log => log.level === 'warn' && log.args[2]?.code === 'STREAM_FAILED' && log.args[2]?.retryEligible === true && log.args[2]?.outputStarted === false))
})

for (const kind of ['content', 'reasoning_content']) {
  test(`${kind} transport drop is retried as partial output without replaying the failed fragment`, async t => {
    const f = fixture(t)
    const requests = []
    let sent = 0
    t.mock.method(globalThis, 'fetch', async (_url, init) => {
      requests.push(JSON.parse(init.body))
      return ++sent === 1 ? afterOutputDrop(kind) : ok()
    })
    const out = await normalContract(f.adapter, f.advance, { messages: [{ role: 'user', content: 'fixture prompt' }] })
    assert.equal(out.calls, 2)
    assert.deepEqual(out.delays, [2000])
    assert.equal(out.reasons[0].kind, 'error')
    assert.equal(out.reasons[0].failure.code, 'PARTIAL_STREAM_ERROR')
    assert.equal(out.reason.kind, 'stop')
    const blockType = kind === 'content' ? 'text' : 'reasoning'
    assert.equal(out.attempts[0].some(chunk => chunk.type === 'block-end' && chunk.block.type === blockType && chunk.block.text === marker), true)
    assert.deepEqual(requests[1].messages, requests[0].messages)
    assert.doesNotMatch(JSON.stringify(requests[1]), new RegExp(marker))
    assert.ok(f.logs.some(log => log.level === 'warn' && log.args[2]?.code === 'PARTIAL_STREAM_ERROR' && log.args[2]?.originalCode === 'STREAM_FAILED' && log.args[2]?.retryEligible === true && log.args[2]?.outputStarted === true))
  })
}

for (const [label, makeResponse, firstCode] of [
  ['before output', beforeOutputDrop, 'STREAM_FAILED'],
  ['after reasoning output', () => afterOutputDrop('reasoning_content'), 'PARTIAL_STREAM_ERROR'],
]) {
  test(`${label} transport drops stop after the normal budget of four retries`, async t => {
    const f = fixture(t)
    let sent = 0
    t.mock.method(globalThis, 'fetch', async () => { sent++; return makeResponse() })
    const out = await normalContract(f.adapter, f.advance)
    assert.equal(sent, 5)
    assert.equal(out.calls, 5)
    assert.deepEqual(out.delays, [2000, 4000, 8000, 16000])
    assert.equal(out.reason.failure.code, firstCode)
  })
}

for (const [label, response, expectedCode, config] of [
  ['content_filter', () => new Response('data: {"choices":[{"delta":{"content":"partial"}}]}\n\ndata: {"choices":[{"finish_reason":"content_filter"}]}\n\n'), 'PROVIDER_STREAM_ERROR', {}],
  ['malformed SSE', () => new Response('data: {"choices":[{"delta":{"content":"partial"}}]}\n\ndata: invalid\n\ndata: {"choices":[{"finish_reason":"stop"}]}\n\n'), 'PROVIDER_STREAM_ERROR', {}],
  ['custom relay EOF', () => new Response('data: {"choices":[{"delta":{"content":"partial"}}]}\n\n'), 'PROVIDER_STREAM_ERROR', { recipe: { ...recipe, baseUrl: 'https://offline.invalid/v1' } }],
]) {
  test(`${label} after partial output remains non-retryable`, async t => {
    const f = fixture(t, config)
    let sent = 0
    t.mock.method(globalThis, 'fetch', async () => { sent++; return response() })
    const out = await normalContract(f.adapter, f.advance)
    assert.equal(sent, 1)
    assert.equal(out.calls, 1)
    assert.deepEqual(out.delays, [])
    assert.equal(out.reason.failure.code, expectedCode)
    assert.equal(out.policy.retryableCodes.includes(out.reason.failure.code), false)
  })
}

test('a timeout after a tool-call block starts cannot become a retryable partial stream', async t => {
  const f = fixture(t)
  const deadline = new AbortController()
  t.mock.method(AbortSignal, 'timeout', () => deadline.signal)
  const tool = { name: 'read', description: 'Host text reader', parameters: { type: 'object', properties: {} } }
  let sent = 0
  t.mock.method(globalThis, 'fetch', async () => {
    sent++
    return new Response([
      { choices: [{ delta: { content: 'about to call' } }] },
      { choices: [{ delta: { tool_calls: [{ index: 0, id: 'fixture-call', function: { name: 'read', arguments: '{}' } }] } }] },
      { choices: [{ delta: {}, finish_reason: 'tool_calls' }] },
    ].map(event => `data: ${JSON.stringify(event)}\n\n`).join(''))
  })
  const chunks = []
  for await (const chunk of f.adapter.stream({ ...input, tools: [tool] })) {
    chunks.push(chunk)
    if (chunk.type === 'block-start' && chunk.blockType === 'tool-call') deadline.abort(new DOMException('fixture deadline', 'TimeoutError'))
  }
  const reason = terminal(chunks)
  assert.equal(reason.kind, 'error')
  assert.equal(reason.failure.code, 'TIMEOUT')
  assert.equal(f.adapter.providerRetryPolicy(input.provider).retryableCodes.includes(reason.failure.code), false)
  assert.equal(sent, 1)
  assert.equal(chunks.some(chunk => chunk.type === 'block-end' && chunk.block.type === 'tool-call'), false)
})

test('an unclassified internal failure after a tool-call block starts remains non-retryable', async t => {
  const f = fixture(t)
  const tool = { name: 'read', description: 'Host text reader', parameters: { type: 'object', properties: {} } }
  let sent = 0
  t.mock.method(globalThis, 'fetch', async () => {
    sent++
    return new Response([
      { choices: [{ delta: { content: 'about to call' } }] },
      { choices: [{ delta: { tool_calls: [{ index: 0, id: 'fixture-call', function: { name: 'read', arguments: '{}' } }] } }] },
      { choices: [{ delta: {}, finish_reason: 'tool_calls' }] },
    ].map(event => `data: ${JSON.stringify(event)}\n\n`).join(''))
  })
  const iterator = f.adapter.stream({ ...input, tools: [tool] })[Symbol.asyncIterator]()
  const chunks = []
  for (;;) {
    const next = await iterator.next()
    assert.equal(next.done, false)
    chunks.push(next.value)
    if (next.value.type === 'block-start' && next.value.blockType === 'tool-call') break
  }
  const failed = await iterator.throw(transportDrop())
  assert.equal(failed.done, false)
  chunks.push(failed.value)
  for (;;) {
    const rest = await iterator.next()
    if (rest.done) break
    chunks.push(rest.value)
  }
  const reason = terminal(chunks)
  assert.equal(reason.kind, 'error')
  assert.equal(reason.failure.code, 'UNKNOWN')
  assert.equal(f.adapter.providerRetryPolicy(input.provider).retryableCodes.includes(reason.failure.code), false)
  assert.equal(sent, 1)
  assert.equal(chunks.some(chunk => chunk.type === 'block-end' && chunk.block.type === 'tool-call'), false)
})

test('a transport failure after a tool-call block starts stays non-retryable TOOL_BRIDGE_INCOMPLETE', async t => {
  const f = fixture(t)
  const tool = { name: 'read', description: 'Host text reader', parameters: { type: 'object', properties: {} } }
  t.mock.method(globalThis, 'fetch', async () => new Response([
    { choices: [{ delta: { content: 'about to call' } }] },
    { choices: [{ delta: { tool_calls: [{ index: 0, id: 'fixture-call', function: { name: 'read', arguments: '{}' } }] } }] },
    { choices: [{ delta: {}, finish_reason: 'tool_calls' }] },
  ].map(event => `data: ${JSON.stringify(event)}\n\n`).join('')))
  const iterator = f.adapter.stream({ ...input, tools: [tool] })[Symbol.asyncIterator]()
  const chunks = []
  for (;;) {
    const next = await iterator.next()
    assert.equal(next.done, false)
    chunks.push(next.value)
    if (next.value.type === 'block-start' && next.value.blockType === 'tool-call') break
  }
  const failed = await iterator.throw(new TransportFailure('terminated', { cause: transportDrop() }))
  chunks.push(failed.value)
  for (;;) {
    const rest = await iterator.next()
    if (rest.done) break
    chunks.push(rest.value)
  }
  const reason = terminal(chunks)
  assert.equal(reason.kind, 'error')
  assert.equal(reason.failure.code, 'TOOL_BRIDGE_INCOMPLETE')
  assert.equal(f.adapter.providerRetryPolicy(input.provider).retryableCodes.includes(reason.failure.code), false)
  assert.equal(chunks.some(chunk => chunk.type === 'block-end' && chunk.block.type === 'tool-call'), false)
})

test('a deterministic caller-tool preparation error is not retried as STREAM_FAILED', async t => {
  const f = fixture(t)
  const tool = { name: 'read', description: 'Duplicate fixture tool', parameters: { type: 'object', properties: {} } }
  let fetches = 0
  t.mock.method(globalThis, 'fetch', async () => { fetches++; return ok() })
  const out = await normalContract(f.adapter, f.advance, { tools: [tool, tool] })
  assert.equal(out.calls, 1)
  assert.equal(fetches, 0)
  assert.deepEqual(out.delays, [])
  assert.equal(out.reason.kind, 'error')
  assert.equal(out.reason.failure.code, 'UNKNOWN')
  assert.match(out.reason.failure.message, /Duplicate caller tool names/)
  assert.equal(out.policy.retryableCodes.includes(out.reason.failure.code), false)
  assert.ok(f.logs.some(log => log.level === 'error' && log.args[2]?.code === 'UNKNOWN' && log.args[2]?.retryEligible === false))
})

test('a local callback failure before fetch is not retried', async t => {
  const f = fixture(t, { getSessionLineage: () => { throw new Error('fixture lineage failure') } })
  let fetches = 0
  t.mock.method(globalThis, 'fetch', async () => { fetches++; return ok() })
  const out = await normalContract(f.adapter, f.advance, { sessionId: 'fixture-session' })
  assert.equal(out.calls, 1)
  assert.equal(fetches, 0)
  assert.deepEqual(out.delays, [])
  assert.equal(out.reason.kind, 'error')
  assert.equal(out.reason.failure.code, 'UNKNOWN')
  assert.equal(out.policy.retryableCodes.includes(out.reason.failure.code), false)
})

test('a local proxy dispatcher setup failure is not retried', async t => {
  const f = fixture(t, {
    pool: new ProxyPool(['http://proxy.invalid:8080']),
    dispatcherFor: () => { throw new Error('fixture dispatcher setup failure') },
  })
  let fetches = 0
  t.mock.method(globalThis, 'fetch', async () => { fetches++; return ok() })
  const out = await normalContract(f.adapter, f.advance)
  assert.equal(out.calls, 1)
  assert.equal(fetches, 0)
  assert.deepEqual(out.delays, [])
  assert.equal(out.reason.kind, 'error')
  assert.equal(out.reason.failure.code, 'UNKNOWN')
  assert.equal(out.policy.retryableCodes.includes(out.reason.failure.code), false)
})

test('a real fetch transport rejection before headers stays retryable as STREAM_FAILED', async t => {
  const f = fixture(t)
  let sent = 0
  t.mock.method(globalThis, 'fetch', async () => {
    if (++sent === 1) {
      const cause = Object.assign(new Error('connection reset'), { code: 'ECONNRESET' })
      throw new TypeError('fetch failed', { cause })
    }
    return ok()
  })
  const out = await normalContract(f.adapter, f.advance)
  assert.equal(out.calls, 2)
  assert.equal(out.reasons[0].failure.code, 'STREAM_FAILED')
  assert.equal(out.reason.kind, 'stop')
  assert.ok(f.logs.some(log => log.level === 'warn' && log.args[2]?.code === 'STREAM_FAILED' && log.args[2]?.transportCode === 'ECONNRESET'))
})

for (const [randomValue, expected] of [[0, [1600, 3200, 6400, 12800]], [1, [2400, 4800, 9600, 19200]]]) {
  test(`normal contract applies the host jitter formula at random()=${randomValue}`, async t => {
    const f = fixture(t)
    let sent = 0
    t.mock.method(globalThis, 'fetch', async () => { sent++; return rateLimited() })
    const out = await normalContract(f.adapter, f.advance, {}, () => randomValue)
    assert.equal(sent, 5)
    assert.equal(out.calls, 5)
    assert.deepEqual(out.delays.map(delay => Math.round(delay)), expected)
  })
}
