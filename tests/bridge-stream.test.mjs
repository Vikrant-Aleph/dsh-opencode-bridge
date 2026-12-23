import { test } from 'node:test'
import assert from 'node:assert/strict'
import { OpenCodeFreeAdapter } from '../lib/adapter.js'

const callerRead = { name: 'read', description: 'Host text reader', parameters: { type: 'object', properties: { file_path: { type: 'string' } }, required: ['file_path'], additionalProperties: false } }
const callerPwsh = { name: 'pwsh', description: 'Host PowerShell', parameters: { type: 'object', properties: { command: { type: 'string' } } } }
const base = {
  providerRoute: 'opencode-bridge', recipe: { baseUrl: 'https://offline.invalid/v1', apiKey: 'public', userAgent: 'opencode/1.19.0', client: 'cli', project: 'global', extraHeaders: {} },
  requestTimeoutMs: 5000,
}
const options = { provider: 'opencode-bridge', model: 'fixture-free', messages: [], tools: [callerRead, callerPwsh] }
const finish = { choices: [{ delta: {}, finish_reason: 'tool_calls' }] }
function delta(index, name, args, id = `c${index}`) {
  return { choices: [{ delta: { tool_calls: [{ index, id, function: { name, arguments: args } }] } }] }
}
const flash = { id: 'deepseek-v4.1-flash-free', name: 'DeepSeek Flash (fixture)', efforts: [{ id: 'max', name: 'Max' }] }
const reasoning = { choices: [{ delta: { reasoning_content: '思考片段' }, finish_reason: null }] }
const text = { choices: [{ delta: { content: 'fixture answer' } }] }
const usage = { choices: [], usage: { prompt_tokens: 3, completion_tokens: 2 } }
const official = 'https://opencode.ai/inference/openai/v1'
async function collect(t, events, input = options, { tail = 'data: [DONE]\r\n\r\n', baseUrl = base.recipe.baseUrl, modelApi, finalUrl } = {}) {
  let payload
  const posts = t.mock.method(globalThis, 'fetch', async (_url, init) => {
    payload = JSON.parse(init.body)
    // One byte per chunk also exercises arbitrary UTF-8 / line boundaries.
    const bytes = new TextEncoder().encode(events.map(e => `data: ${JSON.stringify(e)}\r\n\r\n`).join('') + tail)
    let i = 0
    const response = new Response(new ReadableStream({ pull(controller) { if (i === bytes.length) controller.close(); else controller.enqueue(bytes.slice(i, ++i)) } }))
    if (finalUrl) Object.defineProperty(response, 'url', { value: finalUrl })
    return response
  })
  const adapter = new OpenCodeFreeAdapter({ list: async () => [{ ...flash, api: modelApi }] }, {
    ...base, recipe: { ...base.recipe, baseUrl },
  })
  const chunks = []
  for await (const chunk of adapter.stream(input)) chunks.push(chunk)
  return { chunks, payload, posts: posts.mock.callCount() }
}
const blocks = chunks => chunks.filter(c => c.type === 'block-end' && c.block.type === 'tool-call').map(c => c.block)

for (const [effort, event, blockType] of [['max', reasoning, 'reasoning'], [undefined, text, 'text']]) {
  test(`${effort ?? 'default'}: unmarked EOF preserves partial ${blockType} but fails the turn`, async t => {
    const { chunks, payload, posts } = await collect(t, [event, usage], {
      ...options, model: flash.id, reasoningEffort: effort,
    }, { tail: effort ? '' : 'data: {"choices":[{"finish_reason":"st' })
    assert.equal(payload.reasoning_effort, effort)
    assert.equal(posts, 1)
    const partial = Object.values(event.choices[0].delta)[0]
    assert.deepEqual(chunks.filter(c => c.type === `${blockType}-delta`).map(c => c.text), [partial])
    assert.deepEqual(chunks.filter(c => c.type === 'block-end').map(c => c.block), [{ type: blockType, text: partial }])
    assert.equal(chunks.filter(c => c.type === 'finish').length, 1)
    assert.equal(chunks.at(-1).reason.kind, 'error')
    assert.equal(chunks.at(-1).reason.failure.code, 'PROVIDER_STREAM_ERROR')
  })
}

