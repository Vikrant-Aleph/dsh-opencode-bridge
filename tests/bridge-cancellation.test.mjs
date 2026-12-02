import { test } from 'node:test'
import assert from 'node:assert/strict'
import { OpenCodeFreeAdapter } from '../lib/adapter.js'
import { ProxyPool } from '../lib/proxy-pool.js'

function adapter(extra = {}) {
  return new OpenCodeFreeAdapter({ list: async () => [] }, {
    providerRoute: 'opencode-bridge', recipe: { baseUrl: 'https://offline.invalid/v1', apiKey: 'public', userAgent: 'opencode/1.19.0', client: 'cli', project: 'global', extraHeaders: {} },
    requestTimeoutMs: 5000, ...extra,
  })
}
const native = { name: 'pwsh', description: 'Host PowerShell', parameters: { type: 'object' } }
const events = [
  { choices: [{ delta: { content: 'synthetic text' } }] },
  { choices: [{ delta: { tool_calls: [{ index: 0, id: 'a', function: { name: 'pwsh', arguments: '{"command":"never execute"}' } }] } }] },
  { choices: [{ delta: {}, finish_reason: 'tool_calls' }] },
]
const body = events.map(e => `data: ${JSON.stringify(e)}\n\n`).join('') + 'data: [DONE]\n\n'
const options = signal => ({ provider: 'opencode-bridge', model: 'fixture-free', messages: [], tools: [native], signal })

test('cancellation while parsing one buffered SSE chunk never releases buffered tool calls', async t => {
  const controller = new AbortController()
  t.mock.method(globalThis, 'fetch', async () => new Response(body))
  const chunks = []
  for await (const chunk of adapter().stream(options(controller.signal))) {
    chunks.push(chunk)
    if (chunk.type === 'text-delta') controller.abort()
  }
  assert.equal(chunks.some(c => c.type === 'tool-call-delta'), false)
  assert.equal(chunks.some(c => c.type === 'block-end' && c.block.type === 'tool-call'), false)
  assert.equal(chunks.at(-1).reason.kind, 'aborted')
})
test('cancellation after tool block-start cannot complete that block', async t => {
  const controller = new AbortController()
  t.mock.method(globalThis, 'fetch', async () => new Response(body))
  const chunks = []
  for await (const chunk of adapter().stream(options(controller.signal))) {
    chunks.push(chunk)
    if (chunk.type === 'block-start' && chunk.blockType === 'tool-call') controller.abort()
  }
  assert.equal(chunks.some(c => c.type === 'tool-call-delta'), false)
  assert.equal(chunks.some(c => c.type === 'block-end' && c.block.type === 'tool-call'), false)
  assert.equal(chunks.at(-1).reason.kind, 'aborted')
})
for (const source of ['caller', 'unload']) {
  test(`${source} cancellation releases a pending SSE read and cancels the body`, async t => {
    const controller = new AbortController()
    const cancelled = []
    let reading
    const blocked = new Promise(resolve => { reading = resolve })
    const stream = new ReadableStream({
      pull(body) { reading(body); return new Promise(() => {}) },
      cancel(reason) { cancelled.push(reason) },
    }, { highWaterMark: 0 })
    t.mock.method(globalThis, 'fetch', async () => new Response(stream))
    const instance = adapter(source === 'unload' ? { lifetimeSignal: controller.signal } : {})
    const iterator = instance.stream(options(source === 'caller' ? controller.signal : undefined))
    const pending = iterator.next()
    const body = await blocked
    try {
      controller.abort()
      assert.deepEqual(cancelled, [controller.signal.reason])
      assert.equal((await pending).value.reason.kind, 'aborted')
      assert.equal(stream.locked, false)
    } finally {
      if (!cancelled.length) { body.close(); await pending }
      await iterator.return()
    }
  })
}

for (const status of [429, 500]) {
  test(`caller cancellation stops reading HTTP ${status} diagnostics`, async t => {
    const controller = new AbortController()
    const cancelled = []
    let reading
    const blocked = new Promise(resolve => { reading = resolve })
    const stream = new ReadableStream({
      pull(body) { reading(body); return new Promise(() => {}) },
      cancel(reason) { cancelled.push(reason) },
    }, { highWaterMark: 0 })
    t.mock.method(globalThis, 'fetch', async () => new Response(stream, { status }))
    const pool = status === 429 ? new ProxyPool(['direct']) : undefined
    const iterator = adapter({ pool }).stream(options(controller.signal))
    const pending = iterator.next()
    const body = await blocked
    try {
      controller.abort()
      assert.deepEqual(cancelled, [controller.signal.reason])
      assert.equal((await pending).value.reason.kind, 'aborted')
      assert.equal(stream.locked, false)
    } finally {
      if (!cancelled.length) { body.close(); await pending }
      await iterator.return()
    }
  })
}

test('an explicit stream sentinel releases an open response body', async t => {
  const bytes = new TextEncoder().encode('data: {"choices":[{"finish_reason":"stop"}]}\n\ndata: [DONE]\n\n')
  let cancelled = 0
  const stream = new ReadableStream({
    start(body) { body.enqueue(bytes) },
    cancel() { cancelled++ },
  }, { highWaterMark: 0 })
  t.mock.method(globalThis, 'fetch', async () => new Response(stream))
  const chunks = []
  for await (const chunk of adapter().stream(options())) chunks.push(chunk)
  assert.equal(chunks.at(-1).reason.kind, 'stop')
  assert.equal(cancelled, 1)
  assert.equal(stream.locked, false)
})

test('an already cancelled request performs no POST', async t => {
  let calls = 0
  t.mock.method(globalThis, 'fetch', async () => { calls++; return new Response(body) })
  const chunks = []
  for await (const chunk of adapter().stream(options(AbortSignal.abort()))) chunks.push(chunk)
  assert.equal(calls, 0)
  assert.equal(chunks.at(-1).reason.kind, 'aborted')
})
