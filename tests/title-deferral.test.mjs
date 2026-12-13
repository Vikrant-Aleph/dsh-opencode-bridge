import { test } from 'node:test'
import assert from 'node:assert/strict'
import { OpenCodeFreeAdapter } from '../lib/adapter.js'

const recipe = { baseUrl: 'https://example.invalid/v1', apiKey: 'public', userAgent: 'fixture', client: 'cli', project: 'global', extraHeaders: {} }
const ok = () => new Response('data: {"choices":[{"delta":{"content":"ok"},"finish_reason":"stop"}]}\n\ndata: [DONE]\n\n')
const title = {
  provider: 'opencode-bridge', model: 'fixture-free', messages: [], tools: [],
  purpose: 'session-title', sessionId: 'session-fixture', signal: new AbortController().signal,
}
const chat = { provider: 'opencode-bridge', model: 'fixture-free', messages: [], tools: [] }

function adapter(titleTurn) {
  return new OpenCodeFreeAdapter({ list: async () => [] }, {
    providerRoute: 'opencode-bridge', recipe, requestTimeoutMs: 2000,
    ...(titleTurn === undefined ? {} : { titleTurn }),
  })
}

async function run(a, options) {
  const chunks = []
  for await (const chunk of a.stream(options)) chunks.push(chunk)
  return chunks
}

test('a title request after an incomplete turn is skipped without sending it', async t => {
  let calls = 0
  t.mock.method(globalThis, 'fetch', async () => { calls++; return ok() })
  const seen = []
  const a = adapter(async (sessionId, signal) => { seen.push([sessionId, signal instanceof AbortSignal]); return false })
  await assert.rejects(run(a, title), /did not complete/)
  assert.equal(calls, 0)
  assert.deepEqual(seen, [['session-fixture', true]])
})

test('a title request after a completed turn proceeds', async t => {
  let calls = 0
  t.mock.method(globalThis, 'fetch', async () => { calls++; return ok() })
  const a = adapter(async () => true)
  const chunks = await run(a, title)
  assert.equal(chunks.at(-1).reason.kind, 'stop')
  assert.equal(calls, 1)
})

test('chat requests never consult the title gate', async t => {
  let calls = 0
  let gated = 0
  t.mock.method(globalThis, 'fetch', async () => { calls++; return ok() })
  const a = adapter(async () => { gated++; return false })
  const chunks = await run(a, chat)
  assert.equal(chunks.at(-1).reason.kind, 'stop')
  assert.equal(calls, 1)
  assert.equal(gated, 0)
})

test('a title request without a session or gate keeps the old behavior', async t => {
  let calls = 0
  t.mock.method(globalThis, 'fetch', async () => { calls++; return ok() })
  const withoutGate = await run(adapter(undefined), title)
  assert.equal(withoutGate.at(-1).reason.kind, 'stop')
  const withoutSession = await run(adapter(async () => false), { ...title, sessionId: undefined })
  assert.equal(withoutSession.at(-1).reason.kind, 'stop')
  assert.equal(calls, 2)
})

test('a broken gate falls back to the old behavior', async t => {
  let calls = 0
  t.mock.method(globalThis, 'fetch', async () => { calls++; return ok() })
  const a = adapter(async () => { throw new Error('gate unavailable') })
  const chunks = await run(a, title)
  assert.equal(chunks.at(-1).reason.kind, 'stop')
  assert.equal(calls, 1)
})