for (const [label, events] of [['an empty SSE body', []], ['a non-string finish_reason', [{ choices: [{ finish_reason: 1 }] }]]]) {
  test(`${label} followed by EOF is a stream error`, async t => {
    const { chunks } = await collect(t, events, options, { tail: '' })
    assert.deepEqual(chunks.map(c => c.type), ['finish'])
    assert.equal(chunks[0].reason.kind, 'error')
    assert.equal(chunks[0].reason.failure.code, 'PROVIDER_STREAM_ERROR')
  })
}

for (const [reason, expected] of [['stop', 'stop'], ['length', 'max-tokens']]) {
  test(`finish_reason ${reason} is sufficient without [DONE] and preserves trailing usage`, async t => {
    const output = reason === 'stop' ? [reasoning, text] : [reasoning]
    const input = { ...options, model: flash.id, reasoningEffort: 'max' }
    const { chunks } = await collect(t, [...output, { choices: [{ finish_reason: reason }] }, usage], input, {
      tail: '', modelApi: official,
    })
    assert.deepEqual(chunks.at(-2), { type: 'usage', usage: { inputTokens: 3, outputTokens: 2, totalTokens: 5 } })
    assert.deepEqual(chunks.at(-1), { type: 'finish', reason: { kind: expected } })
  })
}

test('official usage separates cached reads, writes and reasoning without counting them twice', async t => {
  const { chunks } = await collect(t, [text, { choices: [{ finish_reason: 'stop' }], usage: {
    prompt_tokens: 100, completion_tokens: 20, total_tokens: 120,
    prompt_tokens_details: { cached_tokens: 25, cache_write_tokens: 8 },
    completion_tokens_details: { reasoning_tokens: 9 },
    prompt_cache_hit_tokens: 12, cache_created_input_tokens: 4, reasoning_tokens: 15,
  } }], options, { baseUrl: official })
  assert.deepEqual(chunks.find(c => c.type === 'usage').usage, {
    inputTokens: 67, outputTokens: 20, totalTokens: 120, cacheReadTokens: 25, cacheWriteTokens: 8, reasoningTokens: 9,
  })
})

test('official choice usage handles cache aliases and reasoning counted separately by the provider', async t => {
  const { chunks } = await collect(t, [text, { choices: [{ finish_reason: 'stop', usage: {
    prompt_tokens: 40, completion_tokens: 15, total_tokens: 60,
    prompt_cache_hit_tokens: 10, cache_created_input_tokens: 5, reasoning_tokens: 5,
  } }] }, { choices: [], usage: {} }], options, { baseUrl: official })
  assert.deepEqual(chunks.find(c => c.type === 'usage').usage, {
    inputTokens: 25, outputTokens: 20, totalTokens: 60, cacheReadTokens: 10, cacheWriteTokens: 5, reasoningTokens: 5,
  })
})

test('official usage drops an impossible cache breakdown and an inconsistent total', async t => {
  const { chunks } = await collect(t, [text, { choices: [{ finish_reason: 'stop' }], usage: {
    prompt_tokens: 10, completion_tokens: 5, total_tokens: 3, cached_tokens: 11,
  } }], options, { baseUrl: official })
  assert.deepEqual(chunks.find(c => c.type === 'usage').usage, { inputTokens: 10, outputTokens: 5 })
})

test('a custom relay can still end text with [DONE] alone', async t => {
  const { chunks } = await collect(t, [text], { ...options, model: flash.id }, {
    baseUrl: official, modelApi: 'https://opencode.ai.relay.invalid/v1',
  })
  assert.deepEqual(chunks.at(-1), { type: 'finish', reason: { kind: 'stop' } })
})

for (const [effort, fragment, route] of [
  ['max', reasoning, { modelApi: official }],
  [undefined, text, { baseUrl: 'https://opencode.ai/inference/v1' }],
]) {
  test(`official route (${effort ?? 'default'}) rejects [DONE] without a finish reason`, async t => {
    const { chunks, payload } = await collect(t, [fragment, usage], { ...options, model: flash.id, reasoningEffort: effort }, route)
    assert.equal(payload.reasoning_effort, effort)
    assert.equal(chunks.filter(c => c.type === 'block-end').length, 1)
    assert.equal(chunks.at(-1).reason.kind, 'error')
    assert.equal(chunks.at(-1).reason.failure.code, 'STREAM_CLOSED')
  })
}

test('a redirect does not change the selected response protocol', async t => {
  const result = await collect(t, [text], options, {
    baseUrl: official, finalUrl: 'https://redirected.invalid/v1/chat/completions',
  })
  assert.equal(result.chunks.at(-1).reason.failure.code, 'STREAM_CLOSED')
})

test('empty official [DONE] is a stream error, not a completed reply', async t => {
  const { chunks } = await collect(t, [], options, { baseUrl: official })
  assert.deepEqual(chunks.map(c => c.type), ['finish'])
  assert.equal(chunks[0].reason.kind, 'error')
  assert.equal(chunks[0].reason.failure.code, 'STREAM_CLOSED')
})

for (const finishReason of ['error', 'network_error', 'content_filter', 'unrecognized_fixture_reason', 'function_call']) {
  test(`official ${finishReason} is not a successful finish`, async t => {
    const { chunks } = await collect(t, [text, { choices: [{ finish_reason: finishReason }] }], options, {
      baseUrl: official,
    })
    assert.equal(chunks.at(-1).reason.kind, 'error')
    assert.equal(chunks.at(-1).reason.failure.code, ['network_error', 'unrecognized_fixture_reason'].includes(finishReason)
      ? 'STREAM_CLOSED' : 'PROVIDER_STREAM_ERROR')
  })
}

for (const finishReason of ['error', 'network_error', 'content_filter', 'unrecognized_fixture_reason']) {
  test(`official ${finishReason} cannot be converted to success by a later stop`, async t => {
    const { chunks } = await collect(t, [text, { choices: [{ finish_reason: finishReason }] }, { choices: [{ finish_reason: 'stop' }] }], options, { baseUrl: official })
    assert.equal(chunks.at(-1).reason.kind, 'error')
  })
}

for (const firstReason of ['stop', 'content_filter']) {
  test(`official ${firstReason} cannot be overwritten to release tool calls`, async t => {
    const { chunks } = await collect(t, [delta(0, 'read', '{}'), { choices: [{ finish_reason: firstReason }] }, finish], options, { baseUrl: official })
    assert.equal(chunks.some(c => c.type === 'tool-call-delta'), false)
    assert.equal(chunks.at(-1).reason.kind, 'error')
  })
}

test('official unknown finish preserves the response fragment in the same frame', async t => {
  const { chunks } = await collect(t, [{ choices: [{ delta: { content: 'partial' }, finish_reason: 'fixture_unknown' }] }], options, { baseUrl: official })
  assert.deepEqual(chunks.filter(c => c.type === 'block-end').map(c => c.block), [{ type: 'text', text: 'partial' }])
  assert.equal(chunks.at(-1).reason.failure.code, 'STREAM_CLOSED')
})

test('an unterminated official SSE event cannot confirm completion', async t => {
  const { chunks } = await collect(t, [text], options, {
    baseUrl: official, tail: 'data: {"choices":[{"finish_reason":"stop"}]}\r\n',
  })
  assert.equal(chunks.at(-1).reason.failure.code, 'STREAM_CLOSED')
})

for (const separator of ['\r\n', '\r']) {
  test(`official SSE assembles multiline events (${JSON.stringify(separator)}) and ignores null keepalives`, async t => {
    const tail = ['data: null', '', ': comment', 'data: {"choices":', 'data: [{"finish_reason":"stop"}]}', '', ''].join(separator)
    const { chunks } = await collect(t, [text], options, { baseUrl: official, tail })
    assert.deepEqual(chunks.at(-1), { type: 'finish', reason: { kind: 'stop' } })
  })
}

test('malformed official SSE JSON is a failure even before a later stop', async t => {
  const { chunks } = await collect(t, [text], options, {
    baseUrl: official, tail: 'data: invalid\n\ndata: {"choices":[{"finish_reason":"stop"}]}\n\n',
  })
  assert.equal(chunks.at(-1).reason.failure.code, 'PROVIDER_STREAM_ERROR')
})

test('tool deltas after the official tool finish are not dispatched', async t => {
  const { chunks } = await collect(t, [finish, delta(0, 'read', '{}')], options, { baseUrl: official })
  assert.equal(chunks.some(c => c.type === 'tool-call-delta'), false)
  assert.equal(chunks.at(-1).reason.failure.code, 'TOOL_BRIDGE_INCOMPLETE')
})

for (const missing of ['id', 'name']) {
  test(`official tool_calls never releases any slot when one is missing ${missing}`, async t => {
    const invalid = { index: 1, id: 'fixture-1', function: { name: 'pwsh', arguments: '{}' } }
    if (missing === 'id') delete invalid.id
    else delete invalid.function.name
    const { chunks } = await collect(t, [delta(0, 'read', '{}'), { choices: [{ delta: { tool_calls: [invalid] } }] }, finish], options, { baseUrl: official })
    assert.equal(chunks.some(c => c.type === 'tool-call-delta'), false)
    assert.equal(chunks.at(-1).reason.failure.code, 'TOOL_BRIDGE_INCOMPLETE')
  })
}

for (const invalid of [
  [],
  { index: 1, id: 7, function: { name: 'read', arguments: '{}' } },
  { index: 1, id: 'fixture-1', function: { name: 7, arguments: '{}' } },
  { index: 1, id: 'fixture-1', function: { name: 'read', arguments: 7 } },
  { index: '1', id: 'fixture-1', function: { name: 'read', arguments: '{}' } },
]) {
  test(`malformed official tool fragment rejects the whole batch (${JSON.stringify(invalid)})`, async t => {
    const { chunks } = await collect(t, [delta(0, 'read', '{}'), { choices: [{ delta: { tool_calls: [invalid] } }] }, finish], options, { baseUrl: official })
    assert.equal(chunks.some(c => c.type === 'tool-call-delta'), false)
    assert.equal(chunks.at(-1).reason.failure.code, 'TOOL_BRIDGE_INCOMPLETE')
  })
}

test('fragmented names and UTF-8 arguments are assembled into one call', async t => {
  const { chunks } = await collect(t, [delta(0, 're', '{"file_path":'), delta(0, 'ad', '"测试.txt"}'), finish])
  assert.deepEqual(blocks(chunks).map(b => [b.name, JSON.parse(b.arguments)]), [['read', { file_path: '测试.txt' }]])
})
test('out-of-order wire slots still emit in slot order', async t => {
  const { chunks } = await collect(t, [delta(1, 'pwsh', '{"command":"b"}'), delta(0, 'read', '{"file_path":"a"}'), finish])
  assert.deepEqual(blocks(chunks).map(b => b.name), ['read', 'pwsh'])
})
for (const [label, tail] of [['[DONE]', 'data: [DONE]\r\n\r\n'], ['EOF', '']]) {
  test(`${label} before the tool batch is complete dispatches nothing`, async t => {
    // No tool_calls finish reason: the batch never completed.
    const { chunks } = await collect(t, [delta(0, 'pwsh', '{"command":"SECRET_COMMAND"}')], options, { tail })
    assert.equal(blocks(chunks).length, 0)
    assert.equal(chunks.at(-1).reason.failure.code, 'TOOL_BRIDGE_INCOMPLETE')
    assert.doesNotMatch(JSON.stringify(chunks), /SECRET/)
  })
}
test('no tool guidance is injected: declarations speak for themselves', async t => {
  const { payload } = await collect(t, [finish])
  assert.deepEqual(payload.tools.map(t => t.function.name), ['read', 'pwsh'])
  assert.ok(!payload.messages.some(m => m.role === 'system' && /Tool bridge policy|caller alias/i.test(String(m.content ?? ''))))
})
